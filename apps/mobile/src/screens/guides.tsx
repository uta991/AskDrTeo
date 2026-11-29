import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SkyBackground } from '@/components/SkyBackground';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AuthCard } from '@/components/AuthCard';
import { Icon, type IconName } from '@/components/ui/Icon';
import { goBack } from '@/navigation/goBack';
import { api } from '@/api/client';
import { colors, spacing, typography, themedStyles } from '@/theme';

interface GuideSummary {
  slug: string;
  title: string;
  intro: string;
  icon: IconName;
  accentColor: string;
  priceMinor: number | null;
  price: string | null;
  owned: boolean;
}

/** ძველ guide-ებს საკუთარი ეკრანი აქვთ; ადმინის შექმნილს — /guides/<slug>. */
const OWN_ROUTES = ['emergency', 'medications', 'newborn', 'nutrition', 'sleep', 'travel'];

/**
 * ყველა გამოქვეყნებული გზამკვლევი.
 *
 * ადმინის დამატებული guide აქ თავისით ჩნდება — აპის განახლება არ
 * სჭირდება, სია სერვერიდან მოდის.
 */
export default function GuidesScreen() {
  const [guides, setGuides] = useState<GuideSummary[] | null>(null);

  useEffect(() => {
    void api<GuideSummary[]>('/guides')
      .then(setGuides)
      .catch(() => setGuides([]));
  }, []);

  const open = (slug: string) =>
    router.push((OWN_ROUTES.includes(slug) ? `/${slug}` : `/guides/${slug}`) as '/guides');

  return (
    <SkyBackground showDoves={false}>
      <ScreenHeader title="გზამკვლევები" onBack={goBack} />

      {!guides ? (
        <ActivityIndicator color={colors.primaryDeep} style={styles.loader} />
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {guides.map((guide) => (
            <Pressable key={guide.slug} onPress={() => open(guide.slug)}>
              <AuthCard style={styles.card}>
                <View style={styles.row}>
                  <Icon name={guide.icon} size={26} color={guide.accentColor} strokeWidth={1.9} />
                  <View style={styles.text}>
                    <Text style={[styles.title, { color: guide.accentColor }]}>{guide.title}</Text>
                    <Text style={styles.intro} numberOfLines={2}>
                      {guide.intro}
                    </Text>
                    {guide.priceMinor !== null && (
                      <Text style={styles.price}>{guide.owned ? 'ნაყიდია' : guide.price}</Text>
                    )}
                  </View>
                  <Icon name="chevron-right" size={16} color={colors.textMuted} />
                </View>
              </AuthCard>
            </Pressable>
          ))}

          {!guides.length && <Text style={styles.intro}>გზამკვლევები ჯერ არ არის.</Text>}
        </ScrollView>
      )}
    </SkyBackground>
  );
}

const styles = themedStyles(() =>
  StyleSheet.create({
    loader: { marginTop: spacing.xxl },
    content: { padding: spacing.xl, gap: spacing.md },
    card: { paddingVertical: spacing.lg },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    text: { flex: 1, gap: 2 },
    title: { ...typography.bodyMedium },
    intro: { ...typography.small, color: colors.textSecondary },
    price: { ...typography.small, color: colors.primaryDeep, fontWeight: '700', marginTop: 2 },
  }),
);
