import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { goBack } from '@/navigation/goBack';
import { SkyBackground } from '@/components/SkyBackground';
import { AuthCard } from '@/components/AuthCard';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Icon } from '@/components/ui/Icon';
import { useT } from '@/i18n';
import { colors, radius, shadows, spacing, typography, themedStyles } from '@/theme';
import { useAuth } from '@/features/auth/auth.store';

const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const RESEND_SECONDS = 60;

/**
 * პაროლის აღდგენა ერთ ეკრანზე, ორ ნაბიჯად: ჯერ ფოსტა ან ნომერი,
 * მერე SMS კოდი და ახალი პაროლი. მეორე ნაბიჯზე სერვერს იგივე
 * ფოსტა/ნომერი მიდის — ის თავად პოულობს ანგარიშის ნომერს.
 */
export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const forgotPassword = useAuth((s) => s.forgotPassword);
  const resetPassword = useAuth((s) => s.resetPassword);

  const [identifier, setIdentifier] = useState('');
  const [step, setStep] = useState<'ask' | 'code' | 'done'>('ask');
  const [destination, setDestination] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    if (!identifier.trim()) {
      setErrors({ identifier: t('auth', 'errIdentifier') });
      return;
    }

    setLoading(true);
    setErrors({});
    try {
      const result = await forgotPassword(identifier.trim());
      setDestination(result.destination);
      setStep('code');
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setErrors({ identifier: e instanceof Error ? e.message : t('common', 'error') });
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    const next: Record<string, string> = {};
    if (code.replace(/\D/g, '').length < 4) next.code = t('auth', 'enterFullCode');
    if (!PASSWORD_RE.test(password)) next.password = t('auth', 'errPassword');
    if (password !== confirm) next.confirm = t('auth', 'errPasswordMatch');
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await resetPassword(identifier.trim(), code.replace(/\D/g, ''), password);
      setStep('done');
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : t('common', 'error') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <SkyBackground>
      <KeyboardAvoidingView
        style={[styles.flex, { paddingTop: insets.top + spacing.sm }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable onPress={() => goBack()} style={styles.back} hitSlop={12}>
          <Icon name="chevron-left" size={26} color={colors.textPrimary} strokeWidth={2.4} />
        </Pressable>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.badge}>
              <Icon name="lock" size={32} color={colors.primaryDeep} strokeWidth={2} />
            </View>
            <Text style={styles.title}>{t('auth', 'resetTitle')}</Text>
            {step === 'ask' && (
              <Text style={styles.subtitle}>{t('auth', 'resetSubtitle')}</Text>
            )}
          </View>

          <AuthCard>
            {step === 'done' && (
              <>
                <Text style={styles.success}>{t('auth', 'resetDone')}</Text>
                <Button
                  title={t('auth', 'signIn')}
                  onPress={() => router.replace('/login')}
                  showArrow
                />
              </>
            )}

            {step === 'code' && (
              <>
                <Text style={styles.success}>
                  {t('auth', 'codeSent')}
                  {destination ? (
                    <>
                      {'\n'}
                      <Text style={styles.destination}>
                        {t('auth', 'resetOnNumber', { number: destination })}
                      </Text>
                    </>
                  ) : null}
                </Text>

                <Input
                  icon="chat"
                  placeholder={t('auth', 'resetCode')}
                  value={code}
                  onChangeText={setCode}
                  error={errors.code}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  maxLength={8}
                />
                <Input
                  icon="lock"
                  placeholder={t('auth', 'resetNewPassword')}
                  value={password}
                  onChangeText={setPassword}
                  error={errors.password}
                  secure
                  autoCapitalize="none"
                  textContentType="newPassword"
                />
                <Input
                  icon="lock"
                  placeholder={t('auth', 'resetRepeatPassword')}
                  value={confirm}
                  onChangeText={setConfirm}
                  error={errors.confirm}
                  secure
                  autoCapitalize="none"
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={save}
                />

                {!!errors.form && <Text style={styles.formError}>{errors.form}</Text>}

                <Button
                  title={t('auth', 'resetSave')}
                  onPress={save}
                  loading={loading}
                  showArrow
                  style={styles.submit}
                />

                <Pressable
                  onPress={sendCode}
                  disabled={loading || cooldown > 0}
                  hitSlop={8}
                  style={styles.secondary}
                >
                  <Text style={[styles.link, cooldown > 0 && styles.linkDisabled]}>
                    {cooldown > 0
                      ? t('auth', 'resendIn', { seconds: cooldown })
                      : t('auth', 'resend')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setStep('ask');
                    setErrors({});
                  }}
                  hitSlop={8}
                  style={styles.secondary}
                >
                  <Text style={styles.link}>{t('auth', 'resetOtherIdentifier')}</Text>
                </Pressable>
              </>
            )}

            {step === 'ask' && (
              <>
                <Input
                  icon="user"
                  placeholder={t('auth', 'identifier')}
                  value={identifier}
                  onChangeText={setIdentifier}
                  error={errors.identifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  returnKeyType="send"
                  onSubmitEditing={sendCode}
                />
                <Button
                  title={t('auth', 'sendCode')}
                  onPress={sendCode}
                  loading={loading}
                  showArrow
                  style={styles.submit}
                />
              </>
            )}

            {step !== 'done' && (
              <View style={styles.footer}>
                <Text style={styles.footerText}>{t('auth', 'rememberedPassword')}</Text>
                <Pressable onPress={() => router.replace('/login')} hitSlop={8}>
                  <Text style={styles.link}>{t('auth', 'signIn')}</Text>
                </Pressable>
              </View>
            )}
          </AuthCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SkyBackground>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  flex: { flex: 1 },
  back: { alignSelf: 'flex-start', padding: spacing.lg },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxl },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  badge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  title: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.lg },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  success: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  destination: { color: colors.textPrimary, fontWeight: '600' },
  submit: { marginTop: spacing.sm },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  footerText: { ...typography.caption, color: colors.textSecondary },
  link: { ...typography.caption, color: colors.primaryDeep, fontWeight: '700' },
  linkDisabled: { color: colors.textMuted },
  secondary: { alignSelf: 'center', marginTop: spacing.md },
  formError: {
    ...typography.small,
    color: colors.danger,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
}));
