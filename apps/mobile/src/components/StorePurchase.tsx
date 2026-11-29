import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';
import { useEntitlements } from '@/features/entitlements/entitlements.store';
import { refreshAfterPlanChange } from '@/features/entitlements/refreshAfterPlanChange';
import { buy, loadOffer, restore, type StoreOffer } from '@/features/billing/billing';
import type { PurchasesPackage } from 'react-native-purchases';

const TERMS_URL = 'https://askdrteo.com/terms';
const PRIVACY_URL = 'https://askdrteo.com/privacy';

/** რომელიმე ფასიანი ფუნქცია — გააქტიურების შემოწმებისთვის. */
const PAID_FEATURE = 'development_monitoring';

/**
 * ანგარიშის გააქტიურება App Store / Google Play-ით.
 *
 * ყიდვის შემდეგ ანგარიშს სერვერი ააქტიურებს webhook-ით, რასაც რამდენიმე
 * წამი სჭირდება — ამიტომ წვდომას ცოტა ხანს ხელახლა ვკითხულობთ, სანამ
 * არ გაიხსნება.
 *
 * ქვედა ტექსტი Apple-ის მოთხოვნაა ავტომატურად განახლებად გამოწერაზე:
 * ფასი, პერიოდი, განახლების წესი და პირობების ბმულები ყიდვის გვერდით.
 */
export function StorePurchase() {
  const [offer, setOffer] = useState<StoreOffer | null>(null);
  const [busy, setBusy] = useState<'monthly' | 'yearly' | 'restore' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const loadEntitlements = useEntitlements((s) => s.load);

  useEffect(() => {
    void loadOffer()
      .then(setOffer)
      .catch(() => setMessage('მაღაზიასთან კავშირი ვერ დამყარდა. სცადეთ ცოტა ხანში.'));
  }, []);

  /** სერვერი ანგარიშს webhook-ით ააქტიურებს — ~15 წამი ველოდებით. */
  const waitForActivation = async (): Promise<boolean> => {
    for (let i = 0; i < 8; i++) {
      await loadEntitlements(true).catch(() => undefined);
      if (useEntitlements.getState().can(PAID_FEATURE)) {
        await refreshAfterPlanChange();
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    return false;
  };

  const purchase = async (kind: 'monthly' | 'yearly', pkg: PurchasesPackage) => {
    setBusy(kind);
    setMessage(null);
    try {
      if (!(await buy(pkg))) return;
      setMessage(
        (await waitForActivation())
          ? 'ანგარიში გააქტიურდა!'
          : 'გადახდა მიღებულია. ანგარიში რამდენიმე წუთში გააქტიურდება.',
      );
    } catch {
      setMessage('გადახდა ვერ შესრულდა. სცადეთ თავიდან.');
    } finally {
      setBusy(null);
    }
  };

  const restorePurchases = async () => {
    setBusy('restore');
    setMessage(null);
    try {
      await restore();
      setMessage((await waitForActivation()) ? 'შენაძენი აღდგა.' : 'აქტიური შენაძენი ვერ მოიძებნა.');
    } catch {
      setMessage('აღდგენა ვერ მოხერხდა. სცადეთ თავიდან.');
    } finally {
      setBusy(null);
    }
  };

  if (!offer) {
    return message ? <Text style={styles.message}>{message}</Text> : <ActivityIndicator color={colors.primaryDeep} />;
  }

  const store = Platform.OS === 'ios' ? 'Apple ID' : 'Google Play';

  return (
    <View style={styles.wrap}>
      {!!offer.monthly && (
        <BuyButton
          label="თვიური"
          price={offer.monthly.product.priceString}
          loading={busy === 'monthly'}
          disabled={!!busy}
          onPress={() => void purchase('monthly', offer.monthly!)}
        />
      )}
      {!!offer.yearly && (
        <BuyButton
          label="წლიური"
          price={offer.yearly.product.priceString}
          loading={busy === 'yearly'}
          disabled={!!busy}
          highlight
          onPress={() => void purchase('yearly', offer.yearly!)}
        />
      )}

      {!!message && <Text style={styles.message}>{message}</Text>}

      <Pressable onPress={() => void restorePurchases()} disabled={!!busy} hitSlop={8}>
        <Text style={styles.link}>{busy === 'restore' ? 'მოწმდება…' : 'შენაძენის აღდგენა'}</Text>
      </Pressable>

      <Text style={styles.legal}>
        გადახდა ჩამოიჭრება {store}-დან. გამოწერა ავტომატურად განახლდება პერიოდის ბოლოს, თუ
        მას 24 საათით ადრე არ გააუქმებთ. გაუქმება შეგიძლიათ მაღაზიის ანგარიშის პარამეტრებში.
      </Text>

      <View style={styles.legalLinks}>
        <Text style={styles.legalLink} onPress={() => void Linking.openURL(TERMS_URL)}>
          წესები და პირობები
        </Text>
        <Text style={styles.legalLink} onPress={() => void Linking.openURL(PRIVACY_URL)}>
          კონფიდენციალურობა
        </Text>
      </View>
    </View>
  );
}

function BuyButton({
  label,
  price,
  loading,
  disabled,
  highlight = false,
  onPress,
}: {
  label: string;
  price: string;
  loading: boolean;
  disabled: boolean;
  highlight?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.button, highlight && styles.buttonHighlight, disabled && styles.buttonDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={colors.textPrimary} />
      ) : (
        <Text style={styles.buttonText}>
          {label} — {price}
        </Text>
      )}
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: { gap: spacing.sm, marginTop: spacing.md },
  button: {
    height: 50,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.primaryDeep,
    backgroundColor: colors.surface,
  },
  buttonHighlight: { backgroundColor: colors.primary, borderColor: colors.primary },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { ...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700' },
  message: { ...typography.small, color: colors.textPrimary, textAlign: 'center' },
  link: { ...typography.small, color: colors.primaryDeep, textAlign: 'center', fontWeight: '600' },
  legal: { ...typography.caption, color: colors.textMuted, textAlign: 'center', lineHeight: 17 },
  legalLinks: { flexDirection: 'row', justifyContent: 'center', gap: spacing.lg },
  legalLink: { ...typography.caption, color: colors.textSecondary, textDecorationLine: 'underline' },
}));
