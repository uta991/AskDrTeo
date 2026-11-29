import { redirect } from 'next/navigation';
import { apiFetch, getSessionUser } from '@/lib/session';
import { AdminNav } from '../AdminNav';
import { AddGuide } from './AddGuide';
import { GuideList } from './GuideList';
import type { AdminGuideListItem } from './types';
import styles from '../admin.module.css';

export const metadata = { title: 'გზამკვლევები — AskDrTeo' };

export default async function AdminGuidesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  // სამედიცინო შინაარსია — ოპერატორი მას არ არედაქტირებს
  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') redirect('/admin');

  const guides = await apiFetch<AdminGuideListItem[]>('/admin/guides');

  return (
    <main className={styles.page}>
      <AdminNav user={user} active="guides" />

      <div className="container">
        <h2 className={styles.sectionTitle}>
          გზამკვლევები <span className={styles.count}>({guides?.length ?? 0})</span>
        </h2>
        <p className={styles.hint}>
          რიგი ისრებით იცვლება — მშობელი ამავე რიგით ხედავს. ახალი გზამკვლევი
          დამალულია, სანამ რედაქტირების გვერდზე „გამოქვეყნებას" არ მონიშნავთ.
        </p>

        {guides === null && (
          <p className={styles.actionError}>სია ვერ ჩაიტვირთა — სცადეთ გვერდის განახლება</p>
        )}

        <AddGuide />

        <GuideList guides={guides ?? []} />
      </div>
    </main>
  );
}
