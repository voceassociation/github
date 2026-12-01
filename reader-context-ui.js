// All links and text are rendered by the server. Only the visible language changes here.
(() => {
  function show(language) {
    if (!['fr', 'en', 'it'].includes(language)) return;
    document.querySelectorAll('[data-reader-language]').forEach(panel => {
      panel.hidden = panel.dataset.readerLanguage !== language;
    });
  }
  const sync = () => show(document.documentElement.lang.split('-')[0]);
  sync();
  new MutationObserver(sync).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-lang]');
    if (button && ['fr', 'en', 'it'].includes(button.dataset.lang)) show(button.dataset.lang);
  });
})();
