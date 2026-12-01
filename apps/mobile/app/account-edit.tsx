import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import { colors, radius, spacing, typography, themedStyles } from '@/theme';
import { api } from '@/api/client';
import { useAuth, type User } from '@/features/auth/auth.store';
import { useChildren } from '@/features/children/children.store';
import { useEntitlements } from '@/features/entitlements/entitlements.store';

const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/**
 * მშობლის საკუთარი მონაცემები: სახელი, ელ. ფოსტა, ტელეფონი, პაროლი.
 *
 * ნომერი ორ ნაბიჯად იცვლება — კოდი ახალ ნომერზე მიდის, რომ არასწორი
 * ან სხვისი ნომერი ვერ მიებას. ფოსტას პაროლით ადასტურებს.
 */
export default function AccountEditScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const user = useAuth((s) => s.user);
  const setUser = (next: User) => useAuth.setState({ user: next });

  return (
    <SkyBackground showDoves={false}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable onPress={() => goBack('/home')} style={styles.back} hitSlop={12}>
            <Icon name="chevron-left" size={26} color={colors.textPrimary} strokeWidth={2.4} />
          </Pressable>
          <Text style={styles.title}>{t('profile', 'editDetails')}</Text>

          {!!user && (
            <>
              <NameCard user={user} onSaved={setUser} />
              <EmailCard user={user} onSaved={setUser} />
              <PhoneCard user={user} onSaved={setUser} />
              <PasswordCard hasPassword={user.hasPassword !== false} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SkyBackground>
  );
}

function Status({ error, notice }: { error: string | null; notice: string | null }) {
  if (error) return <Text style={styles.error}>{error}</Text>;
  if (notice) return <Text style={styles.notice}>{notice}</Text>;
  return null;
}

function NameCard({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const t = useT();
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      onSaved(await api<User>('/auth/me', { method: 'PATCH', body: { firstName: firstName.trim(), lastName: lastName.trim() } }));
      setNotice(t('profile', 'saved'));
    } catch (e) {
      setError(errorText(e, t('common', 'error')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard style={styles.card}>
      <Text style={styles.cardTitle}>{t('profile', 'nameTitle')}</Text>
      <Input icon="user" placeholder={t('profile', 'firstName')} value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
      <Input icon="user" placeholder={t('profile', 'lastName')} value={lastName} onChangeText={setLastName} autoCapitalize="words" />
      <Status error={error} notice={notice} />
      <Button title={t('profile', 'save')} onPress={save} loading={loading} disabled={!firstName.trim() || !lastName.trim()} />
    </AuthCard>
  );
}

function EmailCard({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const t = useT();
  const needsPassword = user.hasPassword !== false;
  const [email, setEmail] = useState(user.email ?? '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      onSaved(
        await api<User>('/auth/change-email', {
          method: 'POST',
          body: { email: email.trim(), currentPassword: password || undefined },
        }),
      );
      setPassword('');
      setNotice(t('profile', 'saved'));
    } catch (e) {
      setError(errorText(e, t('common', 'error')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard style={styles.card}>
      <Text style={styles.cardTitle}>{t('profile', 'emailTitle')}</Text>
      <Input
        icon="mail"
        placeholder={t('profile', 'emailTitle')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      {needsPassword && (
        <Input icon="lock" placeholder={t('profile', 'passwordConfirm')} value={password} onChangeText={setPassword} secure />
      )}
      <Status error={error} notice={notice} />
      <Button
        title={t('profile', 'save')}
        onPress={save}
        loading={loading}
        disabled={!email.trim() || (needsPassword && !password)}
      />
    </AuthCard>
  );
}

function PhoneCard({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const t = useT();
  const [phone, setPhone] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const send = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const result = await api<{ phone: string }>('/auth/change-phone', { method: 'POST', body: { phone } });
      setSentTo(result.phone);
    } catch (e) {
      setError(errorText(e, t('common', 'error')));
    } finally {
      setLoading(false);
    }
  };

  const confirm = async () => {
    setError(null);
    setLoading(true);
    try {
      onSaved(
        await api<User>('/auth/change-phone/confirm', { method: 'POST', body: { phone: sentTo, code } }),
      );
      setSentTo(null);
      setPhone('');
      setCode('');
      setNotice(t('profile', 'saved'));
    } catch (e) {
      setError(errorText(e, t('common', 'error')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard style={styles.card}>
      <Text style={styles.cardTitle}>{t('profile', 'phoneTitle')}</Text>
      <Text style={styles.hint}>
        {t('profile', 'current')} {user.phone ?? '—'}
      </Text>

      {!sentTo ? (
        <>
          <Input icon="phone" placeholder={t('profile', 'newPhone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Status error={error} notice={notice} />
          <Button title={t('profile', 'sendCode')} onPress={send} loading={loading} disabled={!phone.trim()} />
        </>
      ) : (
        <>
          <Text style={styles.hint}>
            {t('profile', 'codeSentTo')} {sentTo}
          </Text>
          <Input
            icon="chat"
            placeholder={t('profile', 'smsCode')}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={8}
          />
          <Status error={error} notice={notice} />
          <Button title={t('profile', 'confirm')} onPress={confirm} loading={loading} disabled={code.length < 4} />
          <Pressable onPress={() => setSentTo(null)} style={styles.secondary} hitSlop={8}>
            <Text style={styles.link}>{t('profile', 'otherNumber')}</Text>
          </Pressable>
        </>
      )}
    </AuthCard>
  );
}

/**
 * პაროლის შეცვლა. სერვერი ამის შემდეგ ყველა სესიას ხურავს — ამიტომ
 * აქაც გამოვდივართ და შესვლის ეკრანზე გადავდივართ.
 */
function PasswordCard({ hasPassword }: { hasPassword: boolean }) {
  const t = useT();
  const logout = useAuth((s) => s.logout);
  const resetChildren = useChildren((s) => s.reset);
  const resetEntitlements = useEntitlements((s) => s.reset);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    if (!PASSWORD_RE.test(next)) return setError(t('profile', 'passwordRule'));
    if (next !== repeat) return setError(t('profile', 'passwordMismatch'));

    setLoading(true);
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: current || undefined, newPassword: next },
      });
      resetChildren();
      resetEntitlements();
      await logout();
      router.replace('/login');
    } catch (e) {
      setError(errorText(e, t('common', 'error')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard style={styles.card}>
      <Text style={styles.cardTitle}>
        {hasPassword ? t('profile', 'passwordTitle') : t('profile', 'setPasswordTitle')}
      </Text>
      {hasPassword ? (
        <Input icon="lock" placeholder={t('profile', 'currentPassword')} value={current} onChangeText={setCurrent} secure />
      ) : (
        <Text style={styles.hint}>{t('profile', 'noPasswordHint')}</Text>
      )}
      <Input icon="lock" placeholder={t('profile', 'newPassword')} value={next} onChangeText={setNext} secure />
      <Input icon="lock" placeholder={t('profile', 'repeatPassword')} value={repeat} onChangeText={setRepeat} secure />
      <Text style={styles.hint}>{t('profile', 'passwordRule')}</Text>
      <Status error={error} notice={null} />
      <Button
        title={t('profile', 'save')}
        onPress={save}
        loading={loading}
        disabled={!next || !repeat || (hasPassword && !current)}
      />
    </AuthCard>
  );
}

const styles = themedStyles(() =>
  StyleSheet.create({
    flex: { flex: 1 },
    scroll: { paddingHorizontal: spacing.xl },
    back: { alignSelf: 'flex-start', paddingVertical: spacing.lg },
    title: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.lg },
    card: { marginBottom: spacing.lg },
    cardTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.md },
    hint: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.sm },
    error: { ...typography.small, color: colors.danger, marginBottom: spacing.sm },
    notice: {
      ...typography.small,
      color: colors.textPrimary,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.md,
      padding: spacing.sm,
      marginBottom: spacing.sm,
    },
    secondary: { alignSelf: 'center', marginTop: spacing.md },
    link: { ...typography.caption, color: colors.primaryDeep, fontWeight: '700' },
  }),
);
