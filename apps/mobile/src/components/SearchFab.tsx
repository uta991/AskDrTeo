import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/api/client';
import { useTabs } from '@/features/tabs';
import { Icon } from '@/components/ui/Icon';
import { colors, radius, shadows, spacing, typography, themedStyles } from '@/theme';

interface SearchHit {
  kind: 'guide' | 'card' | 'medication' | 'video';
  title: string;
  snippet: string | null;
  /** საიტის გზა — აქ აპის ეკრანად გადაიყვანება */
  href: string;
  section: string | null;
}

/**
 * აპის განყოფილებები — ბაზაში არ ინახება, ამიტომ აქვე იძებნება.
 * `href` საიტის გზაა, რომ ერთმა `open`-მა ორივე ტიპის შედეგი გახსნას.
 */
const SECTIONS: { title: string; href: string; words: string }[] = [
  { title: 'SOS — სასწრაფო დახმარება', href: '/emergency', words: 'sos სასწრაფო გადაუდებელი დახრჩობა კრუნჩხვა 112' },
  { title: 'მედიკამენტი', href: '/medications', words: 'წამალი სიცხე ტემპერატურა სიმპტომი' },
  { title: 'დოზის კალკულატორი', href: '/calculator', words: 'დოზა კალკულატორი წამალი წონა პარაცეტამოლი იბუპროფენი' },
  { title: 'ვაქცინაცია', href: '/vaccinations', words: 'აცრა ვაქცინა კალენდარი' },
  { title: 'ზრდის დღიური', href: '/growth', words: 'ზრდა წონა სიმაღლე პერცენტილი' },
  { title: 'განვითარება', href: '/development', words: 'განვითარება უნარი კითხვარი' },
  { title: 'ვიდეოთეკა', href: '/videos', words: 'ვიდეო ვიდეოგაკვეთილი' },
  { title: 'ონლაინ ვიზიტი ექიმთან', href: '/video-visit', words: 'ვიზიტი ექიმი პედიატრი კონსულტაცია ჯავშანი' },
  { title: 'ახალშობილი', href: '/newborn', words: 'ახალშობილი ჩვილი' },
  { title: 'კვება', href: '/nutrition', words: 'კვება საჭმელი ძუძუ რძე' },
  { title: 'ძილი', href: '/sleep', words: 'ძილი დაძინება' },
  { title: 'პატარა მოგზაური', href: '/travel', words: 'მოგზაურობა მგზავრობა თვითმფრინავი მანქანა' },
  { title: 'პროფილი', href: '/profile', words: 'პროფილი პაროლი ანგარიში ბავშვი' },
  { title: 'პაკეტები და ფასები', href: '/plans', words: 'პაკეტი ფასი გამოწერა გადახდა გააქტიურება' },
];

const KIND_LABEL: Record<SearchHit['kind'] | 'section', string> = {
  section: 'განყოფილება',
  guide: 'გზამკვლევი',
  card: 'სტატია',
  medication: 'მედიკამენტი',
  video: 'ვიდეო',
};

/** ეს ეკრანები ტაბებია და არა ცალკე გვერდი. */
const TAB_ROUTES: Record<string, string> = {
  '/calculator': 'calculator',
  '/development': 'development',
  '/profile': 'profile',
};

const DEBOUNCE_MS = 300;

/** საიტის გზა → აპის ეკრანი. */
function open(href: string) {
  const tab = TAB_ROUTES[href];
  if (tab) {
    useTabs.getState().goTo(tab);
    return;
  }
  // ვიდეოს ცალკე ეკრანი აპში არ აქვს — ვიდეოთეკა იხსნება
  if (href.startsWith('/videos/')) {
    router.push('/videos');
    return;
  }
  if (href.startsWith('/guides/')) {
    router.push({ pathname: '/guides/[slug]', params: { slug: href.slice('/guides/'.length) } });
    return;
  }
  router.push(href as never);
}

