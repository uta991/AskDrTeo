'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { API_URL, clearSession, getSessionUser, saveSession } from '@/lib/session';

/** ნდობის მოწყობილობის cookie — 30 დღე, httpOnly. */
const DEVICE_COOKIE = 'adt_device';

/**
 * Google-ითა და Apple-ით შესვლა.
 *
 * ტოკენს ბრაუზერი იღებს პროვაიდერისგან და აქ გვიგზავნის; შემოწმება
 * სერვერზეა — კლიენტს მხოლოდ ხელმოწერილი ტოკენის გადმოცემა შეუძლია.
 * ერთი ნაკადია რეგისტრაციისთვისაც და შესვლისთვისაც: თუ ანგარიში
 * არ არსებობს, სერვერი მას თავად ქმნის.
 */
export async function socialLogin(
  provider: 'google' | 'apple',
  token: string,
  firstName?: string,
  lastName?: string,
): Promise<{ error?: string }> {
  if (!token) return { error: 'ტოკენი ვერ მივიღეთ' };

  let payload: {
    tokens?: { accessToken: string; refreshToken: string };
    message?: string;
  };

  try {
    const res = await fetch(`${API_URL}/auth/${provider}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        provider === 'google'
          ? { idToken: token }
          : { identityToken: token, firstName, lastName },
      ),
      cache: 'no-store',
    });

    payload = await res.json();
    if (!res.ok) return { error: payload.message ?? 'შესვლა ვერ მოხერხდა' };
  } catch {
    return { error: 'სერვერთან კავშირი ვერ დამყარდა' };
  }

  if (!payload.tokens) return { error: 'სერვერმა ტოკენი არ დააბრუნა' };

  await saveSession(payload.tokens.accessToken, payload.tokens.refreshToken);
  return {};
}

export interface LoginState {
  error?: string;
  /** მეორე საფეხური — სერვერმა კოდი გააგზავნა და ტოკენს ელოდება */
  challengeId?: string;
  maskedPhone?: string;
}

/**
 * შესვლა.
 *
 * Server Action-ია, რომ პაროლი ბრაუზერის JS-ს არ გაუაროს და ტოკენები
 * პირდაპირ httpOnly cookie-ში ჩაჯდეს.
 */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const identifier = String(formData.get('identifier') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!identifier || !password) {
    return { error: 'შეავსეთ ორივე ველი' };
  }

  const deviceToken = (await cookies()).get(DEVICE_COOKIE)?.value;

  let payload: {
    twoFactorRequired?: boolean;
    challengeId?: string;
    maskedPhone?: string;
    tokens?: { accessToken: string; refreshToken: string };
    message?: string;
  };

  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password, deviceToken }),
      cache: 'no-store',
    });
    payload = await res.json();

    if (!res.ok) {
      return { error: payload.message ?? 'შესვლა ვერ მოხერხდა' };
    }
  } catch {
    return { error: 'სერვერთან კავშირი ვერ დამყარდა' };
  }

  // ორეტაპიანი შესვლა — ტოკენი ჯერ არ გაცემულა
  if (payload.twoFactorRequired) {
    return { challengeId: payload.challengeId, maskedPhone: payload.maskedPhone };
  }

  if (!payload.tokens) return { error: 'სერვერმა ტოკენი არ დააბრუნა' };

  await saveSession(payload.tokens.accessToken, payload.tokens.refreshToken);

  // თუ მშობელი კონკრეტული ბმულიდან მოვიდა (მაგალითად SMS-ის
  // დანიშნულებიდან), იქვე ვაბრუნებთ. სხვა შემთხვევაში როლი
  // განსაზღვრავს: პერსონალი პანელში, მშობელი — თავის კაბინეტში.
  const back = safeNext(formData.get('next'));
  if (back) redirect(back);

  const user = await getSessionUser();
  redirect(user && user.role !== 'PARENT' ? '/admin' : '/account');
}

/**
 * დასაბრუნებელი მისამართი.
 *
 * მხოლოდ საკუთარი საიტის შიდა გზა დაიშვება — გარე მისამართი
 * შესვლის ფორმას სხვისკენ გადამისამართების იარაღად აქცევდა.
 */
function safeNext(value: FormDataEntryValue | null): string | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  if (!value.startsWith('/') || value.startsWith('//')) return undefined;
  return value;
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect('/login');
}


/** ნომერზე კოდის გაგზავნა — ანგარიშის შექმნამდე. */
export async function sendPhoneCode(phone: string): Promise<{ ok: boolean; message: string }> {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 9) return { ok: false, message: 'ტელეფონის ნომერი არასრულია' };

  try {
    const res = await fetch(`${API_URL}/auth/send-phone-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: `+995${digits.replace(/^995/, '')}` }),
      cache: 'no-store',
    });

    const payload = await res.json();
    if (!res.ok) {
      const message = Array.isArray(payload.message) ? payload.message[0] : payload.message;
      return { ok: false, message: message ?? 'კოდი ვერ გაიგზავნა' };
    }

    return { ok: true, message: payload.message ?? 'კოდი გამოგზავნილია' };
  } catch {
    return { ok: false, message: 'სერვერთან კავშირი ვერ დამყარდა' };
  }
}

