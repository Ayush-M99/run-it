import { useState } from 'react';
import { Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../lib/auth';
import { palette as P } from '../lib/ui';
import { PrimaryButton, SecondaryButton } from '../lib/ui/components';

export default function SignIn() {
  const { signIn, signUp, signInWithGoogle, startPreview } = useAuth();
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
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={styles.wordmark}>
        Mile<Text style={{ color: P.rose }}>s</Text>
      </Text>
      <Text style={styles.subtitle}>
        {mode === 'in' ? 'Sign in to claim the city' : 'Create your account'}
      </Text>

      {mode === 'up' && (
        <TextInput
          style={styles.input}
          placeholder="Display name"
          placeholderTextColor={P.parchmentMid}
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="none"
        />
      )}
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={P.parchmentMid}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={P.parchmentMid}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
      />

      {err && <Text style={styles.err}>{err}</Text>}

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
  root: { flex: 1, backgroundColor: P.bg, padding: 28, justifyContent: 'center' },
  wordmark: {
    fontFamily: 'SpaceGrotesk-Bold',
    color: P.white,
    fontSize: 52,
    letterSpacing: -1,
    marginBottom: 6,
  },
  subtitle: { fontFamily: 'Inter', color: P.muted, fontSize: 15, marginBottom: 32 },
  input: {
    backgroundColor: P.surface,
    color: P.text,
    borderRadius: 12,
    padding: 15,
    marginBottom: 12,
    fontSize: 16,
    fontFamily: 'Inter',
    borderWidth: 1,
    borderColor: P.line,
  },
  err: { fontFamily: 'Inter', color: P.red, marginBottom: 8, fontSize: 13 },
});
