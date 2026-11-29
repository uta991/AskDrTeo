import Link from 'next/link';
import { LockedNotice } from '@/app/components/LockedNotice';
import { apiFetch, getSessionUser } from '@/lib/session';
import { getEntitlements, can } from '@/lib/entitlements';
import { FeatureIcon, type FeatureIconName } from '../components/FeatureIcon';
import { Checklist } from './Checklist';
import { GuideBody } from './GuideBody';
import styles from './guide.module.css';

export interface Guide {
  slug: string;
  title: string;
  intro: string;
  icon: FeatureIconName;
  accentColor: string;
  collapsible?: boolean;
  cards: { key: string; title: string; meta?: string; body: string }[];
  checklist?: {
    key: string;
    title: string;
    items: { key: string; label: string; hint?: string; done: boolean }[];
  }[];
  vaccines?: { key: string; name: string; note: string }[];
  childName: string | null;
  videos: { slug: string; name: string; count: number } | null;
  disclaimer: string;
}

/**
 * გზამკვლევის გვერდი — ოთხივე თემას ერთი კომპონენტი ემსახურება.
 *
 * განსხვავება მხოლოდ შიგთავსშია, რომელიც სერვერიდან მოდის; ცალკე
 * გვერდები ოთხჯერ იმეორებდნენ ერთსა და იმავე განლაგებას.
 */
/** სათაური დახურული ბარათისთვის — შიგთავსი გააქტიურებამდე არ იტვირთება. */
const GUIDE_TITLES: Record<string, string> = {
  emergency: 'SOS',
  medications: 'მედიკამენტი',
  newborn: 'ახალშობილი',
  nutrition: 'კვება',
  sleep: 'ძილი',
  travel: 'პატარა მოგზაური',
};

/** სიის ჩანაწერი — ფასი და „ნაყიდია" თუ არა. */
export interface GuideSummary {
  slug: string;
  title: string;
  intro: string;
  icon: FeatureIconName;
  accentColor: string;
  priceMinor: number | null;
  price: string | null;
  owned: boolean;
}

export async function GuideView({
  slug,
  accent: accentProp,
  icon: iconProp,
}: {
  slug: string;
  /** ძველი გვერდები ფერს თავად გადასცემენ; ახალი guide-ები ბაზიდან იღებენ */
  accent?: string;
  icon?: FeatureIconName;
}) {
  const [entitlements, user, catalog] = await Promise.all([
    getEntitlements(),
    getSessionUser(),
    apiFetch<GuideSummary[]>('/guides'),
  ]);

  const summary = catalog?.find((g) => g.slug === slug);
  const title = summary?.title ?? GUIDE_TITLES[slug] ?? 'გზამკვლევი';
  const isStaff = !!user && user.role !== 'PARENT';

  // ფასიანი guide პაკეტით არ იხსნება — ცალკე იყიდება
  if (!isStaff && summary && summary.priceMinor !== null && !summary.owned) {
    return (
      <LockedNotice
        title={title}
        message={`ეს გზამკვლევი ცალკე იყიდება — ${summary.price}. ყიდვა მალე ჩაირთვება.`}
        action={{ href: '/guides', label: 'ყველა გზამკვლევი' }}
      />
    );
  }

  if (!isStaff && (!summary || summary.priceMinor === null) && !can(entitlements, 'parent_guides')) {
    return <LockedNotice title={title} />;
  }

  const guide = await apiFetch<Guide>(`/guides/${slug}`);

  if (!guide) {
    return (
      <main className={styles.page}>
        <Link href="/account" className={styles.back}>
          ← უკან
        </Link>
        <p className={styles.intro}>გზამკვლევი ვერ ჩაიტვირთა — სცადეთ ცოტა ხანში.</p>
      </main>
    );
  }

  const accent = accentProp ?? guide.accentColor;
  const icon = iconProp ?? guide.icon;

  return (
    <main className={styles.page}>
      <Link href="/account" className={styles.back}>
        ← უკან
      </Link>

      <header className={styles.head}>
        <span className={styles.badge} style={{ background: `${accent}1a` }}>
          <FeatureIcon name={icon} size={30} color={accent} />
        </span>
        <h1 className={styles.title}>{guide.title}</h1>
        <p className={styles.intro}>{guide.intro}</p>
      </header>

      {!!guide.checklist && (
        <Checklist
          slug={guide.slug}
          groups={guide.checklist}
          accent={accent}
          childName={guide.childName}
        />
      )}

      {guide.collapsible ? (
        // სიმპტომების ცნობარი — ჯერ სათაურები, დაჭერისას ტექსტი
        <div className={styles.accordion}>
          {guide.cards.map((card) => (
            <details key={card.key} className={styles.fold}>
              <summary style={{ color: accent }}>{card.title}</summary>
              <div className={styles.foldBody}>
                {!!card.meta && <span className={styles.cardMeta}>{card.meta}</span>}
                <GuideBody text={card.body} />
              </div>
            </details>
          ))}
        </div>
      ) : (
        <div className={styles.cards}>
          {guide.cards.map((card) => (
            <article key={card.key} className={styles.card}>
              <h2 className={styles.cardTitle} style={{ color: accent }}>
                {card.title}
              </h2>
              {!!card.meta && <span className={styles.cardMeta}>{card.meta}</span>}
              <GuideBody text={card.body} />
            </article>
          ))}
        </div>
      )}

      {!!guide.vaccines?.length && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>სამოგზაურო აცრები</h2>
          <p className={styles.sectionNote}>
            მიმართულებაზეა დამოკიდებული და ეროვნულ კალენდარში არ შედის.
            დაგეგმეთ გამგზავრებამდე მინიმუმ ერთი თვით ადრე — ზოგი აცრა
            რამდენიმე დოზას ითხოვს.
          </p>

          <ul className={styles.vaccines}>
            {guide.vaccines.map((vaccine) => (
              <li key={vaccine.key} className={styles.vaccine}>
                <strong>{vaccine.name}</strong>
                <span>{vaccine.note}</span>
              </li>
            ))}
          </ul>

          <Link href="/vaccinations" className={styles.link} style={{ color: accent }}>
            ბავშვის აცრების კალენდარი →
          </Link>
        </section>
      )}

      {!!guide.videos && (
        <Link
          href={`/videos?category=${guide.videos.slug}`}
          className={styles.videoLink}
          style={{ borderColor: accent }}
        >
          <FeatureIcon name="play" size={22} color={accent} />
          <span>
            <strong>ვიდეოები ამ თემაზე</strong>
            <span className={styles.videoMeta}>{guide.videos.count} ვიდეო</span>
          </span>
          <span className={styles.arrow}>›</span>
        </Link>
      )}

      <p className={styles.disclaimer}>{guide.disclaimer}</p>
    </main>
  );
}
