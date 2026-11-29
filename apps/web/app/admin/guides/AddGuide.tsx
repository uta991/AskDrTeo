'use client';

import { useState } from 'react';
import { GuideForm } from './GuideForm';
import styles from '../admin.module.css';

export function AddGuide() {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button className={styles.outlineButton} onClick={() => setOpen(true)}>
        + ახალი გზამკვლევი
      </button>
    );
  }

  return <GuideForm onDone={() => setOpen(false)} />;
}
