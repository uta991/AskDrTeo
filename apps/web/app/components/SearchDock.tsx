'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { searchSite, type SearchHit } from '../actions/search';
import { FeatureIcon } from './FeatureIcon';
import styles from './search-dock.module.css';

/**
 * საიტის განყოფილებები — ბაზაში არ ინახება, ამიტომ ძებნა აქვე ხდება.
 * `words` — სიტყვები, რომლითაც მშობელი შეიძლება ეძებდეს.
 */
const SECTIONS: { title: string; href: string; words: string }[] = [
  { title: 'SOS — სასწრაფო დახმარება', href: '/emergency', words: 'sos სასწრაფო გადაუდებელი დახრჩობა კრუნჩხვა 112' },
  { title: 'მედიკამენტი', href: '/medications', words: 'წამალი სიცხე ტემპერატურა სიმპტომი' },
  { title: 'დოზის კალკულატორი', href: '/calculator', words: 'დოზა კალკულატორი წამალი წონა პარაცეტამოლი იბუპროფენი' },
  { title: 'აცრები', href: '/vaccinations', words: 'აცრა ვაქცინა კალენდარი' },
  { title: 'ზრდა', href: '/growth', words: 'ზრდა წონა სიმაღლე პერცენტილი' },
  { title: 'განვითარება', href: '/development', words: 'განვითარება უნარი კითხვარი' },
  { title: 'ვიდეოები', href: '/videos', words: 'ვიდეო ვიდეოგაკვეთილი' },
  { title: 'ონლაინ ვიზიტი ექიმთან', href: '/video-visit', words: 'ვიზიტი ექიმი პედიატრი კონსულტაცია ჯავშანი' },
  { title: 'ახალშობილი', href: '/newborn', words: 'ახალშობილი ჩვილი' },
  { title: 'კვება', href: '/nutrition', words: 'კვება საჭმელი ძუძუ რძე' },
  { title: 'ძილი', href: '/sleep', words: 'ძილი დაძინება' },
  { title: 'პატარა მოგზაური', href: '/travel', words: 'მოგზაურობა მგზავრობა თვითმფრინავი მანქანა' },
  { title: 'პროფილი', href: '/profile', words: 'პროფილი პაროლი ანგარიში ბავშვი' },
  { title: 'პაკეტები და ფასები', href: '/plans', words: 'პაკეტი ფასი გამოწერა გადახდა გააქტიურება' },
];

const KIND_LABEL: Record<SearchHit['kind'], string> = {
  guide: 'გზამკვლევი',
  card: 'სტატია',
  medication: 'მედიკამენტი',
  video: 'ვიდეო',
};

const DEBOUNCE_MS = 300;

/**
 * ძებნის მოლივლივე ღილაკი — გვერდის მარჯვენა ქვედა კუთხეში.
 *
 * დაჭერით იხსნება ველი; შედეგები იქვე, ველის ქვეშ ჩნდება — სხვა
 * გვერდზე გადასვლა არ სჭირდება.
 */
export function SearchDock({ showAssistant }: { showAssistant: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // ძველი პასუხი ახალს არ უნდა გადაეწეროს
  const requestId = useRef(0);

  // გვერდის შეცვლისას (შედეგზე დაჭერა) პანელი იხურება
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      const result = await searchSite(q).catch(() => []);
      if (id !== requestId.current) return;
      setHits(result);
      setLoading(false);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  const q = query.trim().toLowerCase();
  const sections =
    q.length >= 2
      ? SECTIONS.filter((s) => `${s.title} ${s.words}`.toLowerCase().includes(q)).slice(0, 4)
      : [];
  const nothing = q.length >= 2 && !loading && !sections.length && !hits.length;

  return (
    <div className={styles.dock} ref={panelRef}>
      {open && (
        <div className={styles.panel} role="dialog" aria-label="ძებნა საიტზე">
          <div className={styles.field}>
            <SearchIcon size={18} />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="მოძებნე საიტზე…"
              className={styles.input}
              aria-label="მოძებნე საიტზე"
            />
            <button
              type="button"
              className={styles.close}
              onClick={() => setOpen(false)}
              aria-label="დახურვა"
            >
              ×
            </button>
          </div>

          <div className={styles.results}>
            {q.length < 2 && (
              <p className={styles.hint}>ჩაწერეთ მინიმუმ 2 ასო — მაგალითად „სიცხე" ან „ძილი".</p>
            )}

            {sections.map((s) => (
              <Link key={s.href} href={s.href} className={styles.hit}>
                <span className={styles.kind}>განყოფილება</span>
                <span className={styles.title}>{s.title}</span>
              </Link>
            ))}

            {hits.map((hit, index) => (
              <Link key={`${hit.href}-${hit.title}-${index}`} href={hit.href} className={styles.hit}>
                <span className={styles.kind}>
                  {KIND_LABEL[hit.kind]}
                  {hit.section ? ` · ${hit.section}` : ''}
                </span>
                <span className={styles.title}>{hit.title}</span>
                {!!hit.snippet && <span className={styles.snippet}>{hit.snippet}</span>}
              </Link>
            ))}

            {loading && <p className={styles.hint}>ვეძებ…</p>}
            {nothing && <p className={styles.hint}>„{query.trim()}" ვერ მოიძებნა.</p>}
          </div>
        </div>
      )}

      {/* AI ასისტენტი დაპაუზებულია — სერვერის გადამრთველი წყვეტს */}
      {showAssistant && !open && (
        <Link href="/assistant" className={styles.assistant} aria-label="AI ასისტენტი">
          <FeatureIcon name="robot" size={24} color="#ffffff" />
        </Link>
      )}

      <button
        type="button"
        className={styles.button}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'ძებნის დახურვა' : 'ძებნა საიტზე'}
        aria-expanded={open}
      >
        <SearchIcon size={26} />
      </button>
    </div>
  );
}

/** ლუპა — კონტურული, საიტის ფერში (currentColor). */
function SearchIcon({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="16.5" y1="16.5" x2="21" y2="21" />
    </svg>
  );
}