export interface RegisterState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * რეგისტრაცია.
 *
 * ტოკენებს აქ არ ვინახავთ — ანგარიში ჯერ დაუდასტურებელია. SMS კოდის
 * შეყვანის შემდეგ ხდება შესვლა.
 */
export async function register(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();
  const email = String(formData.get('email') ?? '').trim();
  const phoneDigits = String(formData.get('phone') ?? '').replace(/\D/g, '');
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');
  const code = String(formData.get('code') ?? '').replace(/\D/g, '');
  const acceptedTerms = formData.get('acceptedTerms') === 'on';
  const marketingConsent = formData.get('marketingConsent') === 'on';

  const fieldErrors: Record<string, string> = {};
  if (!firstName) fieldErrors.firstName = 'შეიყვანეთ სახელი';
  if (!lastName) fieldErrors.lastName = 'შეიყვანეთ გვარი';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fieldErrors.email = 'ელ. ფოსტა არასწორია';
  if (phoneDigits.length < 9) fieldErrors.phone = 'ტელეფონის ნომერი არასრულია';
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) {
    fieldErrors.password = 'მინიმუმ 8 სიმბოლო, ასო და ციფრი';
  }
  if (password !== confirmPassword) fieldErrors.confirmPassword = 'პაროლები არ ემთხვევა';
  if (!code) fieldErrors.code = 'შეიყვანეთ ნომერზე მიღებული კოდი';
  if (!acceptedTerms) fieldErrors.acceptedTerms = 'დაეთანხმეთ წესებსა და პირობებს';

  if (Object.keys(fieldErrors).length) return { fieldErrors };

  let redirectTo: string;

  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName,
        lastName,
        email,
        phone: `+995${phoneDigits.replace(/^995/, '')}`,
        password,
        code,
        acceptedTerms,
        marketingConsent,
      }),
      cache: 'no-store',
    });

    const payload = await res.json();
    if (!res.ok) {
      const message = Array.isArray(payload.message) ? payload.message[0] : payload.message;
      return { error: message ?? 'რეგისტრაცია ვერ მოხერხდა' };
    }

    // SMS არხის გარეშე სერვერი ანგარიშს მაშინვე ხსნის და ტოკენებს აბრუნებს.
    if (payload.tokens) {
      await saveSession(payload.tokens.accessToken, payload.tokens.refreshToken);
      redirectTo = '/account';
    } else {
      redirectTo = `/verify?destination=${encodeURIComponent(payload.destination)}`;
    }
  } catch {
    return { error: 'სერვერთან კავშირი ვერ დამყარდა' };
  }

  redirect(redirectTo);
}

export interface VerifyState {
  error?: string;
}

/** SMS კოდის დადასტურება — წარმატებისას მაშინვე შედის. */
export async function verifyOtp(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  const destination = String(formData.get('destination') ?? '');
  const code = String(formData.get('code') ?? '').replace(/\D/g, '');

  if (code.length < 6) return { error: 'შეიყვანეთ სრული კოდი' };

  let tokens: { accessToken: string; refreshToken: string } | undefined;

  try {
    const res = await fetch(`${API_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ destination, code, purpose: 'PHONE_VERIFICATION' }),
      cache: 'no-store',
    });

    const payload = await res.json();
    if (!res.ok) {
      const message = Array.isArray(payload.message) ? payload.message[0] : payload.message;
      return { error: message ?? 'კოდი არასწორია' };
    }

    tokens = payload.tokens;
  } catch {
    return { error: 'სერვერთან კავშირი ვერ დამყარდა' };
  }

  if (!tokens) return { error: 'სერვერმა ტოკენი არ დააბრუნა' };

  await saveSession(tokens.accessToken, tokens.refreshToken);
  redirect('/account');
}

/** კოდის ხელახლა გაგზავნა. */
export async function resendOtp(destination: string): Promise<void> {
  await fetch(`${API_URL}/auth/resend-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destination, purpose: 'PHONE_VERIFICATION' }),
    cache: 'no-store',
  }).catch(() => undefined);
}


