import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/auth.store';
import { useLanguage } from '@/i18n';
import { forgetBilling, identifyBilling } from '@/features/billing/billing';
import { useThemeMode } from '@/theme/mode';
import { colors } from '@/theme';
import { useTabs } from '@/features/tabs';
import { refreshAfterPlanChange } from '@/features/entitlements/refreshAfterPlanChange';

export default function RootLayout() {
  const restore = useAuth((s) => s.restore);
  const restoreLanguage = useLanguage((s) => s.restore);

  useEffect(() => {
    void restore();
    void restoreLanguage();
  }, [restore, restoreLanguage]);

  // მაღაზიის ყიდვა ჩვენს მომხმარებელს უნდა მიეწეროს — RevenueCat-ს
  // ჩვენი user.id გადაეცემა. პერსონალი არაფერს ყიდულობს.
  const userId = useAuth((s) => (s.user?.role === 'PARENT' ? s.user.id : null));

  useEffect(() => {
    if (userId) void identifyBilling(userId).catch(() => undefined);
    else void forgetBilling();
  }, [userId]);

  // აპში დაბრუნებისას უფლებები თავიდან — ანგარიში შეიძლება საიტზე
  // გააქტიურდა (პრომო კოდი, გადახდა) ან ვადა გაუვიდა, აპი კი ძველს აჩვენებდა.
  useEffect(() => {
    if (!userId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshAfterPlanChange();
    });
    return () => subscription.remove();
  }, [userId]);

  // თემის შეცვლისას ფერები ადგილზე იცვლება (applyPalette), ეკრანებმა
  // კი თავიდან უნდა დაიხატონ — Stack-ს ახალ key-ს ვაძლევთ. გადამრთველი
  // პროფილშია, ამიტომ თავიდან დახატვისას იქვე ვბრუნდებით.
  const scheme = useThemeMode((s) => s.scheme);
  const version = useThemeMode((s) => s.version);

  useEffect(() => {
    if (version > 0) useTabs.getState().goTo('profile');
  }, [version]);

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        key={version}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.skyTop },
          animation: 'slide_from_right',
        }}
      />
    </SafeAreaProvider>
  );
}
