import { Platform } from 'react-native';
import Constants from 'expo-constants';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type PurchasesPackage,
} from 'react-native-purchases';

/**
 * აპის შიგნით ყიდვა — App Store და Google Play, RevenueCat-ის გავლით.
 *
 * Apple და Google აპში ციფრული შიგთავსის გაყიდვას მხოლოდ საკუთარი
 * გადახდით უშვებენ. RevenueCat ორივე მაღაზიას ერთ API-ად აერთიანებს და
 * ქვითარს თავად ამოწმებს; ჩვენს სერვერს webhook-ით ატყობინებს, ის კი
 * ანგარიშს ააქტიურებს (apps/api/src/modules/billing).
 *
 * გასაღებები საჯაროა (RevenueCat-ის „public SDK key") — აპში ჩაშენება
 * დაშვებულია. მათ გარეშე ყიდვის ღილაკი არ ჩანს.
 */
interface RevenueCatKeys {
  ios?: string;
  android?: string;
}

const keys = (Constants.expoConfig?.extra?.revenuecat ?? {}) as RevenueCatKeys;
const apiKey = (Platform.OS === 'ios' ? keys.ios : keys.android) || undefined;

export const billingConfigured = !!apiKey;

let configuredFor: string | null = null;

/**
 * მომხმარებლის მიბმა RevenueCat-ზე ჩვენი user.id-ით.
 *
 * სწორედ ეს ID მოდის webhook-ში `app_user_id`-ად — ასე სერვერი იგებს,
 * ვის გაუაქტიუროს ანგარიში.
 */
export async function identifyBilling(userId: string): Promise<void> {
  if (!apiKey || configuredFor === userId) return;

  if (configuredFor === null) {
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey, appUserID: userId });
  } else {
    await Purchases.logIn(userId);
  }
  configuredFor = userId;
}

/** გასვლისას — შემდეგი მომხმარებლის ყიდვა წინას არ უნდა მიეწეროს. */
export async function forgetBilling(): Promise<void> {
  if (!apiKey || configuredFor === null) return;
  await Purchases.logOut().catch(() => undefined);
  configuredFor = null;
}

export interface StoreOffer {
  monthly: PurchasesPackage | null;
  yearly: PurchasesPackage | null;
}

/** მაღაზიის ფასები — მომხმარებლის ვალუტით, მაღაზიის ფორმატით. */
export async function loadOffer(): Promise<StoreOffer> {
  const offerings = await Purchases.getOfferings();
  const current = offerings.current;
  return { monthly: current?.monthly ?? null, yearly: current?.annual ?? null };
}

/** ყიდვა. false — მომხმარებელმა თავად გააუქმა (შეცდომა არ არის). */
export async function buy(pkg: PurchasesPackage): Promise<boolean> {
  try {
    await Purchases.purchasePackage(pkg);
    return true;
  } catch (error) {
    if ((error as { code?: string }).code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return false;
    }
    throw error;
  }
}

/** ადრე ნაყიდის აღდგენა — Apple ამ ღილაკს სავალდებულოდ ითხოვს. */
export async function restore(): Promise<void> {
  await Purchases.restorePurchases();
}
