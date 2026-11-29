import { BillingInterval } from '@prisma/client';

/**
 * App Store / Google Play-ის პროდუქტები → ჩვენი პაკეტი და ფასი.
 *
 * ორივე მაღაზიაში ზუსტად ეს ID-ები უნდა შეიქმნას. Google Play-ს
 * product_id „გამოწერა:ბაზისური_გეგმა" ფორმით მოდის — ბაზისურ გეგმას
 * ვაჭრით და მხოლოდ გამოწერის ID-ს ვადარებთ.
 */
export const STORE_PLAN_CODE = 'standard';

export const STORE_PRODUCTS: Record<string, BillingInterval> = {
  'askdrteo.monthly': BillingInterval.MONTH,
  'askdrteo.yearly': BillingInterval.YEAR,
};

export function storeInterval(productId: string | undefined): BillingInterval | null {
  if (!productId) return null;
  return STORE_PRODUCTS[productId.split(':')[0]] ?? null;
}
