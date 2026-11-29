import { headers } from 'next/headers';

export type Currency = 'GEL' | 'USD';

/**
 * ვალუტა ქვეყნის მიხედვით: საქართველოდან — ლარი, სხვაგან — დოლარი.
 *
 * ქვეყანას Vercel IP-ით ადგენს (`x-vercel-ip-country`). თავსართი თუ
 * არ არის (localhost), ლარია — მთავარი ბაზარი საქართველოა.
 */
export async function getCurrency(): Promise<Currency> {
  try {
    const country = (await headers()).get('x-vercel-ip-country');
    return !country || country.toUpperCase() === 'GE' ? 'GEL' : 'USD';
  } catch {
    // headers() რენდერის გარეთ ვერ იკითხება — ნაგულისხმევი
    return 'GEL';
  }
}

/** API-ს ეს თავსართი ეუბნება, რომელ ვალუტაში აჩვენოს ფასი. */
export async function currencyHeader(): Promise<Record<string, string>> {
  return { 'x-currency': await getCurrency() };
}

/** „27 ₾", „27.50 ₾", „$10", „$9.99" */
export function formatMoney(minor: number, currency: string): string {
  const amount = minor / 100;
  const text = minor % 100 === 0 ? amount.toFixed(0) : amount.toFixed(2);
  if (currency === 'GEL') return `${text} ₾`;
  if (currency === 'USD') return `$${text}`;
  return `${text} ${currency}`;
}
