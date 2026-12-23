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
  // Pure presentation hint for the prerendered entry links, before React loads.
  // This never grants access or sends the token anywhere.
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var name = localStorage.key(i);
      if (!name || !/^sb-[a-z0-9-]+-auth-token$/.test(name)) continue;
      var session = JSON.parse(localStorage.getItem(name) || 'null');
      if (session && typeof session.access_token === 'string' && session.access_token &&
        typeof session.refresh_token === 'string' && session.refresh_token && session.user && session.user.id) {
        document.documentElement.setAttribute('data-lok-returning', 'true');
        break;
      }
    }
  } catch (e) {}
})();
