import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View, type ViewStyle } from 'react-native';
import { api } from '@/api/client';
import { useAuth } from '@/features/auth/auth.store';
import { useT } from '@/i18n';
import { colors, spacing, typography, themedStyles } from '@/theme';

/**
 * სიახლეები და მილოცვები SMS-ით — ჩართვა/გამორთვა.
 *
 * მონიშვნა მაშინვე ჩანს; სერვერმა თუ ვერ შეინახა, უკან ბრუნდება.
 */
export function ConsentSwitch({ style }: { style?: ViewStyle }) {
  const t = useT();
  const initial = useAuth((s) => s.user?.marketingConsent ?? false);
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = async (next: boolean) => {
    setOn(next);
    setBusy(true);
    try {
      await api('/account/marketing-consent', { method: 'PATCH', body: { consent: next } });
      useAuth.setState((s) => ({ user: s.user ? { ...s.user, marketingConsent: next } : s.user }));
    } catch {
      setOn(!next);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Pressable onPress={() => !busy && void toggle(!on)} style={[styles.row, style]}>
      <Text style={styles.text}>{t('auth', 'marketingConsent')}</Text>
      <View pointerEvents="none">
        <Switch
          value={on}
          disabled={busy}
          trackColor={{ true: colors.primary, false: colors.border }}
          ios_backgroundColor={colors.border}
        />
      </View>
    </Pressable>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { ...typography.caption, color: colors.textPrimary, flex: 1 },
}));
