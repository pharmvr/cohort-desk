'use strict';

(() => {
  const key = 'cohort-desk-theme';
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  let preferred;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') preferred = saved;
  } catch {
    // The offline app can still change theme when browser storage is disabled.
  }

  function applyTheme() {
    const theme = preferred || (system.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    const toggle = document.getElementById('theme-toggle');
    if (toggle) toggle.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  window.toggleTheme = () => {
    preferred = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(key, preferred);
    } catch {
      // Keep the selection for this page.
    }
    applyTheme();
  };

  applyTheme();
  document.addEventListener('DOMContentLoaded', applyTheme, { once: true });
  system.addEventListener('change', applyTheme);
})();
