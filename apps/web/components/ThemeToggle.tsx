'use client';

import { useEffect, useState } from 'react';
import { THEME_KEY } from '../lib/theme';

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    // The page already carries the saved theme; also follow a change made in another tab.
    const apply = (value: boolean) => {
      if (value) document.documentElement.dataset.theme = 'dark';
      else delete document.documentElement.dataset.theme;
      setDark(value);
    };
    setDark(document.documentElement.dataset.theme === 'dark');
    const sync = (event: StorageEvent) => {
      if (event.key === THEME_KEY) apply(event.newValue === 'dark');
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    if (next) document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
    } catch {
      // Storage refused: the theme holds until the page is reloaded.
    }
  };

  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-pressed={dark} aria-label="Mode sombre" title="Mode sombre">
      <svg className="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
      </svg>
      <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <path d="M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.500 17.500L5 19" />
      </svg>
    </button>
  );
}
