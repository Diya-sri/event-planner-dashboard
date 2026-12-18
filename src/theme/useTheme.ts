import { useCallback, useEffect, useState } from 'react';
import { applyTheme, getStoredTheme, getSystemTheme, onSystemThemeChange, storeTheme, type Theme } from './theme';

/**
 * Follows the system light/dark setting until the user picks a theme, then remembers their pick.
 * The theme is applied as data-theme on <html>, and every colour in styles.css comes from CSS variables keyed on it.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => getStoredTheme() ?? getSystemTheme());
  const [userPicked, setUserPicked] = useState(() => getStoredTheme() !== null);

  useEffect(() => applyTheme(theme), [theme]);

  useEffect(() => {
    if (userPicked) return undefined;
    return onSystemThemeChange(setTheme);
  }, [userPicked]);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark';
      storeTheme(next);
      return next;
    });
    setUserPicked(true);
  }, []);

  return { theme, toggle };
}
