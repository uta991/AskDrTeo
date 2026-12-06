import { redirect } from 'next/navigation';
import { apiFetch, getSessionUser } from '@/lib/session';
import { withDefaultTexts, type CalculatorTexts, type Medication } from '@/lib/medications';
import { AdminNav } from '../AdminNav';
import { AddMedication } from './AddMedication';
import { CalculatorTextsForm } from './CalculatorTextsForm';
import { MedicationTable } from './MedicationTable';
import styles from '../admin.module.css';

export const metadata = { title: 'წამლების ცნობარი — AskDrTeo' };

export default async function AdminMedicationsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  // დოზირება სამედიცინო შინაარსია — ოპერატორსა და მშობელს არ ეკუთვნის
  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') redirect('/admin');

  const [medications, stored] = await Promise.all([
    apiFetch<Medication[]>('/admin/medications'),
    apiFetch<CalculatorTexts>('/admin/medications/texts'),
  ]);
  const texts = withDefaultTexts(stored);

  return (
    <main className={styles.page}>
      <AdminNav user={user} active="medications" />

      <div className="container">
        <h2 className={styles.sectionTitle}>
          წამლების ცნობარი <span className={styles.count}>({medications?.length ?? 0})</span>
        </h2>
        <p className={styles.hint}>
          კალკულატორი ზუსტად ამ მონაცემებით ითვლის. წამალზე დაჭერით ნახავთ, რას
          აჩვენებს კალკულატორი ყველა წონაზე, და შეცვლით ნებისმიერ მონაცემს.
        </p>

        <AddMedication />

        <MedicationTable medications={medications ?? []} texts={texts} />

        <details className={styles.textsBox}>
          <summary className={styles.textsSummary}>კალკულატორის ტექსტები</summary>
          <p className={styles.hint}>
            ყველაფერი, რაც მშობელს კალკულატორში უწერია. ცარიელი ველი ნაგულისხმევ ტექსტს აბრუნებს.
          </p>
          <CalculatorTextsForm texts={texts} />
        </details>
      </div>
    </main>
  );
}
