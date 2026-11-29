'use client';

import { useEffect, useState } from 'react';
import { THEME_KEY as KEY } from './theme-boot';
import styles from './theme-switch.module.css';

type ThemeMode = 'dark' | 'light' | 'auto';

/** დაჭერის რიგი — იგივე, რაც აპში: მუქი → ღია → ავტომატური → მუქი… */
const NEXT: Record<ThemeMode, ThemeMode> = { dark: 'light', light: 'auto', auto: 'dark' };

const LABEL: Record<ThemeMode, string> = {
  dark: 'მუქი თემა',
  light: 'ღია თემა',
  auto: 'ავტომატური თემა',
};

/** <html data-theme> — globals.css მასზე ცვლის ფერებს. */
function apply(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'auto') delete root.dataset.theme;
  else root.dataset.theme = mode;
}

/**
 * თემის ღილაკი — ერთი წრე, დაჭერით რიგრიგობით იცვლება.
 *
 * ხატულა მიმდინარე რეჟიმს აჩვენებს: მთვარე — მუქი, მზე — ღია,
 * „A" — ავტომატური (კომპიუტერის/ტელეფონის პარამეტრით). არჩევანი
 * localStorage-შია; პირველ კადრს layout-ის სკრიპტი აყენებს.
 */
export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>('auto');

  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored === 'dark' || stored === 'light') setMode(stored);
    } catch {
      // შენახვა მიუწვდომელია (კერძო რეჟიმი) — ავტომატური რჩება
    }
  }, []);

  const cycle = () => {
    const next = NEXT[mode];
    setMode(next);
    apply(next);
    try {
      if (next === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // მიმდინარე გვერდზე მაინც იცვლება
    }
  };

  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={cycle}
      aria-label={`${LABEL[mode]} — შეცვლა`}
      title={LABEL[mode]}
    >
      {mode === 'auto' ? (
        <span className={styles.auto}>A</span>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
          {mode === 'dark' ? (
            <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" strokeLinejoin="round" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path
                d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      )}
    </button>
  );
}
