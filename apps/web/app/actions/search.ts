'use server';

import { apiFetch } from '@/lib/session';

export interface SearchHit {
  kind: 'guide' | 'card' | 'medication' | 'video';
  title: string;
  snippet: string | null;
  href: string;
  section: string | null;
}

/**
 * ძებნა API-ზე. Server Action-ია, რადგან ტოკენი httpOnly cookie-შია
 * და ბრაუზერიდან პირდაპირ API-ს ვერ მივწვდებით.
 */
export async function searchSite(query: string): Promise<SearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  return (await apiFetch<SearchHit[]>(`/search?q=${encodeURIComponent(q.slice(0, 80))}`)) ?? [];
}
