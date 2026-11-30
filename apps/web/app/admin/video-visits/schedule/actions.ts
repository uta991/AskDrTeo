'use server';

import { revalidatePath } from 'next/cache';
import { apiFetch, apiMutate } from '@/lib/session';

export interface DayRule {
  open: boolean;
  capacity: number;
  from: string | null;
  to: string | null;
}

export interface CalendarDay extends DayRule {
  date: string;
  /** წესი ცალკე ამ თარიღზეა დაყენებული */
  custom: boolean;
  booked: number;
}

export interface Calendar {
  month: string;
  weekdays: Record<string, DayRule>;
  days: CalendarDay[];
}

export interface Schedule {
  weekdays: Record<string, DayRule>;
  exceptions: (DayRule & { date: string })[];
}

export async function getCalendar(month?: string): Promise<Calendar | null> {
  const query = month ? `?month=${encodeURIComponent(month)}` : '';
  return apiFetch<Calendar>(`/admin/video-visits/schedule-calendar${query}`);
}

function refresh() {
  revalidatePath('/admin/video-visits/schedule');
  revalidatePath('/admin/video-visits');
}

export async function saveDay(day: DayRule & { date: string }): Promise<{ error?: string }> {
  try {
    await apiMutate('/admin/video-visits/schedule-settings/day', 'PUT', day);
    refresh();
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეინახა' };
  }
}

export async function resetDay(date: string): Promise<{ error?: string }> {
  try {
    await apiMutate(`/admin/video-visits/schedule-settings/day/${encodeURIComponent(date)}`, 'DELETE');
    refresh();
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეინახა' };
  }
}

/** კვირის დღეების ჩვეული წესი — თარიღების გამონაკლისები უცვლელი რჩება. */
export async function saveWeekdays(weekdays: Record<string, DayRule>): Promise<{ error?: string }> {
  try {
    const current = await apiFetch<Schedule>('/admin/video-visits/schedule-settings');
    if (!current) throw new Error('განრიგი ვერ ჩაიტვირთა');
    await apiMutate('/admin/video-visits/schedule-settings', 'PUT', {
      weekdays,
      exceptions: current.exceptions,
    });
    refresh();
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'ვერ შეინახა' };
  }
}
