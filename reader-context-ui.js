// All links and text are rendered by the server. Only the visible language changes here.
(() => {
  function show(language) {
    document.querySelectorAll('[data-reader-language]').forEach(panel => {
      panel.hidden = panel.dataset.readerLanguage !== language;
    });
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-lang]');
    if (button && ['fr', 'en', 'it'].includes(button.dataset.lang)) show(button.dataset.lang);
  });
})();
