import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../test/renderApp';
import { THEME_STORAGE_KEY } from './theme';

/** Fakes the operating system's light/dark setting, and lets a test flip it. */
function mockSystemTheme(dark: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const query = {
    matches: dark,
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_: string, l: (e: MediaQueryListEvent) => void) => listeners.add(l),
    removeEventListener: (_: string, l: (e: MediaQueryListEvent) => void) => listeners.delete(l),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => query));
  return {
    change(nextDark: boolean) {
      query.matches = nextDark;
      act(() => listeners.forEach((l) => l({ matches: nextDark } as MediaQueryListEvent)));
    },
  };
}

const html = () => document.documentElement;
const toggle = () => screen.getByRole('button', { name: 'Dark mode' });

describe('Theme toggle', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('follows the system setting when nothing has been picked', async () => {
    mockSystemTheme(true);
    renderApp('/events');
    await screen.findByRole('table');
    expect(html()).toHaveAttribute('data-theme', 'dark');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches theme on click and remembers the choice', async () => {
    mockSystemTheme(false);
    const { user } = renderApp('/events');
    await screen.findByRole('table');
    expect(html()).toHaveAttribute('data-theme', 'light');
    await user.click(toggle());
    expect(html()).toHaveAttribute('data-theme', 'dark');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('works from the keyboard', async () => {
    mockSystemTheme(false);
    const { user } = renderApp('/events');
    await screen.findByRole('table');
    toggle().focus();
    await user.keyboard('{Enter}');
    expect(html()).toHaveAttribute('data-theme', 'dark');
    await user.keyboard(' ');
    expect(html()).toHaveAttribute('data-theme', 'light');
  });

  it('keeps a saved choice over the system setting, and stops following the system once picked', async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');
    const system = mockSystemTheme(true);
    renderApp('/events');
    await screen.findByRole('table');
    expect(html()).toHaveAttribute('data-theme', 'light');
    system.change(true);
    expect(html()).toHaveAttribute('data-theme', 'light');
  });

  it('updates live when the system setting changes and nothing has been picked', async () => {
    const system = mockSystemTheme(false);
    renderApp('/events');
    await screen.findByRole('table');
    system.change(true);
    expect(html()).toHaveAttribute('data-theme', 'dark');
  });
});
