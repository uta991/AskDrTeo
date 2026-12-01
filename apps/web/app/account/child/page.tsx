import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiFetch, getSessionUser } from '@/lib/session';
import { SunLogo } from '../../components/Brand';
import { ChildForm, type EditableChild } from './ChildForm';
import styles from './child.module.css';

export const metadata = { title: 'ბავშვის პროფილი — AskDrTeo' };

export default async function ChildFormPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'PARENT') redirect('/admin');

  // ?id= — არსებული ბავშვის რედაქტირება; მის გარეშე — ახლის დამატება
  const { id } = await searchParams;
  const child = id
    ? ((await apiFetch<EditableChild[]>('/children')) ?? []).find((item) => item.id === id) ?? null
    : null;
  if (id && !child) redirect('/account');

  return (
    <main className={styles.page}>
      <Link href="/account" className={styles.back}>
        ← ჩემი კაბინეტი
      </Link>

      <div className={styles.card}>
        <div className={styles.header}>
          <SunLogo size={56} />
          <h1 className={styles.title}>{child ? 'მონაცემების შეცვლა' : 'ბავშვის პროფილი'}</h1>
          <p className={styles.subtitle}>
            ასაკის მიხედვით რჩევებს ამ მონაცემებზე დაყრდნობით შეგირჩევთ
          </p>
        </div>

        <ChildForm child={child ?? undefined} />
      </div>
    </main>
  );
}
