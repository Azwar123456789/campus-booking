import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { colors, spacing } from '@/constants/theme';
import { errorText } from '@/lib/api';
import { type Portal, useSession } from '@/lib/session';

export default function LoginScreen() {
  const { signIn, notice } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portal, setPortal] = useState<Portal>('student');

  async function submit() {
    if (!email.trim() || !password) {
      setError('Skriv din e-mail og adgangskode.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password, portal);
      // No navigation here: the root layout's guard shows the tabs when the session is set.
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View>
          <Text style={styles.school}>CAMPUS KØRESKOLE</Text>
          <Text style={styles.title}>Log ind</Text>
          <Text style={styles.intro}>
            {portal === 'student'
              ? 'Book og følg dine køretimer. Brug det login, du har fået af køreskolen.'
              : 'For kørelærere og administration: dagens lektioner og dine elever.'}
          </Text>
        </View>

        <View style={styles.segment} accessibilityRole="tablist">
          {(['student', 'staff'] as const).map((p) => (
            <Pressable
              key={p}
              accessibilityRole="tab"
              accessibilityState={{ selected: portal === p }}
              onPress={() => {
                setPortal(p);
                setError(null);
              }}
              style={[styles.segmentItem, portal === p && styles.segmentOn]}
            >
              <Text
                style={[
                  styles.segmentText,
                  portal === p && styles.segmentTextOn,
                ]}
              >
                {p === 'student' ? 'Elev' : 'Medarbejder'}
              </Text>
            </Pressable>
          ))}
        </View>

        {notice && <Text style={styles.notice}>{notice}</Text>}

        <View style={styles.form}>
          <Text style={styles.label}>E-mail</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
            placeholder="navn@eksempel.dk"
          />
          <Text style={styles.label}>Adgangskode</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            onSubmitEditing={submit}
          />
          {error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          )}
          <Button title="Log ind" onPress={submit} busy={busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  school: { color: colors.brand, fontWeight: '700', letterSpacing: 1 },
  title: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  intro: { color: colors.muted, fontSize: 15, marginTop: spacing.sm },
  notice: {
    backgroundColor: colors.brandLight,
    color: colors.brand,
    padding: spacing.md,
    borderRadius: 10,
  },
  form: { gap: spacing.xs },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  segmentOn: { backgroundColor: colors.brand },
  segmentText: { color: colors.text, fontWeight: '600', fontSize: 15 },
  segmentTextOn: { color: '#fff' },
  label: { color: colors.text, fontWeight: '600', marginTop: spacing.sm },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: colors.text,
  },
  error: { color: colors.danger, marginTop: spacing.sm },
});
