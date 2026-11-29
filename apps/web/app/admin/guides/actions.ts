'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { apiMutate } from '@/lib/session';
import type { AdminGuide, ChecklistGroup, GuideActionState, GuideVaccine } from './types';

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

function refresh(guideId?: string) {
  revalidatePath('/admin/guides');
  if (guideId) revalidatePath(`/admin/guides/${guideId}`);
}

/**
 * ფორმის ველები → API-ს სხეული.
 *
 * ფასის ცარიელი ველი `null`-ია და არა 0: null ნიშნავს „პაკეტში შედის",
 * 0 კი უფასოდ გაყიდვა იქნებოდა — სულ სხვა რამ.
 */
function readGuideFields(formData: FormData): Record<string, unknown> | string {
  const text = (name: string) => String(formData.get(name) ?? '').trim();

  const priceRaw = text('price').replace(',', '.');
  let priceMinor: number | null = null;
  if (priceRaw) {
    const gel = Number(priceRaw);
    if (!Number.isFinite(gel) || gel < 0) return 'ფასი უნდა იყოს რიცხვი ლარებში, მაგ. 15 ან 9.90';
    priceMinor = Math.round(gel * 100);
  }

  const body: Record<string, unknown> = {
    title: text('title'),
    intro: text('intro'),
    icon: text('icon') || undefined,
    accentColor: text('accentColor') || undefined,
    collapsible: formData.get('collapsible') === 'on',
    priceMinor,
    videoCategorySlug: text('videoCategorySlug') || null,
    isPublished: formData.get('isPublished') === 'on',
  };

  // ცარიელი slug-ს სერვერი თავად აგენერირებს — ცარიელ სტრიქონს კი უარყოფდა
  const slug = text('slug').toLowerCase();
  if (slug) body.slug = slug;

  return body;
}

export async function createGuide(
  _prev: GuideActionState,
  formData: FormData,
): Promise<GuideActionState> {
  const body = readGuideFields(formData);
  if (typeof body === 'string') return { error: body };

  // ახალი გზამკვლევი ჯერ დამალულია — ბარათების გარეშე მშობელს ცარიელი გვერდი დახვდებოდა
  body.isPublished = false;

  let created: AdminGuide;
  try {
    created = await apiMutate<AdminGuide>('/admin/guides', 'POST', body);
  } catch (error) {
    return { error: message(error, 'შექმნა ვერ მოხერხდა') };
  }

  refresh();
  // redirect try-ის გარეთაა — შიგნით მისი გამონაკლისი შეცდომად დაიჭირებოდა
  redirect(`/admin/guides/${created.id}`);
}

export async function saveGuide(
  _prev: GuideActionState,
  formData: FormData,
): Promise<GuideActionState> {
  const id = String(formData.get('id') ?? '');
  const body = readGuideFields(formData);
  if (typeof body === 'string') return { error: body };

  try {
    await apiMutate(`/admin/guides/${id}`, 'PATCH', body);
    refresh(id);
    return { notice: 'შენახულია' };
  } catch (error) {
    return { error: message(error, 'შენახვა ვერ მოხერხდა') };
  }
}

/** წაშლა რბილია — ყიდვების ისტორია რჩება. */
export async function deleteGuide(
  _prev: GuideActionState,
  formData: FormData,
): Promise<GuideActionState> {
  const id = String(formData.get('id') ?? '');

  try {
    await apiMutate(`/admin/guides/${id}`, 'DELETE');
    refresh();
    return { notice: 'წაშლილია' };
  } catch (error) {
    return { error: message(error, 'წაშლა ვერ მოხერხდა') };
  }
}

export async function reorderGuides(ids: string[]): Promise<GuideActionState> {
  try {
    await apiMutate('/admin/guides/order', 'PUT', { ids });
    refresh();
    return {};
  } catch (error) {
    return { error: message(error, 'რიგითობა ვერ შეინახა') };
  }
}

// ── ბარათები ─────────────────────────────────────────────────

