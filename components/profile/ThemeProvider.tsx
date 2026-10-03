'use client';
import { useEffect } from 'react';

export type Theme = 'system' | 'light' | 'dark';

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

export function storedTheme(): Theme {
  if (typeof window === 'undefined') return 'system';
  return (localStorage.getItem('roll-theme') as Theme) || 'system';
}

export default function ThemeProvider() {
  useEffect(() => {
    applyTheme(storedTheme());
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if (storedTheme() === 'system') applyTheme('system'); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return null;
}
