import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DrinkIcon } from '@/components/DrinkIcon';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';

export function AuthScreen() {
  const { colors } = useAppTheme();
  const { signIn, signUp, enterDemoMode, isConfigured } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
      } else {
        if (!username.trim()) {
          setError('Pick a username.');
          return;
        }
        const res = await signUp(email, password, username, displayName);
        if (res.error) {
          setError(res.error);
        } else {
          setInfo('Account created! Check your email if confirmation is enabled, or sign in.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.inner}
      >
        <View style={styles.brand}>
          <View style={[styles.logoBox, { backgroundColor: colors.accentSoft }]}>
            <DrinkIcon
              icon="soju"
              liquidColor={colors.accent}
              strokeColor={colors.text}
              size={38}
            />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>jjan</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Clean drink check-ins with your friends.
          </Text>
        </View>

        {!isConfigured && (
          <View
            style={[
              styles.setupBanner,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            <Text style={[styles.setupTitle, { color: colors.text }]}>
              Supabase keys not set yet
            </Text>
            <Text style={[styles.setupDesc, { color: colors.textSecondary }]}>
              Add your keys to .env to enable live accounts, or preview the app right now in Demo Mode.
            </Text>
          </View>
        )}

        <View style={styles.form}>
          {mode === 'signup' && (
            <>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="Username (e.g. minji)"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Display name"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </>
          )}

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />

          {error ? <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text> : null}
          {info ? <Text style={[styles.infoText, { color: colors.success }]}>{info}</Text> : null}

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.accentText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: colors.accentText }]}>
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
              setError(null);
              setInfo(null);
            }}
            style={styles.switchBtn}
          >
            <Text style={[styles.switchText, { color: colors.textSecondary }]}>
              {mode === 'signin'
                ? "Don't have an account? Sign up"
                : 'Already have an account? Sign in'}
            </Text>
          </Pressable>

          <Pressable
            onPress={enterDemoMode}
            style={[
              styles.demoBtn,
              { borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          >
            <Text style={[styles.demoBtnText, { color: colors.text }]}>
              Preview in Demo Mode
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  inner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 24,
  },
  brand: {
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
  },
  setupBanner: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  setupTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  setupDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  form: {
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },
  infoText: {
    fontSize: 13,
    fontWeight: '500',
  },
  primaryBtn: {
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  switchBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchText: {
    fontSize: 14,
    fontWeight: '500',
  },
  demoBtn: {
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  demoBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
