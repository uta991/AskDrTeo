import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth/auth.store';
import { useLanguage } from '@/i18n';
import { forgetBilling, identifyBilling } from '@/features/billing/billing';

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

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#F7FBFF' },
          animation: 'slide_from_right',
        }}
      />
    </SafeAreaProvider>
  );
}
