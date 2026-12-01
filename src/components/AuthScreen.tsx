import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { DrinkIcon } from '@/components/DrinkIcon';
import { OAuthProvider, useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';

function AppleLogo({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill={color}>
      <Path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </Svg>
  );
}

function GoogleLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </Svg>
  );
}

export function AuthScreen() {
  const { colors, isDark } = useAppTheme();
  const { signIn, signUp, signInWithOAuth, enterDemoMode, isConfigured } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<OAuthProvider | null>(null);

  const handleOAuth = async (provider: OAuthProvider) => {
    setError(null);
    setInfo(null);
    setOauthLoading(provider);
    try {
      const res = await signInWithOAuth(provider);
      if (res.error) setError(res.error);
    } finally {
      setOauthLoading(null);
    }
  };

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
          setInfo(
            'Account created! Check your email if confirmation is enabled, or sign in.'
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const appleBg = isDark ? '#FFFFFF' : '#111113';
  const appleText = isDark ? '#09090B' : '#FFFFFF';

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.inner}
          keyboardShouldPersistTaps="handled"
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

          {/* Social Sign-In */}
          <View style={styles.socialGroup}>
            <Pressable
              onPress={() => handleOAuth('apple')}
              disabled={Boolean(oauthLoading) || submitting}
              style={({ pressed }) => [
                styles.socialBtn,
                { backgroundColor: appleBg },
                pressed && { opacity: 0.88 },
              ]}
            >
              {oauthLoading === 'apple' ? (
                <ActivityIndicator color={appleText} size="small" />
              ) : (
                <>
                  <AppleLogo color={appleText} />
                  <Text style={[styles.socialBtnText, { color: appleText }]}>
                    Continue with Apple
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={() => handleOAuth('google')}
              disabled={Boolean(oauthLoading) || submitting}
              style={({ pressed }) => [
                styles.socialBtn,
                {
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                },
                pressed && { opacity: 0.88 },
              ]}
            >
              {oauthLoading === 'google' ? (
                <ActivityIndicator color={colors.text} size="small" />
              ) : (
                <>
                  <GoogleLogo />
                  <Text style={[styles.socialBtnText, { color: colors.text }]}>
                    Continue with Google
                  </Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textMuted }]}>or</Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>

          {/* Email / Password Form */}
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

            {error ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            ) : null}
            {info ? (
              <Text style={[styles.infoText, { color: colors.success }]}>{info}</Text>
            ) : null}

            <Pressable
              onPress={handleSubmit}
              disabled={submitting || Boolean(oauthLoading)}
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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  inner: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
    gap: 18,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  brand: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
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
  socialGroup: {
    gap: 10,
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    borderRadius: 14,
  },
  socialBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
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
    paddingVertical: 6,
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
  },
  demoBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
