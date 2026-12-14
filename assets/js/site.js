/* InfoVisa — navigation commune aux guides et à leurs archives. */
(() => {
  'use strict';
  const root = document.documentElement;
  const lang = root.lang || 'fr';
  const tools = document.querySelector('.header-tools');
  const nav = document.querySelector('.site-header nav');
  const language = tools.querySelector('.lang-switch');
  const summary = language.querySelector('summary');
  const icons = {
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
    dark: '<path d="M20.5 14.3A9 9 0 019.7 3.5a9 9 0 1010.8 10.8Z"/>',
    auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 010 18Z" fill="currentColor"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    close: '<path d="M5 5l14 14M19 5L5 19"/>'
  };
  function icon(name) {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${icons[name]}</svg>`;
  }
  function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function save(key, value) { try { localStorage.setItem(key, value); } catch { /* Navigation privée. */ } }

  const liveHome = lang === 'fr' ? '/' : '/' + lang + '/live/';
  // Sur certaines pages, « Accueil » et « Monde en direct » sont deux entrées distinctes.
  const world = nav.querySelector('a[href="' + liveHome + '"]');
  if (world) world.href = liveHome + '#world';
  document.querySelectorAll('a[href="/' + lang + '/"]').forEach(link => {
    if (!link.closest('.lang-switch')) link.href = liveHome;
  });
  document.querySelectorAll('.brand-mark').forEach(mark => mark.setAttribute('aria-hidden', 'true'));
  document.querySelectorAll('meta[name=theme-color]').forEach(meta => { meta.content = '#07090c'; });
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // Certaines archives n’ont qu’une langue dans le menu, mais les cinq dans le head.
  const languageNames = { fr: 'Français', en: 'English', de: 'Deutsch', es: 'Español', pt: 'Português' };
  summary.textContent = lang.toUpperCase();
  const menu = language.querySelector('ul');
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(alt => {
    const code = alt.hreflang;
    if (!languageNames[code]) return;
    let a = menu.querySelector('a[href^="/' + code + '/"]');
    if (!a) {
      a = document.createElement('a');
      const li = document.createElement('li');
      li.append(a);
      menu.append(li);
    }
    const pathname = new URL(alt.href).pathname;
    a.href = pathname === '/' + code + '/' ? (code === 'fr' ? '/' : '/' + code + '/live/') : pathname;
    a.lang = a.hreflang = code;
    a.textContent = languageNames[code];
    if (lang === code) a.setAttribute('aria-current', 'page');
  });

  // Le choix Live est prioritaire. L’ancien mode automatique suit le système.
  const themeKey = 'infovisa-theme';
  const legacyKey = 'infovisa_theme_v1';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const themeButton = tools.querySelector('[data-theme-toggle]') || document.createElement('button');
  themeButton.type = 'button';
  themeButton.dataset.themeToggle = '';
  tools.prepend(themeButton);
  const names = {
    fr: { auto: 'Thème automatique', light: 'Thème clair', dark: 'Thème sombre' },
    en: { auto: 'System theme', light: 'Light theme', dark: 'Dark theme' },
    de: { auto: 'Systemdesign', light: 'Helles Design', dark: 'Dunkles Design' },
    es: { auto: 'Tema automático', light: 'Tema claro', dark: 'Tema oscuro' },
    pt: { auto: 'Tema automático', light: 'Tema claro', dark: 'Tema escuro' }
  }[lang];
  function restoredTheme() {
    const value = read(themeKey) || read(legacyKey);
    return value === 'light' || value === 'dark' ? value : 'auto';
  }
  let preference = restoredTheme();
  function nextTheme() {
    const standard = dark.matches ? 'dark' : 'light';
    if (preference === 'auto') return dark.matches ? 'light' : 'dark';
    return preference === standard ? 'auto' : standard;
  }
  function applyTheme() {
    root.dataset.theme = preference === 'auto' ? (dark.matches ? 'dark' : 'light') : preference;
    themeButton.innerHTML = icon(preference);
    themeButton.title = names[preference] + ' → ' + names[nextTheme()];
    themeButton.setAttribute('aria-label', themeButton.title);
  }
  applyTheme();
  themeButton.addEventListener('click', () => {
    preference = nextTheme();
    save(legacyKey, preference);
    if (preference === 'auto') {
      try { localStorage.removeItem(themeKey); } catch { /* Navigation privée. */ }
    } else save(themeKey, preference);
    applyTheme();
  });
  dark.addEventListener('change', applyTheme);
  window.addEventListener('storage', event => {
    if ([themeKey, legacyKey, null].includes(event.key)) {
      preference = restoredTheme();
      applyTheme();
    }
  });

  const menuButton = tools.querySelector('.menu-btn') || document.createElement('button');
  menuButton.type = 'button';
  menuButton.classList.add('menu-btn');
  if (!menuButton.hasAttribute('aria-label')) menuButton.setAttribute('aria-label', 'Menu');
  nav.id = 'main-nav';
  menuButton.setAttribute('aria-controls', nav.id);
  tools.append(menuButton);
  function openMenu(show) {
    nav.classList.toggle('open', show);
    menuButton.setAttribute('aria-expanded', String(show));
    menuButton.innerHTML = icon(show ? 'close' : 'menu');
    if (show) language.open = false;
  }
  const compact = matchMedia('(max-width: 1279px)');
  const search = document.querySelector('.search-box');
  function positionMenu() {
    openMenu(false);
    if (search) {
      if (compact.matches) nav.append(search);
      else tools.prepend(search);
    }
  }
  positionMenu();
  compact.addEventListener('change', positionMenu);
  menuButton.addEventListener('click', event => {
    const show = !nav.classList.contains('open');
    openMenu(show);
    if (show && event.detail === 0) nav.querySelector('a').focus();
  });
  document.addEventListener('click', event => {
    if (!language.contains(event.target)) language.open = false;
    if (nav.classList.contains('open') && !event.composedPath().includes(menuButton) &&
        (!nav.contains(event.target) || event.target.closest('a'))) openMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (!language.contains(event.target)) language.open = false;
    if (nav.classList.contains('open') && !nav.contains(event.target) && event.target !== menuButton) openMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (language.open) {
        language.open = false;
        summary.focus();
      } else if (nav.classList.contains('open')) {
        openMenu(false);
        menuButton.focus();
      } else document.querySelector('.country-panel.open')?.classList.remove('open');
    }
    if (search && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (compact.matches) openMenu(true);
      const input = search.querySelector('input');
      input.focus();
      input.select();
    }
  });
  search?.querySelector('input').addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.value.trim()) {
      event.preventDefault();
      location.href = 'https://www.google.com/search?q=site%3Ainfovisa.lu+' + encodeURIComponent(event.target.value.trim());
    }
  });

  // Les anciennes pages conservent le gestionnaire de consentement de main.js.
  const banner = document.querySelector('.cookie-banner');
  const cookieKey = 'infovisa_consent_v2';
  if (banner && !window.Cookiebot && nav.classList.contains('nav-main')) {
    if (!read(cookieKey)) setTimeout(() => banner.classList.add('show'), 800);
    banner.addEventListener('click', event => {
      const button = event.target.closest('[data-cookie]');
      if (!button) return;
      save(cookieKey, button.dataset.cookie);
      banner.classList.remove('show');
    });
  }

  document.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (!window.__worldMap) return;
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.toggle('active', c === chip));
      window.__worldMap.applyFilter(chip.dataset.filter);
    });
  });
  document.querySelector('[data-panel-close]')?.addEventListener('click', () => {
    document.querySelector('.country-panel')?.classList.remove('open');
  });
})();
