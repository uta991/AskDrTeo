import Link from 'next/link';
import { SunLogo } from './Brand';
import styles from './locked-notice.module.css';

/** ერთი ტექსტი ყველგან — მშობელმა ერთხელ უნდა გაიგოს, რა უნდა გააკეთოს. */
export const LOCKED_MESSAGE =
  'თქვენ არ გაქვთ გააქტიურებული ანგარიში, გთხოვთ გაააქტიუროთ პროფილიდან';

/**
 * დახურული განყოფილება გადაუხდელი მშობლისთვის.
 *
 * განყოფილება ჩანს — სათაური რჩება, რომ მშობელმა იცოდეს, რას იღებს
 * გააქტიურებით — შიგთავსის ნაცვლად კი ეს ბარათი დგას.
 */
export function LockedNotice({ title }: { title: string }) {
  return (
    <main className={styles.page}>
      <Link href="/account" className={styles.back}>
        ← უკან
      </Link>

      <div className={styles.card}>
        <SunLogo size={44} />
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.message}>{LOCKED_MESSAGE}</p>
        <Link href="/profile" className="btn btn-primary">
          პროფილში გადასვლა
        </Link>
      </div>
    </main>
  );
}
