'use client';

import { useEffect } from 'react';

export function ThemeSync() {
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    function handleChange(event: MediaQueryListEvent) {
      const saved = localStorage.getItem('sm_theme');
      if (saved === 'dark' || saved === 'light') return;
      document.documentElement.setAttribute(
        'data-theme',
        event.matches ? 'dark' : 'light',
      );
    }

    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  return null;
}
