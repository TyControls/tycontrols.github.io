import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { documentChoice, loadMarkdown, resolveReference, sourceURL } from '../reader/core.mjs';

const read = file => readFile(new URL('../../build/' + file, import.meta.url), 'utf8');
const catalog = JSON.parse(await read('assets/controls.json'));
const manifest = JSON.parse(await read('assets/docs.json'));
const base = 'https://example.org/project/';

async function page(t, path) {
  const { window } = new JSDOM(await read(path.split('?')[0]), { url: base + path, runScripts: 'outside-only' });
  t.after(() => window.close());
  window.fetch = async () => ({ ok: true, json: async () => catalog });
  window.eval(await read('assets/language.js'));
  window.eval(await read('assets/app.js'));
  if (path.startsWith('advancechart.html')) window.eval(await read('assets/advancechart.js'));
  await new Promise(resolve => setImmediate(resolve));
  return window;
}

function switchLanguage(window, value) {
  const select = window.document.querySelector('.language-select');
  select.value = value;
  select.dispatchEvent(new window.Event('change'));
}

test('TyAdvanceChart is reachable from home, both menus and the documentation hub', async t => {
  for (const path of ['index.html', 'docs.html']) {
    const w = await page(t, path + '?lang=zh');
    for (const lang of ['zh', 'en']) {
      switchLanguage(w, lang);
      for (const scope of ['.desktop-nav', '#mobile-nav', 'main']) {
        const links = [...w.document.querySelectorAll(scope + ' a')];
        assert.ok(links.some(a => a.href === base + 'advancechart.html?lang=' + lang), path + ' ' + scope);
      }
    }
  }
});

test('the optional package is searchable alongside TTyChart without changing the main catalog', async t => {
  const w = await page(t, 'components.html?lang=en&q=TyAdvanceChart');
  const doc = w.document, search = doc.querySelector('#control-search');
  const query = value => {
    search.value = value;
    search.dispatchEvent(new w.Event('input'));
  };
  assert.equal(catalog.some(row => row.name === 'TTyAdvanceChart'), false);
  assert.equal(doc.querySelector('.component-card h2')?.textContent, 'TTyAdvanceChart');
  assert.equal(doc.querySelector('.component-card').href, base + 'advancechart.html?lang=en');
  assert.match(doc.querySelector('.component-card').textContent, /separate/i);
  switchLanguage(w, 'zh');
  assert.equal(doc.querySelector('.component-card').href, base + 'advancechart.html?lang=zh');
  query('图表');
  assert.ok([...doc.querySelectorAll('.component-card h2')].some(el => el.textContent === 'TTyAdvanceChart'));
  query('ECharts');
  assert.equal(doc.querySelector('.component-card h2')?.textContent, 'TTyAdvanceChart');
  query('TTyChart');
  assert.match(doc.querySelector('.component-card').href, /guide\.html\?doc=docs%2Fcontrols%2Fchart.md/);
  query('');
  assert.equal(doc.querySelectorAll('.component-card').length, catalog.length + 1);
  const buttons = [...doc.querySelectorAll('.category-button')];
  buttons.find(b => b.textContent.includes('图形与图表')).click();
  assert.ok([...doc.querySelectorAll('.component-card h2')].some(el => el.textContent === 'TTyAdvanceChart'));
  buttons.find(b => b.textContent.includes('按钮')).click();
  assert.equal(doc.querySelector('a.component-card[href*="advancechart.html"]'), null);
});

