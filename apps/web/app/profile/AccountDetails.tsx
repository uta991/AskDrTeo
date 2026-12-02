'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useActionState, useState, useTransition, type FormEvent } from 'react';
import { PasswordInput } from '../components/PasswordInput';
import {
  confirmPhoneCode,
  requestPhoneCode,
  updateEmail,
  updateName,
  type ProfileState,
} from './actions';
import styles from './profile.module.css';

/** action={} შეცდომის შემდეგ ველებს ასუფთავებს — შეყვანილი რომ დარჩეს, onSubmit. */
const submitWith = (action: (data: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  startTransition(() => action(data));
};

function Submit({ label, pending }: { label: string; pending: boolean }) {
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'ინახება…' : label}
    </button>
  );
}

interface Me {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  hasPassword: boolean;
}

/** პირადი მონაცემები: სახელი, ელ. ფოსტა, ტელეფონი. */
export function AccountDetails({ me }: { me: Me }) {
  return (
    <>
      <h2 className={styles.sectionTitle}>სახელი და გვარი</h2>
      <NameForm me={me} />

      <h2 className={styles.sectionTitle}>ელ. ფოსტა</h2>
      <EmailForm me={me} />

      <h2 className={styles.sectionTitle}>ტელეფონის ნომერი</h2>
      <PhoneForm current={me.phone} />
    </>
  );
}

function NameForm({ me }: { me: Me }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateName, {});
  return (
    <form onSubmit={submitWith(action)} className={styles.form}>
      <input name="firstName" defaultValue={me.firstName} placeholder="სახელი" className={styles.input} required maxLength={50} />
      <input name="lastName" defaultValue={me.lastName} placeholder="გვარი" className={styles.input} required maxLength={50} />
      {!!state.error && <p className={styles.error}>{state.error}</p>}
      {!!state.notice && <p className={styles.notice}>{state.notice}</p>}
      <Submit pending={pending} label="შენახვა" />
    </form>
  );
}

function EmailForm({ me }: { me: Me }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(updateEmail, {});
  return (
    <form onSubmit={submitWith(action)} className={styles.form}>
      <input
        name="email"
        type="email"
        defaultValue={me.email ?? ''}
        placeholder="ელ. ფოსტა"
        autoComplete="email"
        className={styles.input}
        required
      />
      {me.hasPassword && (
        <PasswordInput
          name="currentPassword"
          placeholder="დასადასტურებლად — თქვენი პაროლი"
          autoComplete="current-password"
          className={styles.input}
          required
        />
      )}
      {!!state.error && <p className={styles.error}>{state.error}</p>}
      {!!state.notice && <p className={styles.notice}>{state.notice}</p>}
      <Submit pending={pending} label="ფოსტის შეცვლა" />
    </form>
  );
}

/**
 * ნომრის შეცვლა ორ ნაბიჯად: ჯერ კოდი მიდის ახალ ნომერზე, მერე
 * მისი შეყვანით იცვლება — ასე სხვის ან არასწორ ნომერს ვერ მიაბამს.
 */
function PhoneForm({ current }: { current: string | null }) {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      setNotice(null);
      const result = await requestPhoneCode(phone);
      if (result.error) setError(result.error);
      else setSentTo(result.phone ?? phone);
    });

  const confirm = () =>
    start(async () => {
      setError(null);
      const result = await confirmPhoneCode(sentTo!, code);
      if (result.error) {
        setError(result.error);
        return;
      }
      setNotice('ნომერი შეიცვალა');
      setSentTo(null);
      setPhone('');
      setCode('');
      router.refresh();
    });

  return (
    <div className={styles.form}>
      <p className={styles.hint}>ახლა: {current ?? 'ნომერი არ არის მითითებული'}</p>

      {!sentTo ? (
        <>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            placeholder="ახალი ნომერი, მაგ. 599 12 34 56"
            autoComplete="tel"
            className={styles.input}
          />
          <button type="button" className="btn btn-primary" disabled={pending || !phone.trim()} onClick={send}>
            {pending ? 'იგზავნება…' : 'კოდის გაგზავნა'}
          </button>
        </>
      ) : (
        <>
          <p className={styles.hint}>კოდი გაიგზავნა ნომერზე {sentTo}</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="SMS კოდი"
            maxLength={8}
            className={styles.input}
          />
          <button type="button" className="btn btn-primary" disabled={pending || code.length < 4} onClick={confirm}>
            {pending ? 'მოწმდება…' : 'დადასტურება'}
          </button>
          <button type="button" className="btn btn-outline" disabled={pending} onClick={() => setSentTo(null)}>
            სხვა ნომერი
          </button>
        </>
      )}

      {!!error && <p className={styles.error}>{error}</p>}
      {!!notice && <p className={styles.notice}>{notice}</p>}
    </div>
  );
}
