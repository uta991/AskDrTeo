import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiFetch, getSessionUser } from '@/lib/session';
import { FeatureIcon } from '../components/FeatureIcon';
import type { GuideSummary } from './GuideView';
import styles from './guide.module.css';

export const metadata = { title: 'გზამკვლევები — AskDrTeo' };

/** ძველ guide-ებს საკუთარი მისამართი აქვთ (/newborn…), ახლებს — /guides/<slug>. */
const OWN_ROUTES = ['emergency', 'medications', 'newborn', 'nutrition', 'sleep', 'travel'];

/**
 * ყველა გამოქვეყნებული გზამკვლევი.
 *
 * ადმინის დამატებული guide აქ თავისით ჩნდება — კოდის შეცვლა აღარ
 * სჭირდება. ფასიანს ფასი უწერია, ნაყიდს — „ნაყიდია".
 */
export default async function GuidesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const guides = (await apiFetch<GuideSummary[]>('/guides')) ?? [];

  return (
    <main className={styles.page}>
      <Link href="/account" className={styles.back}>
        ← უკან
      </Link>

      <header className={styles.head}>
        <h1 className={styles.title}>გზამკვლევები</h1>
        <p className={styles.intro}>რჩევები ბავშვის ასაკისა და სიტუაციის მიხედვით.</p>
      </header>

      <div className={styles.cards}>
        {guides.map((guide) => (
          <Link
            key={guide.slug}
            href={OWN_ROUTES.includes(guide.slug) ? `/${guide.slug}` : `/guides/${guide.slug}`}
            className={styles.card}
          >
            <span className={styles.badge} style={{ background: `${guide.accentColor}1a` }}>
              <FeatureIcon name={guide.icon} size={26} color={guide.accentColor} />
            </span>
            <h2 className={styles.cardTitle} style={{ color: guide.accentColor }}>
              {guide.title}
            </h2>
            <p className={styles.cardBody}>{guide.intro}</p>
            {guide.priceMinor !== null && (
              <span className={styles.cardMeta}>{guide.owned ? 'ნაყიდია' : guide.price}</span>
            )}
          </Link>
        ))}
      </div>

      {!guides.length && <p className={styles.intro}>გზამკვლევები ჯერ არ არის.</p>}
    </main>
  );
}