test('both chart guides switch language and retain the right upstream, relative links and fallback', async () => {
  const lcl = 'advancechart/docs/lazarus.md', delphi = 'advancechart/delphi/README.md';
  const api = 'advancechart/docs/advancechart.md';
  const zh = documentChoice(manifest, delphi, 'zh'), en = documentChoice(manifest, delphi, 'en');
  assert.equal(zh.path, 'advancechart/delphi/README.zh-CN.md');
  assert.equal(en.path, delphi);
  assert.equal(documentChoice(manifest, lcl, 'en').path, 'advancechart/docs/lazarus.en.md');
  assert.equal(documentChoice(manifest, api, 'en').translated, false);
  assert.equal(documentChoice(manifest, 'advancechart/../README.md', 'zh'), null);
  assert.equal(sourceURL(manifest, zh.path), 'https://github.com/TyControls/TyAdvanceChart/blob/main/delphi/README.zh-CN.md');
  const context = { manifest, path: lcl, lang: 'zh' };
  const target = new URL(resolveReference('../delphi/README.zh-CN.md', context), base);
  assert.equal(target.searchParams.get('doc'), delphi);
  assert.equal(target.searchParams.get('lang'), 'zh');
  assert.equal(new URL(resolveReference('README.md', { ...context, path: zh.path }), base).searchParams.get('lang'), 'en');
  assert.match(resolveReference('../tyadvancechart_dt.lpk', context), /TyControls\/TyAdvanceChart\/blob\/main\/tyadvancechart_dt.lpk$/);
  const core = new URL(resolveReference('https://github.com/ACTom/TyControls/blob/main/docs/controls/chart.md',
    { ...context, path: api, ref: manifest.advanceChart.ref, snapshot: true }), base);
  assert.equal(core.searchParams.get('doc'), 'docs/controls/chart.md');
  assert.equal(core.pathname, '/project/guide.html');
  const calls = [];
  const result = await loadMarkdown(manifest, api, { fetcher: async url => {
    calls.push(url);
    if (calls.length === 1) throw new Error('offline');
    return { ok: true, text: () => read(url) };
  }});
  assert.deepEqual(calls, ['https://raw.githubusercontent.com/TyControls/TyAdvanceChart/main/docs/advancechart.md', 'doc-content/' + api]);
  assert.equal(result.ref, manifest.advanceChart.ref);
  assert.match(result.text, /TTyAdvanceChart/);
  assert.equal(sourceURL(manifest, api, result.ref), 'https://github.com/TyControls/TyAdvanceChart/blob/' + result.ref + '/docs/advancechart.md');
});

test('gallery changes framework and palette without losing language, image targets or JSON links', async t => {
  const w = await page(t, 'advancechart.html?lang=zh');
  const doc = w.document;
  const preview = doc.querySelector('#framework-preview');
  assert.equal(doc.querySelectorAll('.chart-samples figure').length, 9);
  assert.ok(doc.querySelector('.desktop-nav a[aria-current=page]').href.includes('advancechart.html'));
  const targets = [...doc.querySelectorAll('.chart-samples a')].map(a => a.href);
  for (const target of targets) assert.ok(target.startsWith('https://github.com/TyControls/TyAdvanceChart/blob/' + manifest.advanceChart.ref + '/examples/assets/gallery/'));
  for (const framework of ['advchart','vcl','fmx']) {
    doc.querySelector('[data-framework="' + framework + '"]').click();
    for (const mode of ['light','dark']) {
      doc.querySelector('[data-palette="' + mode + '"]').click();
      assert.ok(preview.dataset.image.endsWith(framework + '/main-' + mode + '.png'));
      for (const button of doc.querySelectorAll('[data-image]')) {
        assert.equal(button.dataset.image, button.querySelector('img').getAttribute('src'));
        assert.ok(button.dataset.image.endsWith('-' + mode + '.png'));
        assert.ok((await readFile(new URL('../../build/' + button.dataset.image, import.meta.url))).length > 0);
      }
    }
  }
  switchLanguage(w, 'en');
  assert.ok(preview.dataset.image.endsWith('fmx/main-dark.png'));
  assert.match(preview.querySelector('img').alt, /FMX/);
  assert.deepEqual([...doc.querySelectorAll('.chart-samples a')].map(a => a.href), targets);
});
