import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { apiFetch, getSessionUser } from '@/lib/session';
import { AdminNav } from '../../AdminNav';
import { CardList } from '../CardList';
import { ChecklistEditor, VaccinesEditor } from '../ExtrasEditors';
import { GuideForm } from '../GuideForm';
import type { AdminGuideDetail } from '../types';
import styles from '../../admin.module.css';
import g from '../guides.module.css';

export const metadata = { title: 'გზამკვლევის რედაქტირება — AskDrTeo' };

export default async function AdminGuideEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') redirect('/admin');

  const { id } = await params;
  const guide = await apiFetch<AdminGuideDetail>(`/admin/guides/${encodeURIComponent(id)}`);
  if (!guide) notFound();

  return (
    <main className={styles.page}>
      <AdminNav user={user} active="guides" />

      <div className="container">
        <Link href="/admin/guides" className={g.back}>
          ← ყველა გზამკვლევი
        </Link>

        <h2 className={styles.sectionTitle}>{guide.title}</h2>

        <GuideForm guide={guide} />

        <h2 className={styles.sectionTitle}>
          ბარათები <span className={styles.count}>({guide.cards.length})</span>
        </h2>
        <CardList guideId={guide.id} cards={guide.cards} />

        <h2 className={styles.sectionTitle}>დამატებითი</h2>
        <ChecklistEditor guideId={guide.id} initial={guide.checklist} />
        <VaccinesEditor guideId={guide.id} initial={guide.vaccines} />
      </div>
    </main>
  );
}
