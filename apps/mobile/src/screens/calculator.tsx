import React, { useEffect, useMemo, useState } from 'react';
import { LockedScreen } from '@/components/LockedScreen';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SkyBackground } from '@/components/SkyBackground';
import { ScreenHeader } from '@/components/ScreenHeader';
import { AuthCard } from '@/components/AuthCard';
import { Icon } from '@/components/ui/Icon';
import { NumberPad } from '@/components/NumberPad';
import { SelectSheet } from '@/components/SelectSheet';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';
import { router } from 'expo-router';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/auth.store';
import { useEntitlements } from '@/features/entitlements/entitlements.store';
import { useMedications } from '@/features/medications/medications.store';
import {
  calculateDose,
  checkCalculatorInput,
  DEFAULT_CALCULATOR_TEXTS,
  isLiquid,
  searchMedications,
} from '@/features/medications/dose';

/** წლები და თვეები ერთ რიცხვში — ცნობარი თვეებში ითვლის. */
function toMonths(years: string, months: string): number {
  return (Number(years) || 0) * 12 + (Number(months) || 0);
}

export function CalculatorTab() {

  const { medications, loading, load } = useMedications();

  // კალკულატორი ფასიან პაკეტშია; პერსონალს გამოწერა არ სჭირდება
  const role = useAuth((state) => state.user?.role);
  const isStaff = !!role && role !== 'PARENT';
  const allowed = useEntitlements((state) => state.can('dose_calculator')) || isStaff;

  const [slug, setSlug] = useState<string | null>(null);
  const [weight, setWeight] = useState('');
  const [years, setYears] = useState('');
  const [months, setMonths] = useState('');
  const [concIndex, setConcIndex] = useState(0);

  // რომელი ველი იმართება ციფრების კლავიატურით
  const [editing, setEditing] = useState<'weight' | 'years' | 'months' | null>(null);
  const [picking, setPicking] = useState<'medication' | 'concentration' | null>(null);

  useEffect(() => {
    if (allowed) void load().catch(() => undefined);
  }, [allowed, load]);

  const medication = medications.find((m) => m.slug === slug) ?? medications[0];

  const result = useMemo(() => {
    if (!medication) return null;

    const kg = Number(weight.replace(',', '.'));
    if (!kg || kg <= 0) return null;

    return calculateDose(
      medication,
      kg,
      toMonths(years, months),
      medication.concentrations[concIndex],
    );
  }, [medication, weight, years, months, concIndex]);

  // შედეგი მხოლოდ „გამოთვლაზე" ჩანს; ველის შეცვლისას ქრება
  const inputsKey = `${medication?.slug}|${weight}|${years}|${months}|${concIndex}`;
  const [calculatedFor, setCalculatedFor] = useState<string | null>(null);
  // შეცდომაც მხოლოდ იმ მონაცემებზე ჩანს, რაზეც „გამოთვლას" დააჭირეს
  const [checked, setChecked] = useState<{ key: string; error: string | null } | null>(null);
  const inputError = checked?.key === inputsKey ? checked.error : null;
  const shown = calculatedFor === inputsKey ? result : null;

  const blocked = shown && 'blocked' in shown ? shown.blocked : null;
  const dose = shown && !('blocked' in shown) ? shown : null;

  const range = (min: number, max: number, unit: string) =>
    min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`;

  if (!allowed) {
    return <LockedScreen title="დოზის კალკულატორი" asTab />;
  }

  return (
    <SkyBackground showDoves={false}>
      <ScreenHeader title="დოზის კალკულატორი" tone="slate" icon="syrup" />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: spacing.lg, paddingBottom: spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {loading && !medications.length && <ActivityIndicator color={colors.primary} />}

        {!loading && !medications.length && (
          <Text style={styles.empty}>ცნობარი ჯერ ცარიელია.</Text>
        )}

        {!!medication && (
          <>
            <AuthCard style={styles.card}>
              <SelectField
                label="წამალი"
                value={medication.name}
                onPress={() => setPicking('medication')}
              />
              <Text style={styles.hint}>{DEFAULT_CALCULATOR_TEXTS.brandHint}</Text>

              <NumberField
                label="ბავშვის წონა"
                value={weight}
                suffix="კგ"
                onPress={() => setEditing('weight')}
              />

              <View style={styles.row}>
                <View style={styles.rowItem}>
                  <NumberField
                    label="ასაკი — წელი"
                    value={years}
                    onPress={() => setEditing('years')}
                  />
                </View>
                <View style={styles.rowItem}>
                  <NumberField
                    label="თვე"
                    value={months}
                    onPress={() => setEditing('months')}
                  />
                </View>
              </View>

              <SelectField
                label="ფორმა და კონცენტრაცია"
                value={medication.concentrations[concIndex]?.label ?? '—'}
                onPress={() => setPicking('concentration')}
              />
              <Text style={styles.hint}>
                შეამოწმეთ შეფუთვაზე — დოზა სწორედ ამაზეა დამოკიდებული.
              </Text>
              <Button
                title={DEFAULT_CALCULATOR_TEXTS.calculateButton}
                onPress={() => {
                  setEditing(null);
                  const problem = checkCalculatorInput(
                    Number(weight.replace(',', '.')),
                    toMonths(years, months),
                  );
                  setChecked({ key: inputsKey, error: problem });
                  setCalculatedFor(problem ? null : inputsKey);
                }}
                style={{ marginTop: spacing.md }}
              />
            </AuthCard>

            {/* ── შედეგი ─────────────────────────────────────── */}
            <AuthCard style={styles.card}>
              {!shown && !inputError && (
                <Text style={styles.empty}>{DEFAULT_CALCULATOR_TEXTS.emptyPrompt}</Text>
              )}
              {!shown && !!inputError && <Text style={styles.blocked}>{inputError}</Text>}

              {!!blocked && <Text style={styles.blocked}>{blocked}</Text>}

              {!!dose && (
                <>
                  <Text style={styles.doseLabel}>ერთჯერადი დოზა</Text>
                  {!isLiquid(medication.concentrations[concIndex]) ? (
                    // აბი / სანთელი — მლ აქ არაფერს ნიშნავს
                    <>
                      <Text style={styles.doseMl}>
                        {range(dose.singleMgMin, dose.singleMgMax, 'მგ')}
                      </Text>
                      <Text style={styles.doseMg}>{medication.concentrations[concIndex]?.label}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.doseMl}>
                        {range(dose.singleMlMin ?? 0, dose.singleMlMax ?? 0, 'მლ')}
                      </Text>
                      <Text style={styles.doseMg}>
                        {range(dose.singleMgMin, dose.singleMgMax, 'მგ')}
                      </Text>
                    </>
                  )}

                  <View style={styles.facts}>
                    <Fact
                      label="მიღების ინტერვალი"
                      value={
                        medication.intervalHoursMin === medication.intervalHoursMax
                          ? `${medication.intervalHoursMin} საათში ერთხელ`
                          : `${medication.intervalHoursMin}–${medication.intervalHoursMax} საათში ერთხელ`
                      }
                    />
                    <Fact
                      label="დღეში მაქსიმუმ"
                      value={`${dose.dosesPerDayText} მიღება · ${dose.dailyMaxMg} მგ`}
                    />
                    {!!dose.bandLabel && (
                      <Fact label="ასაკობრივი საფეხური" value={dose.bandLabel} />
                    )}
                  </View>

                  {dose.warnings.map((warning) => (
                    <Text key={warning} style={styles.warning}>
                      {warning}
                    </Text>
                  ))}
                </>
              )}

              {!!medication.note && <Text style={styles.note}>{medication.note}</Text>}

              <Text style={styles.disclaimer}>
                გამოთვლა საორიენტაციოა და ექიმის დანიშნულებას არ ცვლის. ზუსტი დოზა
                დიაგნოზზე, თანმხლებ დაავადებებსა და სხვა მედიკამენტებზეა დამოკიდებული.
              </Text>
            </AuthCard>
          </>
        )}
      </ScrollView>

      <NumberPad
        visible={editing !== null}
        label={
          editing === 'weight' ? 'ბავშვის წონა' : editing === 'years' ? 'ასაკი — წელი' : 'ასაკი — თვე'
        }
        value={editing === 'weight' ? weight : editing === 'years' ? years : months}
        allowDecimal={editing === 'weight'}
        suffix={editing === 'weight' ? 'კგ' : undefined}
        onChange={(next) => {
          if (editing === 'weight') setWeight(next);
          else if (editing === 'years') setYears(next);
          else setMonths(next);
        }}
        onClose={() => setEditing(null)}
      />

      <SelectSheet
        visible={picking === 'medication'}
        title="აირჩიეთ წამალი"
        searchPlaceholder="ჩაწერეთ წამლის სახელი"
        alwaysSearch
        search={(options, query) =>
          searchMedications(
            options.map((o) => ({ ...o, name: o.label, slug: o.key })),
            query,
          )
        }
        selectedKey={medication?.slug}
        options={medications.map((med) => ({
          key: med.slug,
          label: med.name,
          detail:
            med.dosingType === 'PER_KG'
              ? `${med.mgPerKgMin}–${med.mgPerKgMax} მგ/კგ`
              : 'დოზა ასაკის მიხედვით',
        }))}
        onSelect={(key) => {
          setSlug(key);
          setConcIndex(0);
        }}
        onClose={() => setPicking(null)}
      />

      <SelectSheet
        visible={picking === 'concentration'}
        title="პრეპარატის კონცენტრაცია"
        selectedKey={String(concIndex)}
        options={(medication?.concentrations ?? []).map((c, index) => ({
          key: String(index),
          label: c.label,
        }))}
        onSelect={(key) => setConcIndex(Number(key))}
        onClose={() => setPicking(null)}
      />
    </SkyBackground>
  );
}

/** ასარჩევი ველი — პანელს ხსნის, თავად არაფერს წერს. */
function SelectField({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.numberField}>
      <Text style={styles.numberLabel}>{label}</Text>
      <View style={styles.selectRow}>
        <Text style={styles.selectValue} numberOfLines={1}>
          {value}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

/** ველი, რომელიც სისტემურ კლავიატურას არ ხსნის — მხოლოდ ჩვენსას. */
function NumberField({
  label,
  value,
  suffix,
  onPress,
}: {
  label: string;
  value: string;
  suffix?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.numberField}>
      <Text style={styles.numberLabel}>{label}</Text>
      <View style={styles.numberValueRow}>
        <Text style={[styles.numberValue, !value && styles.numberPlaceholder]}>
          {value || '—'}
        </Text>
        {!!suffix && !!value && <Text style={styles.numberSuffix}>{suffix}</Text>}
      </View>
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  locked: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.sm },
  lockIcon: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedTitle: { ...typography.h2, color: colors.textPrimary },
  lockedText: { ...typography.small, color: colors.textSecondary, lineHeight: 19 },
  content: { flexGrow: 1, paddingHorizontal: spacing.xl },
  title: { ...typography.h2, color: colors.textPrimary },
  subtitle: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.md },
  card: { marginBottom: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  rowItem: { flex: 1 },
  hint: { ...typography.small, color: colors.textMuted },
  empty: { ...typography.small, color: colors.textMuted, textAlign: 'center' },
  doseLabel: { ...typography.small, color: colors.textSecondary, textAlign: 'center' },
  doseMl: {
    ...typography.h1,
    color: colors.primaryDeep,
    textAlign: 'center',
  },
  doseMg: { ...typography.small, color: colors.textMuted, textAlign: 'center' },
  facts: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  fact: {},
  factLabel: { ...typography.small, color: colors.textMuted, fontSize: 11 },
  factValue: { ...typography.small, color: colors.textPrimary, fontWeight: '600' },
  // შეზღუდვა თვალში უნდა მოხვდეს — უსაფრთხოების ინფორმაციაა
  blocked: {
    ...typography.small,
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.lg,
    padding: spacing.md,
    textAlign: 'center',
    fontWeight: '600',
  },
  warning: {
    ...typography.small,
    color: colors.primaryDeep,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
  note: { ...typography.small, color: colors.textSecondary, marginTop: spacing.sm },
  disclaimer: {
    ...typography.small,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  numberField: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  numberLabel: { ...typography.small, color: colors.textMuted, fontSize: 11 },
  numberValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  numberValue: { ...typography.h3, color: colors.textPrimary },
  numberPlaceholder: { color: colors.textMuted },
  numberSuffix: { ...typography.small, color: colors.textSecondary },
  selectRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  selectValue: { ...typography.bodyMedium, color: colors.textPrimary, flex: 1 },
}));