'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { apiMutate, apiUpload } from '@/lib/session';

export interface ChildFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

/** არასავალდებულო ტექსტი — ცარიელი ველი საერთოდ არ უნდა გაიგზავნოს. */
function text(formData: FormData, name: string): string | undefined {
  const value = String(formData.get(name) ?? '').trim();
  return value || undefined;
}

/** არასავალდებულო რიცხვი; მძიმეც მიიღება, რადგან ქართულ კლავიატურაზე ასე იწერება. */
function num(formData: FormData, name: string): number | undefined {
  const raw = String(formData.get(name) ?? '').trim().replace(',', '.');
  if (!raw) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

/** წონა კილოგრამებში; გრამებში ჩაწერილი (3200) გადაგვყავს. */
function weight(formData: FormData): number | undefined {
  const value = num(formData, 'birthWeight');
  return value !== undefined && value >= 300 ? Math.round(value / 10) / 100 : value;
}

function checkMeasures(formData: FormData, fieldErrors: Record<string, string>) {
  const invalid = (name: string, value: number | undefined, min: number, max: number) =>
    !!text(formData, name) && (value === undefined || value < min || value > max);

  if (invalid('birthWeight', weight(formData), 0.3, 30)) {
    fieldErrors.birthWeight = 'წონა კილოგრამებში ჩაწერეთ, მაგ. 3.2';
  }
  if (invalid('birthHeight', num(formData, 'birthHeight'), 20, 150)) {
    fieldErrors.birthHeight = 'სიგრძე სანტიმეტრებში ჩაწერეთ, მაგ. 50';
  }
}

/**
 * ბავშვის პროფილის შექმნა.
 *
 * ფოტო ჯერ იტვირთება და მხოლოდ შემდეგ იქმნება პროფილი: ატვირთვის
 * ჩავარდნისას უფოტოო ჩანაწერი არ უნდა დარჩეს.
 */
export async function createChild(
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const firstName = String(formData.get('firstName') ?? '').trim();
  const birthDate = String(formData.get('birthDate') ?? '').trim();
  const photo = formData.get('photo');

  const fieldErrors: Record<string, string> = {};
  if (!firstName) fieldErrors.firstName = 'შეიყვანეთ ბავშვის სახელი';
  if (!birthDate) fieldErrors.birthDate = 'მიუთითეთ დაბადების თარიღი';
  else if (new Date(birthDate) > new Date()) fieldErrors.birthDate = 'თარიღი მომავალშია';
  checkMeasures(formData, fieldErrors);

  if (!(photo instanceof File) || photo.size === 0) {
    fieldErrors.photo = 'ბავშვის ფოტო სავალდებულოა';
  }

  if (Object.keys(fieldErrors).length) return { fieldErrors };

  try {
    const uploaded = await apiUpload<{ assetId: string }>('/media/avatar', photo as File);

    await apiMutate('/children', 'POST', {
      firstName,
      lastName: text(formData, 'lastName'),
      birthDate: new Date(birthDate).toISOString(),
      gender: text(formData, 'gender'),
      avatarAssetId: uploaded.assetId,
      gestationalWeek: num(formData, 'gestationalWeek'),
      birthWeight: weight(formData),
      birthHeight: num(formData, 'birthHeight'),
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'პროფილი ვერ შეიქმნა' };
  }

  revalidatePath('/account');
  redirect('/account');
}

/**
 * ბავშვის მონაცემების შეცვლა. ფოტო აქ არასავალდებულოა — ახალი
 * მხოლოდ მაშინ იტვირთება, თუ მშობელმა აირჩია.
 */
export async function updateChild(
  id: string,
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const firstName = String(formData.get('firstName') ?? '').trim();
  const birthDate = String(formData.get('birthDate') ?? '').trim();
  const photo = formData.get('photo');

  const fieldErrors: Record<string, string> = {};
  if (!firstName) fieldErrors.firstName = 'შეიყვანეთ ბავშვის სახელი';
  if (!birthDate) fieldErrors.birthDate = 'მიუთითეთ დაბადების თარიღი';
  else if (new Date(birthDate) > new Date()) fieldErrors.birthDate = 'თარიღი მომავალშია';
  checkMeasures(formData, fieldErrors);
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  try {
    const avatarAssetId =
      photo instanceof File && photo.size > 0
        ? (await apiUpload<{ assetId: string }>('/media/avatar', photo)).assetId
        : undefined;

    await apiMutate(`/children/${encodeURIComponent(id)}`, 'PATCH', {
      firstName,
      lastName: String(formData.get('lastName') ?? '').trim(),
      birthDate: new Date(birthDate).toISOString(),
      gender: text(formData, 'gender'),
      avatarAssetId,
      gestationalWeek: num(formData, 'gestationalWeek'),
      birthWeight: weight(formData),
      birthHeight: num(formData, 'birthHeight'),
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეინახა' };
  }

  revalidatePath('/', 'layout');
  redirect('/account');
}
