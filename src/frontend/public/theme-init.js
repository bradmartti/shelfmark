// Apply theme + accent immediately before first paint to prevent flash.
// This runs as a blocking script before the app bundle loads. Keep the storage keys,
// allowed values and colors in sync with src/utils/themePreference.ts and styles.css.
(function () {
  function pick(value, allowed, fallback) {
    return allowed.indexOf(value) >= 0 ? value : fallback;
  }

  var theme = pick(
    localStorage.getItem('preferred-theme') || 'auto',
    ['auto', 'light', 'sepia', 'dark', 'oled'],
    'auto',
  );
  var accent = pick(
    localStorage.getItem('preferred-accent') || 'emerald',
    ['emerald', 'sky', 'violet', 'rose', 'teal'],
    'emerald',
  );

  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  var effective = theme === 'auto' ? (prefersDark ? 'dark' : 'light') : theme;

  var palettes = {
    light: { bg: '#f8f8f8', fg: '#333' },
    sepia: { bg: '#f4ecd8', fg: '#43382c' },
    dark: { bg: '#121212', fg: '#fff' },
    oled: { bg: '#000000', fg: '#f2f2f2' },
  };
  var colors = palettes[effective] || palettes.light;

  document.documentElement.setAttribute('data-theme', effective);
  document.documentElement.setAttribute('data-accent', accent);
  document.documentElement.style.colorScheme =
    effective === 'dark' || effective === 'oled' ? 'dark' : 'light';

  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', colors.bg);
  }

  var s = document.createElement('style');
  s.id = 'theme-init';
  s.textContent = 'html,body,#root{background:' + colors.bg + ';color:' + colors.fg + '}';
  document.head.appendChild(s);

  document.documentElement.classList.add('preload');
})();
