'use client';

import { useState, type InputHTMLAttributes } from 'react';
import styles from './password-input.module.css';

/**
 * პაროლის ველი თვალის ღილაკით.
 *
 * დაჭერით პაროლი ჩანს, ხელახლა დაჭერით — ისევ იმალება. ღილაკი
 * `type="button"`-ია, რომ ფორმა შემთხვევით არ გაიგზავნოს.
 */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);

  return (
    <span className={styles.wrap}>
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className={styles.toggle}
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'პაროლის დამალვა' : 'პაროლის ჩვენება'}
        aria-pressed={visible}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <line x1="3" y1="3" x2="21" y2="21" />}
        </svg>
      </button>
    </span>
  );
}
