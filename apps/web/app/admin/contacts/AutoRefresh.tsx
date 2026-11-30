'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * სანამ რომელიმე გაგზავნა მიმდინარეობს, გვერდი ყოველ 5 წამში ახლდება —
 * ისტორიაში პროგრესი და „დასრულდა" თავისით ჩანს, ხელით განახლება არ სჭირდება.
 */
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [active, router]);

  return null;
}
