import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/session';
import { AdminNav } from '../../AdminNav';
import adminStyles from '../../admin.module.css';
import { getCalendar } from './actions';
import { ScheduleCalendar } from './ScheduleCalendar';
import styles from './schedule.module.css';

export const metadata = { title: 'ვიზიტების განრიგი — AskDrTeo' };

export default async function VisitSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'PARENT') redirect('/video-visit');

  const { month } = await searchParams;
  const calendar = await getCalendar(month);
  // განრიგს ცვლის მხოლოდ ადმინი; დანარჩენი პერსონალი უყურებს
  const canEdit = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';

  return (
    <main className={adminStyles.page}>
      <AdminNav user={user} active="videoVisits" />

      <div className="container">
        <p className={styles.back}>
          <Link href="/admin/video-visits">‹ დღის რიგი</Link>
        </p>
        <h2 className={adminStyles.sectionTitle}>ვიზიტების განრიგი</h2>
        <p className={adminStyles.hint}>
          დააჭირეთ დღეს — მიუთითეთ, შეიძლება თუ არა ჯავშანი და მაქსიმუმ რამდენი.
          მშობელი კალენდარში ხედავს მხოლოდ ღია დღეებს და თავისუფალ ადგილებს.
        </p>

        {!calendar ? (
          <p className={adminStyles.empty}>განრიგი ვერ ჩაიტვირთა.</p>
        ) : (
          <ScheduleCalendar calendar={calendar} canEdit={canEdit} />
        )}
      </div>
    </main>
  );
}
