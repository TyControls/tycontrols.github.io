(() => {
  const preview = document.querySelector('#framework-preview');
  const frameworks = { advchart: 'Lazarus LCL', vcl: 'Delphi VCL', fmx: 'Delphi FMX' };
  const samples = document.querySelectorAll('.chart-samples [data-image]');
  const frameworkButtons = document.querySelectorAll('[data-framework]');
  const paletteButtons = document.querySelectorAll('[data-palette]');
  let framework = document.querySelector('[data-framework][aria-pressed=true]').dataset.framework;
  let palette = 'light';

  function setImage(button, src) {
    button.dataset.image = src;
    button.querySelector('img').setAttribute('src', src);
  }
  function updatePreview() {
    const name = frameworks[framework];
    const en = window.TySite.getLanguage() === 'en';
    preview.dataset.caption = name + (palette === 'dark' ? ' · 深色' : ' · 浅色');
    preview.dataset.captionEn = name + (palette === 'dark' ? ' · Dark' : ' · Light');
    const caption = en ? preview.dataset.captionEn : preview.dataset.caption;
    preview.setAttribute('aria-label', (en ? 'Enlarge screenshot · ' : '放大截图 · ') + caption);
    preview.querySelector('img').alt = 'TyAdvanceChart · ' + caption;
    document.querySelector('#framework-caption').textContent = caption;
    setImage(preview, 'assets/advancechart/' + framework + '/main-' + palette + '.png');
  }
  frameworkButtons.forEach(button => button.addEventListener('click', () => {
    framework = button.dataset.framework;
    frameworkButtons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    updatePreview();
  }));
  paletteButtons.forEach(button => button.addEventListener('click', () => {
    palette = button.dataset.palette;
    paletteButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.palette === palette)));
    samples.forEach(b => setImage(b, b.dataset.image.replace(/-(light|dark)\.png$/, '-' + palette + '.png')));
    updatePreview();
  }));
  window.addEventListener('ty:languagechange', updatePreview);
  updatePreview();
})();
