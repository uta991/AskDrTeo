import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, themedStyles } from '@/theme';
import { useThemeMode, type ThemeMode } from '@/theme/mode';

/** დაჭერის რიგი: მუქი → ღია → ავტომატური → მუქი… */
const NEXT: Record<ThemeMode, ThemeMode> = { dark: 'light', light: 'auto', auto: 'dark' };

const LABEL: Record<ThemeMode, string> = {
  dark: 'მუქი თემა',
  light: 'ღია თემა',
  auto: 'ავტომატური თემა',
};

/**
 * თემის ღილაკი — ერთი წრე, დაჭერით რიგრიგობით იცვლება.
 *
 * ხატულა მიმდინარე რეჟიმს აჩვენებს: მთვარე — მუქი, მზე — ღია,
 * „A" — ავტომატური (ტელეფონის პარამეტრით). შესვლის ეკრანზეც დგას,
 * რომ არჩევანი ანგარიშის გარეშეც ხელმისაწვდომი იყოს.
 */
export function ThemeToggle({ size = 40 }: { size?: number }) {
  const mode = useThemeMode((s) => s.mode);
  const setMode = useThemeMode((s) => s.setMode);
  const stroke = colors.textPrimary;

  return (
    <Pressable
      onPress={() => setMode(NEXT[mode])}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${LABEL[mode]} — შეცვლა`}
      style={[styles.button, { width: size, height: size, borderRadius: size / 2 }]}
    >
      {mode === 'auto' ? (
        <Text style={styles.auto}>A</Text>
      ) : (
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
          {mode === 'dark' ? (
            <Path
              d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"
              stroke={stroke}
              strokeWidth={1.9}
              strokeLinejoin="round"
            />
          ) : (
            <>
              <Circle cx={12} cy={12} r={4} stroke={stroke} strokeWidth={1.9} />
              <Path
                d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
                stroke={stroke}
                strokeWidth={1.9}
                strokeLinecap="round"
              />
            </>
          )}
        </Svg>
      )}
    </Pressable>
  );
}

const styles = themedStyles(() =>
  StyleSheet.create({
    button: {
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    auto: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  }),
);
