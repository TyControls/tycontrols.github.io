import { canonicalPath, documentChoice, guideURL, headingHash, loadMarkdown, originFor, renderMarkdown, sourceURL } from './core.mjs';

const $ = selector => document.querySelector(selector);
const article = $('#doc-article');
let manifest, manifestPromise, activeController, request = 0, currentKey = '';
const language = () => window.TySite.getLanguage();
const t = (zh, en) => language() === 'en' ? en : zh;
const requestedPath = () => new URL(location.href).searchParams.get('doc') || 'docs/getting-started.md';
const navGroups = [
  { names: ['入门与指南', 'Getting started'], match: path => path.startsWith('docs/') && !path.startsWith('docs/controls/') },
  { names: ['TyAdvanceChart', 'TyAdvanceChart'], match: path => path.startsWith('advancechart/') },
  { names: ['控件 API', 'Component APIs'], match: path => path.startsWith('docs/controls/') },
  { names: ['项目资料', 'Project'], match: path => !path.startsWith('docs/') && !path.startsWith('advancechart/') },
];
async function getManifest() {
  if (!manifestPromise) manifestPromise = fetch('assets/docs.json').then(response => {
    if (!response.ok) throw new Error('Manifest unavailable');
    return response.json();
  }).catch(error => { manifestPromise = null; throw error; });
  return manifestPromise;
}
function renderNavigation() {
  if (!manifest) return;
  const navigation = $('#doc-navigation'); navigation.replaceChildren();
  const query = $('#doc-search').value.trim().toLocaleLowerCase();
  let count = 0;
  for (const group of navGroups) {
    const entries = Object.keys(manifest.documents).filter(group.match).map(path => documentChoice(manifest, path, language()))
      .filter(entry => [entry.title, entry.path].join(' ').toLocaleLowerCase().includes(query))
      .sort((a, b) => a.canonical === 'docs/getting-started.md' ? -1 : b.canonical === 'docs/getting-started.md' ? 1 : a.title.localeCompare(b.title, language()));
    if (!entries.length) continue;
    const heading = document.createElement('h2'); heading.textContent = group.names[language() === 'en' ? 1 : 0]; navigation.append(heading);
    for (const entry of entries) {
      const a = document.createElement('a'); a.href = guideURL(entry.canonical, language()); a.textContent = entry.title;
      if (entry.canonical === canonicalPath(requestedPath())) a.setAttribute('aria-current', 'page');
      navigation.append(a); count++;
    }
  }
  if (!count) { const p = document.createElement('p'); p.textContent = t('没有匹配的文档', 'No matching documents'); navigation.append(p); }
}
function renderTOC(toc) {
  const nav = $('#doc-toc'); nav.replaceChildren();
  for (const item of toc) {
    const a = document.createElement('a'); a.href = '#' + encodeURIComponent(item.id); a.textContent = item.text;
    a.className = item.level === 3 ? 'toc-subheading' : ''; nav.append(a);
  }
}
function scrollToHash() {
  if (!location.hash) return;
  let id;
  try { id = decodeURIComponent(headingHash(location.hash).slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (target && article.contains(target)) target.scrollIntoView({ block: 'start' });
}
function enhanceArticle(snapshot, path) {
  article.querySelectorAll('table').forEach(table => {
    const wrapper = document.createElement('div'); wrapper.className = 'markdown-table'; wrapper.tabIndex = 0;
    wrapper.setAttribute('role', 'region'); wrapper.setAttribute('aria-label', t('表格，可横向滚动', 'Table, scroll horizontally'));
    table.replaceWith(wrapper); wrapper.append(table);
  });
  article.querySelectorAll('pre').forEach(pre => {
    const wrapper = document.createElement('div'); wrapper.className = 'code-example';
    const button = document.createElement('button'); button.type = 'button'; button.className = 'code-copy'; button.textContent = t('复制', 'Copy');
    button.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(pre.textContent); button.textContent = t('已复制', 'Copied'); }
      catch {
        const range = document.createRange(); range.selectNodeContents(pre);
        const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
        button.textContent = t('已选中，请复制', 'Selected — copy now');
      }
      setTimeout(() => { button.textContent = t('复制', 'Copy'); }, 2500);
    });
    pre.replaceWith(wrapper); wrapper.append(button, pre);
  });
  if (!snapshot) article.querySelectorAll('img').forEach(img => {
    const origin = originFor(manifest, path);
    const prefix = `https://raw.githubusercontent.com/${origin.repository}/main/`;
    if (!img.src.startsWith(prefix)) return;
    let local;
    try { local = (origin === manifest ? '' : 'advancechart/') + decodeURIComponent(img.src.slice(prefix.length)); } catch { return; }
    if (manifest.files.includes(local)) img.addEventListener('error', () => { img.src = 'doc-content/' + local.split('/').map(encodeURIComponent).join('/'); }, { once: true });
  });
}
async function loadDocument({ force = false } = {}) {
  const path = requestedPath(), lang = language(), key = path + ':' + lang;
  const skip = new URL(location.href); skip.hash = 'main'; $('.skip-link').href = skip.href;
  if (!force && key === currentKey) { scrollToHash(); return; }
  currentKey = ''; activeController?.abort(); activeController = new AbortController();
  const signal = activeController.signal, id = ++request;
  article.setAttribute('aria-busy', 'true'); article.hidden = true;
  $('#doc-error').hidden = true; $('#doc-toc').replaceChildren();
  $('#doc-status').textContent = t('正在加载文档…', 'Loading documentation…');
  $('#doc-status').classList.remove('is-warning');
  $('#doc-source').href = 'https://github.com/TyControls/TyControls/tree/main/docs';
  $('#doc-search').placeholder = t('搜索文档', 'Search documents');
  try {
    manifest = await getManifest();
    if (id !== request) return;
    renderNavigation();
    const choice = documentChoice(manifest, path, lang);
    if (!choice) throw new Error('Unknown document');
    $('#doc-source').href = sourceURL(manifest, choice.path);
    const result = await loadMarkdown(manifest, choice.path, { signal });
    if (id !== request) return;
    const rendered = renderMarkdown(result.text, { document, manifest, path: choice.path, lang, ref: result.ref, snapshot: result.snapshot });
    article.replaceChildren(rendered.fragment);
    if (!article.querySelector('h1')) { const h1 = document.createElement('h1'); h1.textContent = choice.title; article.prepend(h1); }
    article.lang = choice.language === 'zh' ? 'zh-CN' : 'en';
    document.title = article.querySelector('h1').textContent + ' · TyControls';
    const notices = [];
    if (!choice.translated) notices.push(t('此文档暂未提供中文，显示英文原文。', 'This document is not yet available in English. Showing the Chinese original.'));
    if (result.snapshot) notices.push(t('暂时无法连接 GitHub，显示随网站发布的文档副本。', 'GitHub is temporarily unavailable. Showing the documentation snapshot shipped with this website.'));
    $('#doc-status').textContent = notices.join(' ') || t('从项目仓库载入 · Markdown 文档', 'Loaded from the project repository · Markdown');
    $('#doc-status').classList.toggle('is-warning', notices.length > 0);
    $('#doc-source').href = sourceURL(manifest, choice.path, result.ref);
    renderTOC(rendered.toc); enhanceArticle(result.snapshot, choice.path);
    article.hidden = false; article.setAttribute('aria-busy', 'false'); currentKey = key;
    scrollToHash();
  } catch {
    if (id !== request) return;
    $('#doc-status').textContent = t('文档加载失败', 'Document could not be loaded');
    $('#doc-status').classList.add('is-warning'); $('#doc-error').hidden = false;
    article.setAttribute('aria-busy', 'false');
  }
}
$('#doc-search').addEventListener('input', renderNavigation);
$('#doc-retry').addEventListener('click', () => loadDocument({ force: true }));
document.addEventListener('click', event => {
  const a = event.target.closest('a[href]');
  if (!a || a.target || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || !url.searchParams.has('doc') || (url.searchParams.get('lang') && url.searchParams.get('lang') !== language())) return;
  if (url.search === location.search && url.hash) return;
  event.preventDefault(); history.pushState(null, '', url);
  if (!url.hash) window.scrollTo({ top: 0, behavior: 'instant' });
  if (matchMedia('(max-width: 760px)').matches) $('.reader-sidebar details').open = false;
  loadDocument();
});
window.addEventListener('popstate', () => {
  const requested = new URL(location.href).searchParams.get('lang');
  if (['zh','en'].includes(requested) && requested !== language()) window.TySite.syncLanguageFromURL();
  else loadDocument();
});
window.addEventListener('hashchange', scrollToHash);
window.addEventListener('ty:languagechange', () => {
  const url = new URL(location.href); url.hash = ''; history.replaceState(null, '', url);
  window.scrollTo({ top: 0, behavior: 'instant' }); loadDocument({ force: true });
});
if (matchMedia('(max-width: 1100px)').matches) $('.reader-toc details').open = false;
if (matchMedia('(max-width: 760px)').matches) $('.reader-sidebar details').open = false;
loadDocument();
