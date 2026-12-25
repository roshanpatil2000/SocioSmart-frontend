'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';

export function BrandScrollTopLink({ children }: { children: ReactNode }) {
  return (
    <Link
      href="/"
      onClick={(e) => {
        if (window.scrollY > 0) {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }}
      className="flex items-center gap-2.5"
    >
      {children}
    </Link>
  );
}

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function handleScroll() {
      setVisible(window.scrollY > 300);
    }
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      title="Back to top"
      className="animate-pop-in fixed bottom-6 right-6 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-[#0f766e] text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-[#0d655f] active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#0f766e]/40"
    >
      <i
        aria-hidden="true"
        className="fi fi-rr-arrow-small-up text-xl leading-none"
      />
    </button>
  );
}
