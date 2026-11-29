import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SkyBackground } from '@/components/SkyBackground';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { goBack } from '@/navigation/goBack';
import { useTabs } from '@/features/tabs';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';

/** ერთი ტექსტი ყველგან — საიტზეც ზუსტად ესაა (LockedNotice). */
export const LOCKED_MESSAGE =
  'თქვენ არ გაქვთ გააქტიურებული ანგარიში, გთხოვთ გაააქტიუროთ პროფილიდან';

/**
 * დახურული განყოფილება გადაუხდელი მშობლისთვის.
 *
 * აპში ყიდვის ღილაკი განზრახ არ არის — Apple და Google აპის შიგნით
 * ციფრული შიგთავსის გაყიდვას მხოლოდ საკუთარი გადახდით უშვებენ.
 * ღილაკი პროფილზე გადაჰყავს, სადაც ანგარიშის მდგომარეობა ჩანს.
 *
 * `asTab` — მთავარი ეკრანის ტაბებისთვის (კალკულატორი, განვითარება):
 * იქ „უკან" ღილაკი არ არსებობს.
 */
export function LockedScreen({
  title,
  asTab = false,
  message = LOCKED_MESSAGE,
}: {
  title: string;
  asTab?: boolean;
  /** ფასიანი guide-ისთვის სხვა ტექსტია — ის პაკეტით არ იხსნება */
  message?: string;
}) {
  const goToTab = useTabs((state) => state.goTo);

  const openProfile = () => {
    goToTab('profile');
    if (!asTab) router.dismissTo('/home');
  };

  return (
    <SkyBackground showDoves={false}>
      <ScreenHeader title={title} onBack={asTab ? undefined : goBack} />

      <View style={styles.wrap}>
        <View style={styles.icon}>
          <Icon name="lock" size={22} color={colors.primaryDeep} strokeWidth={2} />
        </View>
        <Text style={styles.text}>{message}</Text>
        <Button title="პროფილში გადასვლა" onPress={openProfile} />
      </View>
    </SkyBackground>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  icon: {
    width: 52,
    height: 52,
    borderRadius: radius.pill ?? 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  text: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    textAlign: 'center',
    lineHeight: 24,
  },
}));
