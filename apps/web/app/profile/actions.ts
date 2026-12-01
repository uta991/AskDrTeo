'use server';

import { revalidatePath } from 'next/cache';
import { apiMutate } from '@/lib/session';

export interface ProfileState {
  error?: string;
  notice?: string;
}

/**
 * საკუთარი პაროლის შეცვლა.
 *
 * ადმინის „პაროლის დაყენებისგან" იმით განსხვავდება, რომ მიმდინარე
 * პაროლს ითხოვს — მიტოვებულ სესიაზე ვერავინ შეცვლის.
 */
export async function changePassword(
  _prev: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  const hasPassword = formData.get('hasPassword') !== 'false';
  if (hasPassword && !currentPassword) return { error: 'შეიყვანეთ მიმდინარე პაროლი' };
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword)) {
    return { error: 'ახალი პაროლი: მინიმუმ 8 სიმბოლო, ასო და ციფრი' };
  }
  if (newPassword !== confirmPassword) return { error: 'პაროლები არ ემთხვევა' };

  try {
    await apiMutate('/auth/change-password', 'POST', {
      currentPassword: currentPassword || undefined,
      newPassword,
    });
    return { notice: 'პაროლი შეიცვალა' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'პაროლი ვერ შეიცვალა' };
  }
}

/** სიახლეები და მილოცვები SMS-ით — ჩართვა/გამორთვა. */
export async function setMarketingConsent(consent: boolean): Promise<{ error?: string }> {
  try {
    await apiMutate('/account/marketing-consent', 'PATCH', { consent });
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეინახა' };
  }
}

/** სახელი და გვარი. */
export async function updateName(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  if (!firstName || !lastName) return { error: 'შეიყვანეთ სახელიც და გვარიც' };
  try {
    await apiMutate('/auth/me', 'PATCH', { firstName, lastName });
    revalidatePath('/', 'layout');
    return { notice: 'შენახულია' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეინახა' };
  }
}

/** ელ. ფოსტა — პაროლით დადასტურება, თუ პაროლი აქვს. */
export async function updateEmail(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const email = String(formData.get('email') ?? '').trim();
  const currentPassword = String(formData.get('currentPassword') ?? '');
  if (!email) return { error: 'შეიყვანეთ ელ. ფოსტა' };
  try {
    await apiMutate('/auth/change-email', 'POST', { email, currentPassword: currentPassword || undefined });
    revalidatePath('/', 'layout');
    return { notice: 'ელ. ფოსტა შეიცვალა' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეიცვალა' };
  }
}

/** ტელეფონი, ნაბიჯი 1 — კოდი ახალ ნომერზე. */
export async function requestPhoneCode(phone: string): Promise<{ phone?: string; error?: string }> {
  try {
    const result = await apiMutate<{ phone: string }>('/auth/change-phone', 'POST', { phone });
    return { phone: result.phone };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'კოდი ვერ გაიგზავნა' };
  }
}

/** ტელეფონი, ნაბიჯი 2 — კოდის დადასტურება. */
export async function confirmPhoneCode(phone: string, code: string): Promise<{ error?: string }> {
  try {
    await apiMutate('/auth/change-phone/confirm', 'POST', { phone, code });
    revalidatePath('/', 'layout');
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'კოდი არასწორია' };
  }
}
