import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiFetch, getSessionUser } from '@/lib/session';
import { AdminNav } from '../AdminNav';
import { AutoRefresh } from './AutoRefresh';
import { Composer } from './Composer';
import type { Campaign, ContactsPage } from './types';
import adminStyles from '../admin.module.css';
import styles from './contacts.module.css';

export const metadata = { title: 'კონტაქტები — AskDrTeo' };

type Params = {
  plan?: string;
  consent?: string;
  minAgeMonths?: string;
  maxAgeMonths?: string;
  search?: string;
  page?: string;
};

const STATUS_LABEL: Record<Campaign['status'], string> = {
  SENDING: 'იგზავნება…',
  DONE: 'გაიგზავნა',
  FAILED: 'ვერ გაიგზავნა',
};

/**
 * საკონტაქტო ბაზა — რეგისტრირებული მშობლები.
 *
 * სიაში ყველა ჩანს, SMS კი მხოლოდ თანხმობის მქონეს მიდის.
 */
export default async function ContactsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') redirect('/admin');

  const params = await searchParams;
  const query = new URLSearchParams(
    Object.entries(params).filter(([, v]) => typeof v === 'string' && v !== '') as [string, string][],
  );

  const [data, campaigns] = await Promise.all([
    apiFetch<ContactsPage>(`/admin/contacts?${query}`),
    apiFetch<Campaign[]>('/admin/sms-campaigns'),
  ]);

  const pageHref = (page: number) => {
    const next = new URLSearchParams(query);
    next.set('page', String(page));
    return `/admin/contacts?${next}`;
  };
  const exportQuery = new URLSearchParams(query);
  exportQuery.delete('page');

  return (
    <main className={adminStyles.page}>
      <AdminNav user={user} active="contacts" />

      <div className="container">
        <h2 className={adminStyles.sectionTitle}>
          კონტაქტები <span className={adminStyles.count}>({data?.total ?? 0})</span>
        </h2>
        <p className={adminStyles.hint}>
          რეგისტრირებული მშობლები. SMS მხოლოდ მათ მიდის, ვინც სიახლეებსა და მილოცვებზე
          თანხმობა მისცა — ახლა ასეთია <strong>{data?.consented ?? 0}</strong>.
        </p>

        <Composer bulkConfigured={data?.bulkConfigured ?? false} bulkChannel={data?.bulkChannel ?? null} />

        {/* ფილტრი — ჩვეულებრივი ფორმა, ბმული გაზიარებადია */}
        <form className={styles.filters} method="get">
          <label className={styles.filter}>
            <span>ძებნა</span>
            <input name="search" defaultValue={params.search ?? ''} placeholder="სახელი ან ნომერი" />
          </label>
          <label className={styles.filter}>
            <span>პაკეტი</span>
            <select name="plan" defaultValue={params.plan ?? 'all'}>
              <option value="all">ყველა</option>
              <option value="paid">ფასიანი</option>
              <option value="free">უფასო</option>
            </select>
          </label>
          <label className={styles.filter}>
            <span>თანხმობა</span>
            <select name="consent" defaultValue={params.consent ?? 'all'}>
              <option value="all">ყველა</option>
              <option value="yes">აქვს</option>
              <option value="no">არ აქვს</option>
            </select>
          </label>
          <label className={styles.filter}>
            <span>ასაკი (თვე) — დან</span>
            <input name="minAgeMonths" type="number" min={0} max={240} defaultValue={params.minAgeMonths ?? ''} />
          </label>
          <label className={styles.filter}>
            <span>მდე</span>
            <input name="maxAgeMonths" type="number" min={0} max={240} defaultValue={params.maxAgeMonths ?? ''} />
          </label>
          <button type="submit" className="btn btn-primary">ფილტრი</button>
          <a href={`/admin/contacts/export?${exportQuery}`} className={styles.export}>
            ⬇ Excel (CSV)
          </a>
        </form>

        {!data?.items.length ? (
          <p className={adminStyles.empty}>ამ ფილტრით მშობელი ვერ მოიძებნა.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>მშობელი</th>
                  <th>ტელეფონი</th>
                  <th>ბავშვები</th>
                  <th>პაკეტი</th>
                  <th>თანხმობა</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      {c.firstName} {c.lastName}
                      {!!c.email && <div className={styles.small}>{c.email}</div>}
                    </td>
                    <td className={styles.nowrap}>{c.phone}</td>
                    <td>
                      {c.children.length
                        ? c.children.map((ch) => `${ch.firstName} (${formatAge(ch.ageMonths)})`).join(', ')
                        : '—'}
                    </td>
                    <td>{c.paid ? 'ფასიანი' : 'უფასო'}</td>
                    <td>{c.consent ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!!data && data.pages > 1 && (
          <nav className={styles.pager}>
            {data.page > 1 && <Link href={pageHref(data.page - 1)}>← წინა</Link>}
            <span>
              {data.page} / {data.pages}
            </span>
            {data.page < data.pages && <Link href={pageHref(data.page + 1)}>შემდეგი →</Link>}
          </nav>
        )}

        <h3 className={styles.blockTitle}>გაგზავნების ისტორია</h3>
        <AutoRefresh active={!!campaigns?.some((c) => c.status === 'SENDING')} />
        {!campaigns?.length ? (
          <p className={adminStyles.empty}>ჯერ არაფერი გაგზავნილა.</p>
        ) : (
          <ul className={styles.history}>
            {campaigns.map((c) => (
              <li key={c.id} className={styles.historyItem}>
                <div className={styles.historyHead}>
                  <strong>{STATUS_LABEL[c.status]}</strong>
                  <span className={styles.small}>
                    {new Date(c.createdAt).toLocaleString('ka-GE', { timeZone: 'Asia/Tbilisi' })}
                    {c.createdBy ? ` · ${c.createdBy.firstName} ${c.createdBy.lastName}` : ''}
                  </span>
                </div>
                <p className={styles.previewText}>{c.body}</p>
                <p className={styles.small}>
                  გაიგზავნა {c.sent} / {c.total}
                  {c.failed ? ` · ვერ გაიგზავნა ${c.failed}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

function formatAge(months: number): string {
  if (months < 12) return `${months} თვ.`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest ? `${years} წ. ${rest} თვ.` : `${years} წ.`;
}
