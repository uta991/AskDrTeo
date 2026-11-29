'use client';

import { useState, useTransition } from 'react';
import { setMarketingConsent } from './actions';
import styles from './profile.module.css';

/**
 * სიახლეები და მილოცვები SMS-ით.
 *
 * SMS-ის ბოლოს „გამორთვა: askdrteo.com/profile" წერია — აქედან
 * ერთი დაჭერით ითიშება.
 */
export function ConsentToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !on;
    setOn(next);
    setError(null);
    startTransition(async () => {
      const result = await setMarketingConsent(next);
      if (result.error) {
        setOn(!next);
        setError(result.error);
      }
    });
  };

  return (
    <div>
      <label className={styles.consent}>
        <input type="checkbox" checked={on} onChange={toggle} disabled={pending} />
        <span>მსურს სიახლეებისა და მილოცვების მიღება SMS-ით</span>
      </label>
      {!!error && <p className={styles.consentError}>{error}</p>}
    </div>
  );
}
