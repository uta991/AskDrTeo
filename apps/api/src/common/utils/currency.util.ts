/**
 * ვალუტა ქვეყნის მიხედვით.
 *
 * საქართველოში ფასი ლარშია, სხვაგან — დოლარში. ქვეყანას კლიენტი
 * განსაზღვრავს (საიტი — IP-ით, აპი — ტელეფონის რეგიონით) და
 * `x-currency` თავსართით გვიგზავნის. თავსართის გარეშე (ძველი აპი)
 * ლარია — ის, რაც აქამდე ჩანდა.
 */
export const CURRENCIES = ['GEL', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: Currency = 'GEL';

export const CURRENCY_HEADER = 'x-currency';

export function parseCurrency(value: unknown): Currency {
  const upper = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return (CURRENCIES as readonly string[]).includes(upper) ? (upper as Currency) : DEFAULT_CURRENCY;
}

/** „100 ₾", „27.50 ₾", „$37", „$9.99" */
export function formatMoney(minor: number, currency: string): string {
  const amount = minor / 100;
  const text = minor % 100 === 0 ? amount.toFixed(0) : amount.toFixed(2);
  if (currency === 'GEL') return `${text} ₾`;
  if (currency === 'USD') return `$${text}`;
  return `${text} ${currency}`;
}

/**
 * დაახლოებითი კურსი სტატისტიკისთვის — 1 USD ≈ 2.7 GEL.
 * მხოლოდ ჯამის საჩვენებლად; გადახდის თანხას ის არ ეხება.
 */
export const GEL_PER_USD = 2.7;

export function toGelMinor(minor: number, currency: string): number {
  return currency === 'USD' ? Math.round(minor * GEL_PER_USD) : minor;
}
