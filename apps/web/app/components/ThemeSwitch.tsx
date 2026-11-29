'use client';

import { useEffect, useState } from 'react';
import { THEME_KEY as KEY } from './theme-boot';
import styles from './theme-switch.module.css';

type ThemeMode = 'dark' | 'light' | 'auto';

const OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: 'მუქი' },
  { value: 'light', label: 'ღია' },
  { value: 'auto', label: 'ავტომატური' },
];

/** <html data-theme> — globals.css მასზე ცვლის ფერებს. */
function apply(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'auto') delete root.dataset.theme;
  else root.dataset.theme = mode;
}

/**
 * თემის გადამრთველი: მუქი | ღია | ავტომატური.
 *
 * არჩევანი localStorage-შია — ის მხოლოდ ამ ბრაუზერის საკითხია.
 * „ავტომატური" კომპიუტერის/ტელეფონის პარამეტრს მიჰყვება.
 * პირველივე კადრს layout-ის სკრიპტი აყენებს, აქ მხოლოდ ცვლილებაა.
 */
export function ThemeSwitch() {
  const [mode, setMode] = useState<ThemeMode>('auto');

  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored === 'dark' || stored === 'light') setMode(stored);
    } catch {
      // შენახვა მიუწვდომელია (კერძო რეჟიმი) — ავტომატური რჩება
    }
  }, []);

  const choose = (next: ThemeMode) => {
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
    <div className={styles.switch} role="radiogroup" aria-label="თემა">
      {OPTIONS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          className={mode === value ? `${styles.option} ${styles.active}` : styles.option}
          onClick={() => choose(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

