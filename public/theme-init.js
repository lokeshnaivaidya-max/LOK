(function () {
  try {
    var pref = localStorage.getItem('lok-theme-preference') || 'light';
    var isDark =
      pref === 'dark' ||
      (pref === 'system' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', isDark ? 'black' : 'light');
    document.documentElement.classList.toggle('dark', isDark);
  } catch (e) {}
})();