/**
 * ძებნის მოლივლივე ღილაკი — მარჯვენა ქვედა კუთხეში, როგორც საიტზე.
 *
 * დაჭერით იხსნება ველი „მოძებნე აპში…" და შედეგები იქვე ჩანს.
 */
export function SearchFab() {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      const result = await api<SearchHit[]>(`/search?q=${encodeURIComponent(q.slice(0, 80))}`).catch(
        () => [] as SearchHit[],
      );
      // ძველი პასუხი ახალს არ უნდა გადაეწეროს
      if (id !== requestId.current) return;
      setHits(result);
      setLoading(false);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  const close = () => setVisible(false);
  const choose = (href: string) => {
    close();
    open(href);
  };

  const q = query.trim().toLowerCase();
  const sections =
    q.length >= 2
      ? SECTIONS.filter((s) => `${s.title} ${s.words}`.toLowerCase().includes(q)).slice(0, 4)
      : [];
  const nothing = q.length >= 2 && !loading && !sections.length && !hits.length;

  return (
    <>
      <Pressable
        onPress={() => setVisible(true)}
        style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="ძებნა აპში"
        hitSlop={6}
      >
        <Icon name="search" size={26} color={colors.primaryDeep} strokeWidth={2.2} />
      </Pressable>

      <Modal visible={visible} animationType="slide" onRequestClose={close}>
        <KeyboardAvoidingView
          style={[styles.sheet, { paddingTop: insets.top + spacing.sm }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.field}>
            <Icon name="search" size={20} color={colors.primaryDeep} strokeWidth={2.2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="მოძებნე აპში…"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              autoFocus
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="დახურვა">
              <Text style={styles.cancel}>დახურვა</Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[styles.results, { paddingBottom: insets.bottom + spacing.xl }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {q.length < 2 && (
              <Text style={styles.hint}>ჩაწერეთ მინიმუმ 2 ასო — მაგალითად „სიცხე" ან „ძილი".</Text>
            )}

            {sections.map((s) => (
              <Result key={s.href} kind={KIND_LABEL.section} title={s.title} onPress={() => choose(s.href)} />
            ))}

            {hits.map((hit, index) => (
              <Result
                key={`${hit.href}-${hit.title}-${index}`}
                kind={`${KIND_LABEL[hit.kind]}${hit.section ? ` · ${hit.section}` : ''}`}
                title={hit.title}
                snippet={hit.snippet}
                onPress={() => choose(hit.href)}
              />
            ))}

            {loading && <ActivityIndicator color={colors.primaryDeep} style={styles.loader} />}
            {nothing && <Text style={styles.hint}>„{query.trim()}" ვერ მოიძებნა.</Text>}
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

function Result({
  kind,
  title,
  snippet,
  onPress,
}: {
  kind: string;
  title: string;
  snippet?: string | null;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.hit, pressed && styles.hitPressed]}>
      <Text style={styles.kind}>{kind}</Text>
      <Text style={styles.title}>{title}</Text>
      {!!snippet && (
        <Text style={styles.snippet} numberOfLines={2}>
          {snippet}
        </Text>
      )}
    </Pressable>
  );
}

const SIZE = 56;

const styles = themedStyles(() => StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.96 }] },
  sheet: { flex: 1, backgroundColor: colors.surface },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.lg,
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.borderFocus,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    paddingVertical: spacing.md,
  },
  cancel: { ...typography.caption, color: colors.primaryDeep, fontWeight: '700' },
  results: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  hit: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    gap: 2,
  },
  hitPressed: { backgroundColor: colors.primarySoft },
  kind: { ...typography.small, color: colors.primaryDeep, fontWeight: '600' },
  title: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  snippet: { ...typography.caption, color: colors.textSecondary },
  hint: { ...typography.caption, color: colors.textSecondary, padding: spacing.md },
  loader: { marginTop: spacing.lg },
}));
