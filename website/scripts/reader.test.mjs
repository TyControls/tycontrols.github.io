import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { documentChoice, resolveReference, renderMarkdown, loadMarkdown, headingHash } from '../reader/core.mjs';

const manifest = JSON.parse(await readFile(new URL('../../build/assets/docs.json', import.meta.url), 'utf8'));
const controls = JSON.parse(await readFile(new URL('../../build/assets/controls.json', import.meta.url), 'utf8'));
const document = new JSDOM('<!doctype html>').window.document;
const context = { document, manifest, path: 'docs/getting-started.en.md', lang: 'en' };

test('choose a translated guide and explicitly detect missing translations', () => {
  assert.equal(documentChoice(manifest, 'docs/getting-started.md', 'en').path, 'docs/getting-started.en.md');
  const choice = documentChoice(manifest, 'docs/controls/button.md', 'en');
  assert.equal(choice.language, 'zh'); assert.equal(choice.translated, false);
  assert.equal(documentChoice(manifest, 'https://example.com/file.md', 'en'), null);
  assert.equal(documentChoice(manifest, '../../package.json', 'en'), null);
  assert.equal(documentChoice(manifest, '__proto__', 'en'), null);
});
test('relative links keep documentation, translation and anchors on the website', () => {
  const url = new URL(resolveReference('controls/button.md#3-属性表', context), 'https://example.com/project/');
  assert.equal(url.pathname, '/project/guide.html');
  assert.equal(url.searchParams.get('doc'), 'docs/controls/button.md');
  assert.equal(url.searchParams.get('lang'), 'en');
  assert.equal(decodeURIComponent(url.hash), '#doc-3-属性表');
  assert.equal(new URL(resolveReference('getting-started.md', context), 'https://example.com/').searchParams.get('lang'), 'zh');
  const nested = { ...context, path: 'docs/controls/button.md' };
  assert.match(resolveReference('../themes.md', nested), /doc=docs%2Fthemes.md/);
  assert.match(resolveReference('../../source/tyControls.Button.pas', nested), /github.com\/TyControls\/TyControls\/blob\/main\/source\/tyControls.Button.pas$/);
});
test('relative images resolve against the source document directory', () => {
  const img = { ...context, path: 'docs/gallery.md', image: true };
  assert.equal(resolveReference('gallery/demo/skin-win11.png', img), 'https://raw.githubusercontent.com/TyControls/TyControls/main/docs/gallery/demo/skin-win11.png');
  assert.equal(resolveReference('gallery/demo/skin-win11.png', { ...img, snapshot: true }), 'doc-content/docs/gallery/demo/skin-win11.png');
});
test('render GFM tables, nested lists, Pascal code and duplicate Chinese anchors', () => {
  const { fragment, toc } = renderMarkdown('# 指南\n\n## 属性\n\n## 属性\n\n| Name | Type |\n| --- | --- |\n| Caption | string |\n\n- outer\n  - inner\n\n```pascal\nbegin\n  Caption := \'<TyControls>\';\nend;\n```', context);
  assert.equal(fragment.querySelectorAll('table').length, 1);
  assert.equal(fragment.querySelectorAll('ul ul li').length, 1);
  assert.match(fragment.querySelector('pre code').textContent, /<TyControls>/);
  assert.deepEqual(toc.map(item => item.id), ['doc-属性', 'doc-属性-1']);
  assert.equal(headingHash('#%E5%B1%9E%E6%80%A7'), '#doc-%E5%B1%9E%E6%80%A7');
});
test('named anchors work without exposing name or unprefixed IDs', () => {
  const { fragment } = renderMarkdown('<a name="ttydbedit"></a>Text<a name="location"></a>', context);
  assert.ok(fragment.getElementById('doc-ttydbedit'));
  assert.equal(fragment.querySelector('[name], #location, #ttydbedit'), null);
});
test('component cards preserve the document and translated section on language changes', async t => {
  const read = file => readFile(new URL('../../build/' + file, import.meta.url), 'utf8');
  const { window } = new JSDOM(await read('components.html'), {
    url: 'https://example.com/project/components.html?lang=zh', runScripts: 'outside-only'
  });
  t.after(() => window.close());
  window.fetch = async () => ({ ok: true, json: async () => controls });
  window.eval(await read('assets/language.js'));
  window.eval(await read('assets/app.js'));
  await new Promise(resolve => setImmediate(resolve));
  const select = window.document.querySelector('.language-select');
  for (const lang of ['zh', 'en']) {
    select.value = lang;
    select.dispatchEvent(new window.Event('change'));
    const cards = window.document.querySelectorAll('.component-card:not(.addon)');
    assert.equal(cards.length, controls.length);
    for (const [index, card] of cards.entries()) {
      const row = controls[index];
      const target = new URL(lang === 'en' ? row.urlEn : row.url, window.location.href);
      assert.equal(card.pathname, '/project/guide.html');
      assert.equal(new URL(card.href).searchParams.get('doc'), target.searchParams.get('doc'), row.name);
      assert.equal(new URL(card.href).searchParams.get('lang'), lang);
      assert.equal(card.hash, target.hash, row.name);
      if (row.name === 'TTyDBEdit') assert.equal(card.hash, '#doc-ttydbedit');
      if (row.name === 'TTyRichEditRuler') {
        assert.equal(decodeURIComponent(card.hash), lang === 'en' ? '#doc-3-the-ruler-ttyricheditruler' : '#doc-3-标尺-ttyricheditruler');
      }
    }
  }
});
test('untrusted Markdown cannot execute scripts or replace site controls', () => {
  const html = '<script>alert(1)</script><img src="x" onerror="alert(2)"><a href="javascript:alert(3)">bad</a><a href="data:text/html,evil">bad</a><iframe src="https://example.com"></iframe><form id="doc-source"><input name="location"></form><style>body{display:none}</style><h2 id="doc-source" style="position:fixed">Title</h2><svg onload="alert(4)"></svg>';
  const { fragment } = renderMarkdown(html, context);
  assert.equal(fragment.querySelector('script,iframe,form,input,style,svg,[onerror],[onload],[style],#doc-source'), null);
  for (const a of fragment.querySelectorAll('a')) assert.equal(a.getAttribute('href'), null);
  for (const href of ['javascript:alert(1)', 'data:text/html,evil', 'vbscript:evil']) assert.equal(resolveReference(href, context), null);
});
test('fallback uses a local snapshot and identifies the correct revision', async () => {
  const calls = [];
  const result = await loadMarkdown(manifest, 'docs/getting-started.md', { fetcher: async url => {
    calls.push(url);
    if (calls.length === 1) throw new Error('Network unavailable');
    return { ok: true, text: async () => '# Snapshot' };
  } });
  assert.equal(result.snapshot, true); assert.equal(result.ref, manifest.ref);
  assert.equal(calls[1], 'doc-content/docs/getting-started.md');
});
test('HTTP errors, invalid HTML and timeouts fall back; double failure is surfaced', async () => {
  for (const first of ['404', 'html', 'timeout']) {
    let calls = 0;
    const result = await loadMarkdown(manifest, 'docs/rtl.md', { timeoutMs: 10, fetcher: (url, { signal }) => {
      if (++calls > 1) return Promise.resolve({ ok: true, text: async () => '# Snapshot' });
      if (first === '404') return Promise.resolve({ ok: false, status: 404 });
      if (first === 'html') return Promise.resolve({ ok: true, text: async () => '<!doctype html><h1>Error</h1>' });
      return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('Timeout'))));
    } });
    assert.equal(result.snapshot, true);
  }
  await assert.rejects(loadMarkdown(manifest, 'docs/rtl.md', { fetcher: async () => ({ ok: false, status: 404 }) }));
});
test('cancelled requests do not fetch a stale fallback document', async () => {
  const controller = new AbortController(); let calls = 0;
  await assert.rejects(loadMarkdown(manifest, 'docs/rtl.md', { signal: controller.signal, fetcher: async () => {
    calls++; controller.abort(); throw new Error('Cancelled');
  } }));
  assert.equal(calls, 1);
});
test('every packaged Markdown document renders with valid same-site targets', async () => {
  const sections = new Map();
  const links = [...controls];
  const build = new URL('../../build/', import.meta.url);
  for (const file of (await readdir(build)).filter(name => name.endsWith('.html'))) {
    const dom = new JSDOM(await readFile(new URL(file, build), 'utf8'));
    for (const a of dom.window.document.querySelectorAll('a[href^="guide.html?"][href*="#doc-"]')) {
      const url = a.getAttribute('href');
      links.push({ name: file, url, urlEn: url });
    }
    dom.window.close();
  }
  for (const row of links) {
    for (const [lang, link] of [['zh', row.url], ['en', row.urlEn]]) {
      const target = new URL(link, 'https://example.com/');
      const choice = documentChoice(manifest, target.searchParams.get('doc'), lang);
      assert.ok(choice, row.name + ' ' + lang);
      if (!target.hash) continue;
      if (!sections.has(choice.path)) sections.set(choice.path, new Set());
      sections.get(choice.path).add(decodeURIComponent(target.hash.slice(1)));
    }
  }
  let count = 0;
  for (const translations of Object.values(manifest.documents)) {
    for (const [lang, entry] of Object.entries(translations)) {
      const text = await readFile(new URL('../../build/doc-content/' + entry.path, import.meta.url), 'utf8');
      const { fragment } = renderMarkdown(text, { ...context, path: entry.path, lang });
      assert.ok(fragment.textContent.trim(), entry.path);
      for (const id of sections.get(entry.path) || []) {
        assert.ok(fragment.getElementById(id), entry.path + '#' + id);
      }
      for (const a of fragment.querySelectorAll('a[href^="guide.html"]')) {
        const path = new URL(a.getAttribute('href'), 'https://example.com/').searchParams.get('doc');
        assert.ok(manifest.documents[path], entry.path + ': ' + path);
      }
      count++;
    }
  }
  assert.ok(count >= 174);
});
