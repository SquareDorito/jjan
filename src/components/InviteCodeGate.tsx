import * as Haptics from 'expo-haptics';
import { LogOut, Ticket } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { redeemInviteCode } from '@/lib/api';

export function InviteCodeGate() {
  const { colors } = useAppTheme();
  const { profile, demoMode, signOut, markInviteVerifiedLocal, refreshProfile } = useAuth();

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRedeem = async () => {
    const cleaned = code.trim().toUpperCase();
    if (!cleaned || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await redeemInviteCode(cleaned, demoMode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      markInviteVerifiedLocal();
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid invite code.');
    } finally {
      setSubmitting(false);
    }
  };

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
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}>
              <Ticket size={30} color={colors.accent} />
            </View>

            <Text style={[styles.title, { color: colors.text }]}>
              Got an invite code?
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Jjan! is invite-only right now. Drop a friend&apos;s code to unlock the app and
              auto-add them to your crew.
            </Text>

            <TextInput
              value={code}
              onChangeText={(text) => {
                setCode(text.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                if (error) setError(null);
              }}
              placeholder="JJAN-XXXX"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={16}
              returnKeyType="done"
              onSubmitEditing={handleRedeem}
              editable={!submitting}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: error ? colors.danger : colors.border,
                  color: colors.text,
                },
              ]}
            />

            {error && <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>}

            <Pressable
              onPress={handleRedeem}
              disabled={!code.trim() || submitting}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: !code.trim() || submitting ? 0.5 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.accentText} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: colors.accentText }]}>
                  Unlock Jjan!
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footerRow}>
            {profile?.username && (
              <Text style={[styles.signedInText, { color: colors.textMuted }]}>
                Signed in as @{profile.username}
              </Text>
            )}
            <Pressable onPress={signOut} style={styles.signOutBtn} hitSlop={8}>
              <LogOut size={15} color={colors.textSecondary} />
              <Text style={[styles.signOutText, { color: colors.textSecondary }]}>Sign Out</Text>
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
    padding: 24,
    gap: 18,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: 4,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  footerRow: {
    alignItems: 'center',
    gap: 8,
  },
  signedInText: {
    fontSize: 12,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
