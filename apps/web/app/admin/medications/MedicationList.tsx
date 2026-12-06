'use client';

import { useState } from 'react';
import { searchMedications, type Medication } from '@/lib/medications';
import { MedicationRow } from './MedicationRow';
import styles from '../admin.module.css';

/**
 * წამლების სია — დაკეცილი.
 *
 * ცნობარი იზრდება და გაშლილი სია მთელ გვერდს იკავებდა; ადმინი
 * ხსნის, როცა სჭირდება, ან ძებნით პირდაპირ საჭირო წამალზე გადის.
 */
export function MedicationList({ medications }: { medications: Medication[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const found = searchMedications(medications, query);
  const searching = !!query.trim();

  return (
    <section className={styles.medList}>
      <div className={styles.medListBar}>
        <button
          type="button"
          className={styles.medListToggle}
          aria-expanded={open || searching}
          onClick={() => setOpen(!open)}
        >
          <span>ყველა წამალი ({medications.length})</span>
          <span className={styles.chevron} aria-hidden>
            {open || searching ? '▴ აკეცვა' : '▾ გაშლა'}
          </span>
        </button>

        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="წამლის ძებნა"
          className={`${styles.input} ${styles.medSearch}`}
        />
      </div>

      {(open || searching) && (
        <div className={styles.userList}>
          {!found.length && <p className={styles.hint}>ვერაფერი მოიძებნა.</p>}
          {found.map((medication) => (
            <MedicationRow key={medication.id} medication={medication} />
          ))}
        </div>
      )}
    </section>
  );
}
