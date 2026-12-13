(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const store = {get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},remove(k){try{localStorage.removeItem(k)}catch{}}};
  const languagePreferenceKey = 'ty-language-preference';
  const requestedLanguage = TyLanguage.normalize(new URLSearchParams(location.search).get('lang'));
  let languageMode = requestedLanguage || TyLanguage.normalize(store.get(languagePreferenceKey)) || 'auto';
  const browserLanguage = () => TyLanguage.resolve({languages:navigator.languages,language:navigator.language});
  let lang = languageMode === 'auto' ? browserLanguage() : languageMode;
  let allControls = [], currentCategory = '', currentExample = 'mail', catalogState = 'loading', toastTimer;
  const originalLinks = new Map($$('a[href]').map(el => [el,el.getAttribute('href')]));
  const original = new Map($$('[data-en]').map(el => [el,el.innerHTML]));
  const originalAttributes = new Map($$('[data-en-aria-label], [data-en-alt]').map(el => [el,{label:el.getAttribute('aria-label'),alt:el.getAttribute('alt')}]));
  const exampleData = {
    mail: { zh:['一封邮件，也有好体验。','文件夹导航、邮件列表与阅读窗格。用熟悉的组件，构建层次清晰的三栏工作界面。'], en:['A better space for every message.','Folder navigation, a message list, and a reading pane. Familiar components create a clear, three-column workspace.'] },
    files: { zh:['文件有序，操作从容。','文件夹树、多标签、路径导航与预览，组合成一个完整的桌面文件管理界面。'], en:['Everything in its right place.','A folder tree, multiple tabs, breadcrumbs, and previews come together in a complete desktop file explorer.'] },
    music: { zh:['给音乐，一个自己的空间。','专辑、播放队列、进度与音量。以现代密度和独立样式表构建播放器界面。'], en:['Give your music a home.','Albums, a play queue, progress, and volume controls. A music interface built with modern density and its own stylesheet.'] },
    message: { zh:['让每一次沟通，更清晰。','会话列表与聊天窗口，展示桌面通讯应用的完整界面组合。'], en:['Room for every conversation.','A conversation list and a chat window demonstrate a complete interface for a desktop messaging app.'] },
    calendar: { zh:['把一周安排得井井有条。','周视图与日程展示，让桌面应用中的时间管理更加直观。'], en:['Make room for your week.','A week view and event display bring a clear sense of time to the desktop.'] },
    recipes: { zh:['把实用想法，做成桌面工具。','按份数换算用料、分步做法，一套组件也能承载生活中的小工具。'], en:['Turn a useful idea into an app.','Portion-based ingredient calculations and step-by-step instructions show another side of desktop components.'] }
  };
  function t(zh,en){return lang === 'en' ? en : zh}
  function docLink(path, hash = '') {
    const url = new URL('guide.html',document.baseURI);
    url.searchParams.set('doc',path.replace(/\.en\.md$/,'.md'));
    if(languageMode !== 'auto')url.searchParams.set('lang',lang);
    url.hash = hash;
    return url.href;
  }
  function notify(text) {
    const el = $('.toast'); if(!el)return;
    clearTimeout(toastTimer); el.textContent = text; el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function updateExample() {
    if(!$('#example-title'))return;
    const data = exampleData[currentExample][lang];
    $('#example-title').textContent = data[0];
    $('#example-description').textContent = data[1];
    const image = 'assets/images/modern-' + currentExample + '.png';
    $('#example-image').src = image;
    $('#example-image').alt = 'TyControls Modern ' + currentExample;
    const zoom = $('#example-zoom');
    zoom.dataset.image = image;
    zoom.dataset.caption = 'TyControls Modern ' + currentExample + ' · 真实应用截图';
    zoom.dataset.captionEn = 'TyControls Modern ' + currentExample + ' · Actual application screenshot';
    $('#example-source').href = 'https://github.com/TyControls/TyControls/tree/main/examples/modern/' + currentExample;
  }
  function updateLanguageLinks() {
    originalLinks.forEach((href,el) => {
      const url = new URL(href,document.baseURI);
      if(url.origin !== location.origin || !['http:','https:'].includes(url.protocol))return;
      if(languageMode === 'auto')url.searchParams.delete('lang');
      else url.searchParams.set('lang',lang);
      el.href = url.href;
    });
  }
  function setLanguage(value, {persist = false} = {}) {
    languageMode = TyLanguage.normalize(value) || 'auto';
    lang = languageMode === 'auto' ? browserLanguage() : languageMode;
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    if(persist){
      if(languageMode === 'auto')store.remove(languagePreferenceKey);
      else store.set(languagePreferenceKey,lang);
    }
    original.forEach((zh,el) => {
      if(lang === 'en') el.textContent = el.dataset.en;
      else el.innerHTML = zh;
    });
    originalAttributes.forEach((zh,el) => {
      if(el.hasAttribute('data-en-aria-label'))el.setAttribute('aria-label',lang === 'en' ? el.dataset.enAriaLabel : zh.label);
      if(el.hasAttribute('data-en-alt'))el.setAttribute('alt',lang === 'en' ? el.dataset.enAlt : zh.alt);
    });
    $('.language-select').value = languageMode;
    $('.language-select').setAttribute('aria-label',t('网站语言','Website language'));
    $('.brand').setAttribute('aria-label',t('TyControls 首页','TyControls homepage'));
    $('.menu-toggle').setAttribute('aria-label',t('切换导航菜单','Toggle navigation menu'));
    $('.dialog-close')?.setAttribute('aria-label',t('关闭预览','Close preview'));
    $('.image-dialog')?.setAttribute('aria-label',t('截图预览','Screenshot preview'));
    $$('[data-image]').forEach(el => el.setAttribute('aria-label', page === 'advancechart'
      ? t('放大截图 · ' + el.dataset.caption, 'Enlarge screenshot · ' + el.dataset.captionEn)
      : t('放大截图','Enlarge screenshot')));
    if($('#theme-image'))$('#theme-image').alt='TyControls '+$('#theme-caption').textContent+t(' 主题截图',' theme screenshot');
    const titles = {advancechart:'TyAdvanceChart · TyControls',home:t('TyControls — 为 Lazarus 打造现代桌面界面','TyControls — Modern desktop interfaces for Lazarus'),components:t('控件目录 · TyControls','Component library · TyControls'),docs:t('文档中心 · TyControls','Documentation · TyControls'),'404':t('找不到页面 · TyControls','Page not found · TyControls')};
    document.title = titles[document.body.dataset.page] || 'TyControls';
    const descriptions = {
      advancechart:t('TyAdvanceChart 是 TyControls 的原生图表控件。查看 Lazarus LCL、Delphi VCL 和 FMX 示例、安装指南与 API。','TyAdvanceChart is a native TyControls chart component. Explore Lazarus LCL, Delphi VCL and FMX examples, setup guides and API documentation.'),
      home:t('TyControls：面向 Lazarus / Free Pascal 的开源自绘控件库。统一主题、跨平台界面、丰富控件与完整示例。','TyControls is an open-source, custom-drawn component library for Lazarus and Free Pascal. Explore cross-platform interfaces, themes, components, and complete examples.'),
      components:t('搜索 TyControls 控件，按分类浏览功能说明，打开 API 文档。','Search TyControls components, browse their features by category, and open the API reference.'),
      docs:t('TyControls 安装指南、API 文档、主题参考、示例和平台兼容性。','TyControls installation guides, component APIs, theme reference, examples, and platform support.'),
      '404':t('页面不存在。返回 TyControls 官网。','Page not found. Return to the TyControls homepage.')
    };
    const description = descriptions[document.body.dataset.page] || descriptions.home;
    $('meta[name="description"]')?.setAttribute('content',description);
    $('meta[property="og:description"]')?.setAttribute('content',description);
    $('meta[property="og:title"]')?.setAttribute('content',document.title);
    if($('#control-search')){
      $('#control-search').placeholder=t('搜索控件名称或功能，例如：Grid、表格、按钮','Search by name or feature, e.g. Grid, button, tree');
      $('#control-search').setAttribute('aria-label',t('搜索控件','Search components'));
      $('.clear-search').setAttribute('aria-label',t('清空搜索','Clear search'));
      if(catalogState === 'ready'){renderCategories();renderControls()}
      else if(catalogState === 'error')renderCatalogError();
    }
    updateExample();
    const url = new URL(location.href);
    if(languageMode === 'auto')url.searchParams.delete('lang');
    else if(persist || url.searchParams.has('lang'))url.searchParams.set('lang',lang);
    history.replaceState(null,'',url);
    updateLanguageLinks();
    $$('[data-doc]').forEach(a => a.href=docLink('docs/'+a.dataset.doc+'.md'));
    $$('[data-repo-doc]').forEach(a => a.href=docLink(a.dataset.repoDoc+'.md'));
    window.dispatchEvent(new CustomEvent('ty:languagechange',{detail:{lang,mode:languageMode}}));
  }
  $('.language-select')?.addEventListener('change',event=>setLanguage(event.target.value,{persist:true}));
  window.addEventListener('languagechange',()=>{if(languageMode === 'auto')setLanguage('auto')});
  const menu = $('.menu-toggle'), mobile = $('#mobile-nav');
  menu?.addEventListener('click',()=>{const open = menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));mobile.hidden=!open});
  mobile?.addEventListener('click',e=>{if(e.target.closest('a')){mobile.hidden=true;menu.setAttribute('aria-expanded','false')}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && mobile){mobile.hidden=true;menu.setAttribute('aria-expanded','false')}});
  const page = document.body.dataset.page;
  if(['components','docs','guide','advancechart'].includes(page)) {
    $$('nav a').filter(a => a.getAttribute('href') === (page === 'guide' ? 'docs' : page)+'.html').forEach(a=>a.setAttribute('aria-current','page'));
  }
  $('#year').textContent = new Date().getFullYear();
  const dialog = $('.image-dialog');
  $$('[data-image]').forEach(button=>button.addEventListener('click',()=>{
    const caption = lang === 'en' ? button.dataset.captionEn : button.dataset.caption;
    dialog.querySelector('img').src = button.dataset.image;
    dialog.querySelector('img').alt = caption;
    dialog.querySelector('p').textContent = caption;
    dialog.showModal();
    document.body.style.overflow='hidden';
  }));
  dialog?.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
  dialog?.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}});
  dialog?.addEventListener('close',()=>{document.body.style.overflow=''});
  $$('.theme-option').forEach(button=>button.addEventListener('click',()=>{
    $$('.theme-option').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button))});
    const name=button.dataset.theme,label=button.children[1].textContent,image='assets/images/skin-'+name+'.png';
    $('#theme-image').src=image;$('#theme-image').alt='TyControls '+label;
    $('#theme-zoom').dataset.image=image;
    $('#theme-zoom').dataset.caption=label+' · TyControls 真实示例截图';
    $('#theme-zoom').dataset.captionEn=label+' · Actual TyControls screenshot';
    $('#theme-name').textContent="'"+name+"'";$('#theme-caption').textContent=label;
  }));
  $$('.showcase-tab').forEach(button=>button.addEventListener('click',()=>{
    $$('.showcase-tab').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button))});
    currentExample=button.dataset.example;updateExample();
  }));
  $$('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{
    const text = document.getElementById(button.dataset.copy).textContent;
    try {
      if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);notify(t('代码已复制','Code copied'));
    } catch {
      const range=document.createRange();range.selectNodeContents(document.getElementById(button.dataset.copy));
      const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
      notify(t('代码已选中，请使用复制快捷键','Code selected. Use your copy shortcut.'));
    }
  }));
  function makeCategory(category,label,count) {
    const button=document.createElement('button');button.type='button';button.className='category-button';
    button.classList.toggle('active',currentCategory===category);button.setAttribute('aria-pressed',String(currentCategory===category));
    const name=document.createElement('span');name.textContent=label;
    const num=document.createElement('span');num.textContent=count;
    button.append(name,num);button.addEventListener('click',()=>{currentCategory=category;renderCategories();renderControls();syncSearchURL()});
    return button;
  }
  function renderCategories() {
    const count = rows => rows.some(r => r.addon) ? (rows.length - 1) + ' + 1' : rows.length;
    const el=$('#category-list');el.replaceChildren(makeCategory('',t('全部控件','All components'),count(allControls)));
    const categories=[...new Set(allControls.map(r=>r.category))];
    categories.forEach(category=>{
      const rows=allControls.filter(r=>r.category===category);
      el.append(makeCategory(category,lang==='en'?rows[0].categoryEn:category,count(rows)));
    });
  }
  function syncSearchURL() {
    const url=new URL(location.href),q=$('#control-search').value.trim();
    if(q)url.searchParams.set('q',q);else url.searchParams.delete('q');
    if(currentCategory)url.searchParams.set('category',currentCategory);else url.searchParams.delete('category');
    history.replaceState(null,'',url);
  }
  function resetSearch() {
    $('#control-search').value='';currentCategory='';renderCategories();renderControls();syncSearchURL();$('#control-search').focus();
  }
  function renderControls() {
    const query=$('#control-search').value.trim().toLowerCase();
    const filtered=allControls.filter(r=>(!currentCategory||r.category===currentCategory)&&(!query||[r.name,r.description,r.descriptionEn,r.category,r.categoryEn].join(' ').toLowerCase().includes(query)));
    $('.clear-search').hidden=!query;
    const addon = filtered.some(row => row.addon);
    const count = filtered.length - Number(addon);
    const total = t('找到 '+count+' 个控件','Showing '+count+(count===1?' component':' components'));
    $('#result-count').textContent = !addon ? total : count ? total + ' + TyAdvanceChart' : t('1 个独立安装的控件','1 separate component');
    const grid=$('#component-grid');grid.replaceChildren();
    if(!filtered.length){
      const div=document.createElement('div');div.className='empty-state';
      const title=document.createElement('h2');title.textContent=t('没有找到匹配的控件','No matching components');
      const p=document.createElement('p');p.textContent=t('试试更短的关键词，或清除分类筛选。','Try a shorter keyword or clear your category filter.');
      const reset=document.createElement('button');reset.type='button';reset.className='button secondary';reset.textContent=t('重置筛选','Reset filters');reset.addEventListener('click',resetSearch);
      div.append(title,p,reset);grid.append(div);return;
    }
    const fragment=document.createDocumentFragment();
    filtered.forEach(row=>{
      const target = new URL(lang === 'en' ? row.urlEn || row.url : row.url, document.baseURI);
      const a=document.createElement('a');a.className='component-card';
      if (row.addon) {
        a.classList.add('addon');
        if (languageMode !== 'auto') target.searchParams.set('lang', lang);
        a.href = target.href;
      } else {
        a.href = docLink(target.searchParams.get('doc'), target.hash);
      }
      const tag=document.createElement('span');tag.className='category-tag';tag.textContent=lang==='en'?row.categoryEn:row.category;
      const heading=document.createElement('h2');heading.textContent=row.name;
      const p=document.createElement('p');p.textContent=lang==='en'?row.descriptionEn:row.description;
      if (row.addon) tag.textContent += t(' · 单独安装', ' · Separate package');
      a.append(tag,heading,p);fragment.append(a);
    });
    grid.append(fragment);
  }
  async function loadControls(){
    if(!$('#control-search'))return;
    try {
      const response=await fetch('assets/controls.json');if(!response.ok)throw new Error('Cannot load catalog');
      // The core JSON stays a one-to-one copy of the library README.
      const controls = await response.json();
      const chart = controls.find(row => row.name === 'TTyChart');
      allControls = [...controls];
      if (chart && !controls.some(row => row.name === 'TTyAdvanceChart')) {
        allControls.splice(controls.indexOf(chart) + 1, 0, {
          name: 'TTyAdvanceChart', addon: true, url: 'advancechart.html',
          category: chart.category, categoryEn: chart.categoryEn,
          description: '用 ECharts 风格的 JSON 绘制交互式图表，支持 Lazarus LCL、Delphi VCL 和 FMX。',
          descriptionEn: 'Interactive charts with ECharts-style JSON for Lazarus LCL, Delphi VCL and FMX.'
        });
      }
      catalogState='ready';
      const params=new URLSearchParams(location.search);
      $('#control-search').value=params.get('q')||'';
      const category=params.get('category');
      currentCategory=allControls.some(r=>r.category===category)?category:'';
      renderCategories();renderControls();
      $('#control-search').addEventListener('input',()=>{renderControls();syncSearchURL()});
      $('.clear-search').addEventListener('click',()=>{$('#control-search').value='';renderControls();syncSearchURL();$('#control-search').focus()});
    }catch{
      catalogState='error';renderCatalogError();
    }
  }
  function renderCatalogError(){
    $('#result-count').textContent=t('目录加载失败','Catalog could not be loaded');
    const div=document.createElement('div');div.className='empty-state';
    const p=document.createElement('p');p.textContent=t('请刷新页面重试，或直接访问 GitHub 控件文档。','Please reload, or open the component reference on GitHub.');
    const a=document.createElement('a');a.className='button secondary';a.href='https://github.com/TyControls/TyControls/blob/main/docs/controls/README.md';a.textContent=t('打开控件文档','Open component reference');div.append(p,a);$('#component-grid').replaceChildren(div);
  }
  window.TySite = Object.freeze({getLanguage:()=>lang,docLink,syncLanguageFromURL:()=>setLanguage(TyLanguage.normalize(new URLSearchParams(location.search).get('lang')) || TyLanguage.normalize(store.get(languagePreferenceKey)) || 'auto')});
  setLanguage(languageMode);
  loadControls();
})();
