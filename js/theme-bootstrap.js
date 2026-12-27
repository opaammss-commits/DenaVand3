(function () {
  try {
    var mode = localStorage.getItem('denavand_theme_mode');
    document.documentElement.setAttribute('data-theme',
      mode === 'light' || mode === 'dim' || mode === 'dark' ? mode : 'dark');
  } catch (_) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
