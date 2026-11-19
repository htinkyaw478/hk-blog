/**
 * Two-state Dark / Light Theme Toggle Controller
 * Follows modern-web-guidance:
 * - Toggles against the currently rendered scheme
 * - Stores literal "light" or "dark" only when overriding system preference
 * - Removes localStorage entry when returning to match system preference
 * - Syncs across open tabs via the window "storage" event
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'color-scheme';
  const mql = window.matchMedia('(prefers-color-scheme: dark)');

  function getMeta() {
    return document.querySelector('meta[name="color-scheme"]');
  }

  function getStored() {
    try {
      const val = localStorage.getItem(STORAGE_KEY);
      return val === 'light' || val === 'dark' ? val : null;
    } catch (_e) {
      return null;
    }
  }

  function getRenderedScheme() {
    const stored = getStored();
    if (stored) return stored;
    return mql.matches ? 'dark' : 'light';
  }

  function applyScheme(value) {
    const meta = getMeta();
    if (meta) {
      meta.content = value || 'light dark';
    }
  }

  function toggleTheme() {
    const currentRendered = getRenderedScheme();
    const target = currentRendered === 'dark' ? 'light' : 'dark';
    const systemScheme = mql.matches ? 'dark' : 'light';

    let nextStored = null;
    if (target !== systemScheme) {
      nextStored = target;
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch (_e) {
        // Apply in-memory even if storage is blocked
        applyScheme(target);
        return;
      }
    } else {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_e) {
        applyScheme('light dark');
        return;
      }
    }

    applyScheme(nextStored || 'light dark');
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', toggleTheme);
    });
  });

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      applyScheme(getStored() || 'light dark');
    }
  });
})();
