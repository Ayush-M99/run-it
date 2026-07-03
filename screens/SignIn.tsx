import { useState } from 'react';
import { Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { PrimaryButton, SecondaryButton, TextField } from '../lib/ui/components';

export default function SignIn() {
  const { signIn, signUp, signInWithGoogle, startPreview } = useAuth();
  // Themed (not the static dark palette): SignIn renders after sign-out too,
  // and must follow the user's chosen light/dark mode like every other screen.
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setErr(null);
    const result =
      mode === 'in'
        ? await signIn(email, password)
        : await signUp(email, password, displayName || email.split('@')[0]);
    if (result.error) setErr(result.error);
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        {
          backgroundColor: palette.bg,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={[styles.wordmark, { color: palette.text }]}>
        Mile<Text style={{ color: palette.rose }}>s</Text>
      </Text>
      <Text style={[styles.subtitle, { color: palette.muted }]}>
        {mode === 'in' ? 'Sign in to claim the city' : 'Create your account'}
      </Text>

      {mode === 'up' && (
        <TextField
          placeholder="Display name"
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="none"
        />
      )}
      <TextField
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <TextField
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
      />

      {err && <Text style={[styles.err, { color: palette.red }]}>{err}</Text>}

      <PrimaryButton
        label={mode === 'in' ? 'Sign in' : 'Sign up'}
        onPress={submit}
        loading={busy}
        style={{ marginTop: 8, marginBottom: 10 }}
      />

      <SecondaryButton label="Continue with Google" onPress={() => signInWithGoogle()} />

      <SecondaryButton
        label={mode === 'in' ? 'New here? Create account' : 'Have account? Sign in'}
        onPress={() => setMode(mode === 'in' ? 'up' : 'in')}
        style={{ marginTop: 10 }}
      />

      {Platform.OS === 'web' && (
        <SecondaryButton label="Preview app UI" onPress={startPreview} style={{ marginTop: 10 }} />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, justifyContent: 'center' },
  wordmark: {
    fontFamily: 'SpaceGrotesk-Bold',
    fontSize: 52,
    letterSpacing: -1,
    marginBottom: 4,
  },
  subtitle: { fontFamily: 'Inter', fontSize: 15, marginBottom: 32 },
  err: { fontFamily: 'Inter', marginBottom: 8, fontSize: 13 },
});
