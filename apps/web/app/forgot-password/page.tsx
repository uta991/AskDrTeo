import Link from 'next/link';
import { SunLogo } from '../components/Brand';
import { ForgotForm } from './ForgotForm';
import styles from '../login/login.module.css';

export const metadata = { title: 'პაროლის აღდგენა — AskDrTeo' };

export default function ForgotPasswordPage() {
  return (
    <main className={styles.page}>
      <Link href="/login" className={styles.back}>
        ← შესვლაზე დაბრუნება
      </Link>

      <div className={styles.card}>
        <div className={styles.header}>
          <SunLogo size={72} />
          <h1 className={styles.title}>პაროლის აღდგენა</h1>
          <p className={styles.subtitle}>
            შეიყვანეთ ელ. ფოსტა ან ტელეფონი — ანგარიშის ნომერზე გამოგიგზავნით კოდს
          </p>
        </div>

        <ForgotForm />
      </div>
    </main>
  );
}
