import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { DrinkIcon } from '@/components/DrinkIcon';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';

function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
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
  const { colors } = useAppTheme();
  const { signInWithOAuth, enterDemoMode, isConfigured } = useAuth();

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await signInWithOAuth('google');
      if (res.error) setError(res.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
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
              size={42}
            />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Jjan!</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Who&apos;s drinking??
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

        <View style={styles.actions}>
          <Pressable
            onPress={handleGoogleSignIn}
            disabled={loading}
            style={({ pressed }) => [
              styles.googleBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              pressed && { opacity: 0.88 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color={colors.text} size="small" />
            ) : (
              <>
                <GoogleLogo />
                <Text style={[styles.googleBtnText, { color: colors.text }]}>
                  Continue with Google
                </Text>
              </>
            )}
          </Pressable>

          <Text style={[styles.hintText, { color: colors.textMuted }]}>
            Invite-only · Have a friend&apos;s code ready after signing in
          </Text>

          {error ? (
            <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
          ) : null}

          {(__DEV__ || !isConfigured) && (
            <Pressable
              onPress={enterDemoMode}
              style={[
                styles.demoBtn,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Text style={[styles.demoBtnText, { color: colors.text }]}>
                Peek inside (Demo Mode)
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              const url =
                Platform.OS === 'web' && typeof window !== 'undefined'
                  ? `${window.location.origin}/privacy`
                  : 'https://jjan-seven.vercel.app/privacy';
              Linking.openURL(url).catch(() => {});
            }}
            style={styles.privacyLink}
            hitSlop={8}
          >
            <Text style={[styles.privacyLinkText, { color: colors.textMuted }]}>
              Privacy Policy
            </Text>
          </Pressable>
        </View>
      </ScrollView>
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
    gap: 28,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  brand: {
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 76,
    height: 76,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 16,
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
  actions: {
    gap: 12,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  googleBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
  },
  demoBtn: {
    borderWidth: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  demoBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  privacyLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  privacyLinkText: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});