/** მეორე საფეხური — SMS კოდის დადასტურება. */
export async function verifyLoginCode(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const challengeId = String(formData.get('challengeId') ?? '');
  const code = String(formData.get('code') ?? '').replace(/\D/g, '');
  const rememberDevice = formData.get('rememberDevice') === 'on';

  if (code.length < 6) {
    return { challengeId, error: 'შეიყვანეთ სრული კოდი' };
  }

  let payload: {
    tokens?: { accessToken: string; refreshToken: string };
    deviceToken?: string;
    message?: string;
  };

  try {
    const res = await fetch(`${API_URL}/auth/login/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId, code, rememberDevice }),
      cache: 'no-store',
    });
    payload = await res.json();

    if (!res.ok) {
      return { challengeId, error: payload.message ?? 'კოდი არასწორია' };
    }
  } catch {
    return { challengeId, error: 'სერვერთან კავშირი ვერ დამყარდა' };
  }

  if (!payload.tokens) return { challengeId, error: 'სერვერმა ტოკენი არ დააბრუნა' };

  await saveSession(payload.tokens.accessToken, payload.tokens.refreshToken);

  if (payload.deviceToken) {
    const store = await cookies();
    store.set(DEVICE_COOKIE, payload.deviceToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });
  }

  // ორეტაპიანი შესვლის შემდეგაც იმავე ბმულზე ვბრუნდებით
  const back = safeNext(formData.get('next'));
  if (back) redirect(back);

  const user = await getSessionUser();
  redirect(user && user.role !== 'PARENT' ? '/admin' : '/account');
}

/** ახალი კოდი იმავე სესიაზე. */
export async function resendLoginCode(challengeId: string): Promise<{ message: string }> {
  try {
    const res = await fetch(`${API_URL}/auth/login/resend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId }),
      cache: 'no-store',
    });
    const payload = await res.json();
    return { message: payload.message ?? 'კოდი გამოგზავნილია' };
  } catch {
    return { message: 'სერვერთან კავშირი ვერ დამყარდა' };
  }
}

/**
 * პაროლის აღდგენა, I ნაბიჯი — კოდი ანგარიშის ნომერზე იგზავნება.
 *
 * პასუხი ერთნაირია, ანგარიში არსებობს თუ არა; ნომრის მხოლოდ ბოლო
 * ციფრები ჩანს.
 */
export async function requestPasswordReset(
  identifier: string,
): Promise<{ ok: boolean; message: string; destination?: string | null }> {
  const value = identifier.trim();
  if (!value) return { ok: false, message: 'შეიყვანეთ ელ. ფოსტა ან ტელეფონი' };

  try {
    const res = await fetch(`${API_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: value }),
      cache: 'no-store',
    });
    const payload = await res.json();
    if (!res.ok) {
      const message = Array.isArray(payload.message) ? payload.message[0] : payload.message;
      return { ok: false, message: message ?? 'კოდი ვერ გაიგზავნა' };
    }
    return { ok: true, message: payload.message, destination: payload.destination };
  } catch {
    return { ok: false, message: 'სერვერთან კავშირი ვერ დამყარდა' };
  }
}

export interface ResetState {
  error?: string;
  done?: boolean;
}

/** პაროლის აღდგენა, II ნაბიჯი — კოდი და ახალი პაროლი. */
export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const identifier = String(formData.get('identifier') ?? '').trim();
  const code = String(formData.get('code') ?? '').replace(/\D/g, '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (code.length < 4) return { error: 'შეიყვანეთ ნომერზე მიღებული კოდი' };
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword)) {
    return { error: 'პაროლი: მინიმუმ 8 სიმბოლო, ასო და ციფრი' };
  }
  if (newPassword !== confirmPassword) return { error: 'პაროლები არ ემთხვევა' };

  try {
    const res = await fetch(`${API_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, code, newPassword }),
      cache: 'no-store',
    });
    const payload = await res.json();
    if (!res.ok) {
      const message = Array.isArray(payload.message) ? payload.message[0] : payload.message;
      return { error: message ?? 'პაროლი ვერ შეიცვალა' };
    }
  } catch {
    return { error: 'სერვერთან კავშირი ვერ დამყარდა' };
  }

  return { done: true };
}