function readCardFields(formData: FormData) {
  const meta = String(formData.get('meta') ?? '').trim();
  return {
    title: String(formData.get('title') ?? '').trim(),
    // CRLF ბრაუზერიდან მოდის — აბზაცების გამყოფი `\n\n` უნდა დარჩეს
    body: String(formData.get('body') ?? '').replace(/\r\n/g, '\n').trim(),
    meta,
  };
}

export async function addCard(
  _prev: GuideActionState,
  formData: FormData,
): Promise<GuideActionState> {
  const guideId = String(formData.get('guideId') ?? '');
  const { title, body, meta } = readCardFields(formData);

  try {
    await apiMutate(`/admin/guides/${guideId}/cards`, 'POST', {
      title,
      body,
      meta: meta || undefined,
    });
    refresh(guideId);
    return { notice: 'ბარათი დაემატა' };
  } catch (error) {
    return { error: message(error, 'დამატება ვერ მოხერხდა') };
  }
}

export async function saveCard(
  _prev: GuideActionState,
  formData: FormData,
): Promise<GuideActionState> {
  const guideId = String(formData.get('guideId') ?? '');
  const cardId = String(formData.get('cardId') ?? '');
  const { title, body, meta } = readCardFields(formData);

  try {
    // ცარიელი meta → null: ველის გასუფთავება მინიშნებას მართლა უნდა შლიდეს
    await apiMutate(`/admin/guides/cards/${cardId}`, 'PATCH', { title, body, meta: meta || null });
    refresh(guideId);
    return { notice: 'შენახულია' };
  } catch (error) {
    return { error: message(error, 'შენახვა ვერ მოხერხდა') };
  }
}

export async function deleteCard(
  _prev: GuideActionState,
  formData: FormData,
): Promise<GuideActionState> {
  const guideId = String(formData.get('guideId') ?? '');
  const cardId = String(formData.get('cardId') ?? '');

  try {
    await apiMutate(`/admin/guides/cards/${cardId}`, 'DELETE');
    refresh(guideId);
    return {};
  } catch (error) {
    return { error: message(error, 'წაშლა ვერ მოხერხდა') };
  }
}

export async function reorderCards(guideId: string, ids: string[]): Promise<GuideActionState> {
  try {
    await apiMutate(`/admin/guides/${guideId}/cards/order`, 'PUT', { ids });
    refresh(guideId);
    return {};
  } catch (error) {
    return { error: message(error, 'რიგითობა ვერ შეინახა') };
  }
}

// ── ჩეკლისტი და აცრები ───────────────────────────────────────
// მთლიანი სტრუქტურა ერთად იგზავნება: არსებული `key` უკან ბრუნდება,
// რომ მშობლების მონიშნული პუნქტები შენახვის შემდეგაც მიბმული დარჩეს.

export async function saveChecklist(
  guideId: string,
  groups: ChecklistGroup[],
): Promise<GuideActionState & { saved?: ChecklistGroup[] }> {
  try {
    const guide = await apiMutate<AdminGuide>(`/admin/guides/${guideId}/checklist`, 'PUT', { groups });
    refresh(guideId);
    // ახალ პუნქტებს key სერვერმა მიანიჭა — რედაქტორს უნდა დაუბრუნდეს,
    // თორემ მეორე შენახვაზე ისევ ახალ key-ს მიიღებდნენ
    return { notice: 'ჩეკლისტი შენახულია', saved: guide.checklist ?? [] };
  } catch (error) {
    return { error: message(error, 'შენახვა ვერ მოხერხდა') };
  }
}

export async function saveVaccines(
  guideId: string,
  vaccines: GuideVaccine[],
): Promise<GuideActionState & { saved?: GuideVaccine[] }> {
  try {
    const guide = await apiMutate<AdminGuide>(`/admin/guides/${guideId}/vaccines`, 'PUT', { vaccines });
    refresh(guideId);
    return { notice: 'აცრები შენახულია', saved: guide.vaccines ?? [] };
  } catch (error) {
    return { error: message(error, 'შენახვა ვერ მოხერხდა') };
  }
}
