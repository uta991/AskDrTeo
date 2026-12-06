'use server';

import { revalidatePath } from 'next/cache';
import { apiMutate } from '@/lib/session';
import { slugify } from '@/lib/medications';

export interface MedicationState {
  error?: string;
  notice?: string;
}

/** ფორმის მონაცემი — უკვე რიცხვებად, ცალკეული ხაზების გარეშე. */
export interface MedicationInput {
  id?: string;
  /** რედაქტირებისას არსებული რჩება — მასზე ბმულები და ისტორია მიუთითებს */
  slug?: string;
  name: string;
  dosingType: 'PER_KG' | 'BY_AGE';
  mgPerKgMin?: number;
  mgPerKgMax?: number;
  ageBands?: { label: string; untilMonths: number; mg: number }[];
  intervalHoursMin: number;
  intervalHoursMax: number;
  maxDailyMg: number;
  minAgeMonths: number;
  minWeightKg: number;
  concentrations: { label: string; mg: number; ml: number }[];
  /** კალკულატორი რაში აჩვენებს დოზას */
  doseUnit?: 'ML' | 'MG';
  note?: string;
  sortOrder: number;
  /** მხოლოდ რედაქტირებისას — კალკულატორში ჩანს თუ არა */
  isActive?: boolean;
}

const revalidate = () => {
  revalidatePath('/admin/medications');
  revalidatePath('/calculator');
};

/**
 * შენახვა.
 *
 * იდენტიფიკატორს ადმინი აღარ წერს — სახელიდან იქმნება. თუ ასეთი უკვე
 * არსებობს (მაგ. წაშლილი წამლისგან), ბოლოში რიცხვი ემატება.
 */
export async function saveMedication(input: MedicationInput): Promise<MedicationState> {
  const { id, slug, ...body } = input;

  try {
    if (id) {
      await apiMutate(`/admin/medications/${encodeURIComponent(id)}`, 'PATCH', { ...body, slug });
      revalidate();
      return { notice: 'წამალი განახლდა' };
    }

    const base = slugify(input.name) || 'medication';
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = attempt ? `${base.slice(0, 36)}-${attempt + 1}` : base;
      try {
        await apiMutate('/admin/medications', 'POST', { ...body, slug: candidate });
        revalidate();
        return { notice: 'წამალი დაემატა' };
      } catch (error) {
        const taken = error instanceof Error && error.message.includes('უკვე გამოყენებულია');
        if (!taken) throw error;
      }
    }
    return { error: 'ამ სახელით ძალიან ბევრი წამალია — შეცვალეთ სახელი' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'შენახვა ვერ მოხერხდა' };
  }
}

/** წაშლა რბილია — კალკულატორიდან ქრება, ისტორია რჩება. */
export async function deleteMedication(
  _prev: MedicationState,
  formData: FormData,
): Promise<MedicationState> {
  const id = String(formData.get('id') ?? '');

  try {
    await apiMutate(`/admin/medications/${id}`, 'DELETE');
    revalidate();
    return { notice: 'წამალი წაშლილია' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'წაშლა ვერ მოხერხდა' };
  }
}

/** კალკულატორის ტექსტები — ცარიელი ველი ნაგულისხმევს აბრუნებს. */
export async function saveCalculatorTexts(texts: Record<string, string>): Promise<MedicationState> {
  try {
    await apiMutate('/admin/medications/texts', 'PUT', texts);
    revalidate();
    return { notice: 'ტექსტები შენახულია' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'შენახვა ვერ მოხერხდა' };
  }
}

/** ჩართვა / გამორთვა — გამორთული კალკულატორში აღარ ჩანს, მონაცემი რჩება. */
export async function setMedicationActive(
  medication: Omit<MedicationInput, 'id'> & { id: string },
  isActive: boolean,
): Promise<MedicationState> {
  const { id, ...body } = medication;
  try {
    await apiMutate(`/admin/medications/${encodeURIComponent(id)}`, 'PATCH', { ...body, isActive });
    revalidate();
    return { notice: isActive ? 'ჩაირთო' : 'გამოირთო' };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეიცვალა' };
  }
}
