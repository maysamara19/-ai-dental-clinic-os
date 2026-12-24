export const THEME_STORAGE_KEY = 'dental_os_theme';
export type ThemeMode = 'light' | 'dark' | 'system';

/**
 * Inline anti-FOUC script injected in <head> before React hydration.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var t=localStorage.getItem(k)||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;
