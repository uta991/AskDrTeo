/**
 * ვალუტა ქვეყნის მიხედვით: საქართველოში — ლარი, სხვაგან — დოლარი.
 *
 * ქვეყანა ტელეფონის რეგიონიდანაა („ka-GE", „en-GE" → GE). ცალკე
 * ნატიური მოდული არ სჭირდება — Intl მოწყობილობის ლოკალს აბრუნებს.
 * რეგიონი თუ ვერ დადგინდა, ლარია — მთავარი ბაზარი საქართველოა.
 *
 * შენიშვნა: App Store / Google Play-ში ყიდვისას ფასს და ვალუტას
 * მაღაზია თავად აჩვენებს — ეს მხოლოდ ჩვენი ეკრანების ფასებისთვისაა.
 */
export type Currency = 'GEL' | 'USD';

function detectRegion(): string | null {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    const match = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(locale);
    return match ? match[1].toUpperCase() : null;
  } catch {
    return null;
  }
}

const region = detectRegion();

export const CURRENCY: Currency = !region || region === 'GE' ? 'GEL' : 'USD';

/** „27 ₾", „27.50 ₾", „$10", „$9.99" */
export function formatMoney(minor: number, currency: string): string {
  const amount = minor / 100;
  const text = minor % 100 === 0 ? amount.toFixed(0) : amount.toFixed(2);
  if (currency === 'GEL') return `${text} ₾`;
  if (currency === 'USD') return `$${text}`;
  return `${text} ${currency}`;
}
