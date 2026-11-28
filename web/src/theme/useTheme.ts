import { useEffect, useSyncExternalStore } from 'react';
import type { ThemeChoice, ThemeTokens } from '../core/types';

export const THEME_STORAGE_KEY = 'boardbol.theme';

const darkQuery = '(prefers-color-scheme: dark)';

/** Read the saved choice. Storage can be blocked, so never throw. */
export function loadThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    /* private window or blocked storage */
  }
  return 'system';
}

function saveThemeChoice(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    /* ignore */
  }
}

/** Apply a choice to <html>: no attribute means "follow the system". */
export function applyThemeChoice(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
}

function subscribeSystem(cb: () => void): () => void {
  const mq = window.matchMedia(darkQuery);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function systemIsDark(): boolean {
  return window.matchMedia(darkQuery).matches;
}

/**
 * Keeps <html data-theme> and localStorage in sync with the store's choice,
 * and returns the theme actually showing ('light' or 'dark').
 */
export function useTheme(choice: ThemeChoice): 'light' | 'dark' {
  const sysDark = useSyncExternalStore(subscribeSystem, systemIsDark, () => false);

  useEffect(() => {
    applyThemeChoice(choice);
    saveThemeChoice(choice);
  }, [choice]);

  if (choice === 'system') return sysDark ? 'dark' : 'light';
  return choice;
}

const TOKEN_NAMES: (keyof ThemeTokens)[] = [
  'bg',
  'dot',
  'panel',
  'border',
  'text',
  'muted',
  'accent',
  'active',
  'found',
  'discard',
  'error',
];

/**
 * Colour tokens as `var(--x)` references. Renderers pass these straight to SVG
 * fill/stroke, so they follow the theme with no re-render.
 */
export const themeVars: ThemeTokens = Object.fromEntries(
  TOKEN_NAMES.map((n) => [n, `var(--${n})`]),
) as unknown as ThemeTokens;
