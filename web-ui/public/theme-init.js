// Applies the stored or system theme before the app starts, so the first paint has the right colours.
(function () {
  try {
    var key = 'pack-composer.theme';
    var stored = localStorage.getItem(key);
    var mode = stored === 'dark' || stored === 'light' || stored === 'system' ? stored : 'system';
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var resolved = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
    document.documentElement.classList.toggle('dark', resolved === 'dark');
    document.documentElement.setAttribute('data-theme', resolved);
  } catch (_) {}
})();
