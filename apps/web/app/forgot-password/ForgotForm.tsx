'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';
import { requestPasswordReset, resetPassword, type ResetState } from '../actions/auth';
import { PasswordInput } from '../components/PasswordInput';
import styles from '../login/login.module.css';

function Submit({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? busy : label}
    </button>
  );
}

/**
 * ორი ნაბიჯი ერთ გვერდზე: ჯერ ფოსტა/ნომერი, მერე კოდი და ახალი პაროლი.
 * მეორე ნაბიჯზე იგივე ფოსტა/ნომერი ფარულად მიდის — სერვერი მისით
 * პოულობს ანგარიშს და ამოწმებს კოდს.
 */
export function ForgotForm() {
  const [identifier, setIdentifier] = useState('');
  const [step, setStep] = useState<'ask' | 'code'>('ask');
  const [destination, setDestination] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const [cooldown, setCooldown] = useState(0);

  const [state, formAction] = useActionState<ResetState, FormData>(resetPassword, {});

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const send = () =>
    startSending(async () => {
      setAskError(null);
      const result = await requestPasswordReset(identifier);
      if (!result.ok) {
        setAskError(result.message);
        return;
      }
      setDestination(result.destination ?? null);
      setNotice(result.message);
      setStep('code');
      setCooldown(60);
    });

  if (state.done) {
    return (
      <div className={styles.form}>
        <p className={styles.fieldNotice}>
          პაროლი შეიცვალა. შედით ახალი პაროლით — სხვა მოწყობილობებზე სესიები დაიხურა.
        </p>
        <Link href="/login" className="btn btn-primary">
          შესვლა
        </Link>
      </div>
    );
  }

  if (step === 'ask') {
    return (
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label className={styles.field}>
          <span className={styles.label}>ელ. ფოსტა ან ტელეფონი</span>
          <input
            name="identifier"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
            className={styles.input}
          />
        </label>

        {!!askError && <p className={styles.error}>{askError}</p>}

        <button type="submit" className="btn btn-primary" disabled={sending}>
          {sending ? 'იგზავნება…' : 'კოდის გამოგზავნა'}
        </button>
      </form>
    );
  }

  return (
    <form action={formAction} className={styles.form}>
      <input type="hidden" name="identifier" value={identifier} />

      <p className={styles.note}>
        {notice ?? 'თუ ანგარიში არსებობს, აღდგენის კოდი გამოგზავნილია'}
        {destination ? ` — ნომერზე ${destination}` : ''}.
      </p>

      <label className={styles.field}>
        <span className={styles.label}>კოდი</span>
        <input
          name="code"
          inputMode="numeric"
          maxLength={8}
          autoComplete="one-time-code"
          autoFocus
          required
          className={`${styles.input} ${styles.codeInput}`}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>ახალი პაროლი</span>
        <PasswordInput
          name="newPassword"
          autoComplete="new-password"
          placeholder="მინიმუმ 8 სიმბოლო, ასო და ციფრი"
          required
          className={styles.input}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>ახალი პაროლის გამეორება</span>
        <PasswordInput
          name="confirmPassword"
          autoComplete="new-password"
          required
          className={styles.input}
        />
      </label>

      {!!state.error && <p className={styles.error}>{state.error}</p>}

      <Submit label="პაროლის შეცვლა" busy="ინახება…" />

      <button
        type="button"
        className={styles.resend}
        disabled={sending || cooldown > 0}
        onClick={send}
      >
        {cooldown > 0 ? `ხელახლა გაგზავნა ${cooldown}წმ` : 'კოდის ხელახლა გაგზავნა'}
      </button>

      <button type="button" className={styles.resend} onClick={() => setStep('ask')}>
        სხვა ფოსტა ან ნომერი
      </button>
    </form>
  );
}
