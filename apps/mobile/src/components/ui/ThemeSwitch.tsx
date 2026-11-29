import React from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors, radius, typography, themedStyles } from '@/theme';
import { useThemeMode, type ThemeMode } from '@/theme/mode';
import { useT } from '@/i18n';

/**
 * თემის გადამრთველი: მუქი | ღია | ავტომატური.
 *
 * „ავტომატური" ტელეფონის პარამეტრს მიჰყვება — iPhone-ზე და Android-ზე
 * მუქი რეჟიმის ჩართვისას აპიც მუქდება.
 */
export function ThemeSwitch({ style }: { style?: ViewStyle }) {
  const t = useT();
  const mode = useThemeMode((s) => s.mode);
  const setMode = useThemeMode((s) => s.setMode);

  const options: { value: ThemeMode; label: string }[] = [
    { value: 'dark', label: t('profile', 'themeDark') },
    { value: 'light', label: t('profile', 'themeLight') },
    { value: 'auto', label: t('profile', 'themeAuto') },
  ];

  return (
    <View style={[styles.wrapper, style]}>
      {options.map(({ value, label }) => {
        const active = value === mode;
        return (
          <Pressable
            key={value}
            onPress={() => setMode(value)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.item, active && styles.itemActive]}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themedStyles(() =>
  StyleSheet.create({
    wrapper: {
      flexDirection: 'row',
      alignSelf: 'flex-start',
      padding: 3,
      gap: 3,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    item: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill },
    itemActive: { backgroundColor: colors.primary },
    label: { ...typography.small, color: colors.textSecondary, fontWeight: '600' },
    labelActive: { color: colors.textOnPrimary },
  }),
);
