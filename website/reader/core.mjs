import { marked } from 'marked';
import createDOMPurify from 'dompurify';
import GithubSlugger from 'github-slugger';

export const canonicalPath = path => path.replace(/\.en\.md$/, '.md');
const encodedPath = path => path.split('/').map(encodeURIComponent).join('/');
export const rawURL = (manifest, path, ref = 'main') => `https://raw.githubusercontent.com/${manifest.repository}/${ref}/${encodedPath(path)}`;
export const sourceURL = (manifest, path, ref = 'main') => `https://github.com/${manifest.repository}/blob/${ref}/${encodedPath(path)}`;
export function documentChoice(manifest, path, lang) {
  const canonical = canonicalPath(path);
  const entry = Object.hasOwn(manifest.documents, canonical) && manifest.documents[canonical];
  if (!entry) return null;
  const language = entry[lang] ? lang : entry.zh ? 'zh' : 'en';
  return { ...entry[language], canonical, language, translated: language === lang };
}
export function guideURL(path, lang, hash = '') {
  const params = new URLSearchParams({ doc: canonicalPath(path), lang });
  return `guide.html?${params}${hash}`;
}
export function headingHash(hash) {
  if (!hash || hash === '#') return '';
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return ''; }
  return '#' + encodeURIComponent(id.startsWith('doc-') ? id : 'doc-' + id);
}

// Only repository paths can become internal documents. Other links retain their
// explicit destination; dangerous URL schemes never reach the rendered DOM.
export function resolveReference(href, { manifest, path, lang, ref = 'main', image = false, snapshot = false }) {
  if (!href) return null;
  if (href.startsWith('#') && !image) return headingHash(href);
  let url;
  try { url = new URL(href, rawURL(manifest, path, ref)); } catch { return null; }
  if (!['https:', 'http:', ...(image ? [] : ['mailto:'])].includes(url.protocol)) return null;
  let relative = null;
  const rawPrefix = `/${manifest.repository}/${ref}/`;
  if (url.origin === 'https://raw.githubusercontent.com' && url.pathname.startsWith(rawPrefix)) {
    try { relative = decodeURIComponent(url.pathname.slice(rawPrefix.length)); } catch { return null; }
  } else if (url.origin === 'https://github.com') {
    for (const revision of ['main', manifest.ref]) {
      const prefix = `/${manifest.repository}/blob/${revision}/`;
      if (url.pathname.startsWith(prefix)) {
        try { relative = decodeURIComponent(url.pathname.slice(prefix.length)); } catch { return null; }
        break;
      }
    }
  }
  if (relative !== null) {
    if (relative.split('/').some(part => part === '..' || part === '.') || relative.includes('\\')) return null;
    if (image) return snapshot && manifest.files.includes(relative) ? 'doc-content/' + encodedPath(relative) : rawURL(manifest, relative, ref);
    if (Object.hasOwn(manifest.documents, canonicalPath(relative))) {
      // Honor explicit links between the two translations of a document.
      const targetLang = canonicalPath(relative) === canonicalPath(path)
        ? relative.endsWith('.en.md') ? 'en' : 'zh'
        : relative.endsWith('.en.md') ? 'en' : lang;
      return guideURL(relative, targetLang, headingHash(url.hash));
    }
    return sourceURL(manifest, relative, ref) + url.hash;
  }
  return url.href;
}

export function renderMarkdown(markdown, context) {
  const { document } = context;
  const purify = createDOMPurify(document.defaultView);
  // Shared guides use named anchors inside list items. Preserve the target
  // through the same sanitization and ID prefixing as explicit Markdown IDs.
  purify.addHook('beforeSanitizeAttributes', node => {
    if (node.nodeName !== 'A' || node.hasAttribute('id')) return;
    const name = node.getAttribute('name');
    if (name && /^[a-zA-Z][\w.-]*$/.test(name)) node.id = name;
  });
  const options = {
    USE_PROFILES: { html: true }, RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'textarea', 'iframe', 'video', 'audio'],
    FORBID_ATTR: ['style', 'srcset', 'name', 'autofocus'], ALLOW_DATA_ATTR: false,
  };
  const fragment = purify.sanitize(marked.parse(markdown.replace(/^\uFEFF/, ''), { gfm: true }), options);
  const slugger = new GithubSlugger();
  let firstHeading = true;
  const toc = [];
  // Prefix user-supplied anchors so they cannot shadow the site's controls.
  fragment.querySelectorAll('[id]').forEach(el => { el.id = 'doc-' + el.id; });
  fragment.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(el => {
    const text = el.textContent.trim();
    el.id = 'doc-' + slugger.slug(text);
    if (el.tagName === 'H1' && !firstHeading) {
      const replacement = document.createElement('h2');
      replacement.id = el.id; replacement.append(...el.childNodes); el.replaceWith(replacement); el = replacement;
    }
    if (firstHeading && el.tagName === 'H1') firstHeading = false;
    if (['H2', 'H3'].includes(el.tagName)) toc.push({ id: el.id, text, level: Number(el.tagName[1]) });
  });
  fragment.querySelectorAll('a').forEach(a => {
    const href = resolveReference(a.getAttribute('href'), context);
    a.removeAttribute('target'); a.removeAttribute('rel');
    if (!href) { a.removeAttribute('href'); return; }
    a.setAttribute('href', href);
    if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  });
  fragment.querySelectorAll('img').forEach(img => {
    const source = resolveReference(img.getAttribute('src'), { ...context, image: true });
    if (!source) { img.remove(); return; }
    img.setAttribute('src', source); img.loading = 'lazy'; img.decoding = 'async';
    if (!img.hasAttribute('alt')) img.alt = '';
  });
  // Final sanitization after all URL/HTML transformations.
  return { fragment: purify.sanitize(fragment, options), toc };
}

async function fetchText(url, fetcher, signal, timeoutMs) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, timeoutMs);
  try {
    if (signal?.aborted) throw new Error('Cancelled');
    const response = await fetcher(url, { signal: controller.signal, cache: 'no-cache', credentials: 'omit' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    if (!text.trim() || /^\s*<!doctype html/i.test(text) || text.length > 2_000_000) throw new Error('Invalid Markdown response');
    return text;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
export async function loadMarkdown(manifest, path, { fetcher = fetch, signal, timeoutMs = 6500 } = {}) {
  try {
    const text = await fetchText(rawURL(manifest, path), fetcher, signal, timeoutMs);
    return { text, snapshot: false, ref: 'main' };
  } catch (error) {
    if (signal?.aborted) throw error;
    const text = await fetchText('doc-content/' + encodedPath(path), fetcher, signal, timeoutMs);
    return { text, snapshot: true, ref: manifest.ref };
  }
}
