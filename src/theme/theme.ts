export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'event-planner:theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The theme the user picked earlier, or null if they never picked one. */
export function getStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null; // storage can be blocked, for example in private windows or sandboxed frames
  }
}

export function storeTheme(theme: Theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore: the choice still applies for this visit
  }
}

export function getSystemTheme(): Theme {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

/** Subscribes to the operating system's light/dark setting. Returns an unsubscribe function. */
export function onSystemThemeChange(callback: (theme: Theme) => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const query = window.matchMedia(DARK_QUERY);
  const listener = (e: MediaQueryListEvent) => callback(e.matches ? 'dark' : 'light');
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
