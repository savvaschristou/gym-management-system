/**
 * Light and dark mode. The choice is saved in localStorage; with no saved
 * choice the app follows the device's own setting. The theme is applied as
 * data-theme on <html>, and App.css defines the colors for each.
 */
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'gym.theme';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The saved theme if there is one, otherwise the device's preference. */
export function initialTheme(store: KeyValueStore | undefined, prefersDark: boolean): Theme {
  const saved = store?.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return prefersDark ? 'dark' : 'light';
}

/** Shows the theme on the page and remembers it for next time. */
export function applyTheme(theme: Theme, store?: KeyValueStore): void {
  document.documentElement.dataset.theme = theme;
  store?.setItem(THEME_KEY, theme);
}

/** The theme the page is showing now. */
export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Whether the device asks for dark mode (false where the browser can't say). */
export function deviceWantsDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}
