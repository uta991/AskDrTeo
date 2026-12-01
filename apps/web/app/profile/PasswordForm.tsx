'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { changePassword, type ProfileState } from './actions';
import styles from './profile.module.css';
import { PasswordInput } from '../components/PasswordInput';

function Submit() {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'ინახება…' : 'პაროლის შეცვლა'}
    </button>
  );
}

export function PasswordForm({ hasPassword = true }: { hasPassword?: boolean }) {
  const [state, formAction] = useActionState<ProfileState, FormData>(changePassword, {});

  return (
    <form action={formAction} className={styles.form}>
      <input type="hidden" name="hasPassword" value={String(hasPassword)} />
      {hasPassword ? (
        <PasswordInput
          name="currentPassword"
          placeholder="მიმდინარე პაროლი"
          autoComplete="current-password"
          className={styles.input}
          required
        />
      ) : (
        <p className={styles.hint}>
          Google-ით ან Apple-ით შემოხვედით — პაროლი ჯერ არ გაქვთ. დააყენეთ და შეძლებთ
          ფოსტით ან ნომრით შესვლასაც.
        </p>
      )}
      <PasswordInput
        name="newPassword"
        placeholder="ახალი პაროლი"
        autoComplete="new-password"
        className={styles.input}
        required
      />
      <PasswordInput
        name="confirmPassword"
        placeholder="ახალი პაროლის გამეორება"
        autoComplete="new-password"
        className={styles.input}
        required
      />

      {!!state.error && <p className={styles.error}>{state.error}</p>}
      {!!state.notice && <p className={styles.notice}>{state.notice}</p>}

      <Submit />
    </form>
  );
}
