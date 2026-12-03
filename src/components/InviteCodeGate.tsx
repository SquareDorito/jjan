import * as Haptics from 'expo-haptics';
import { LogOut, Ticket } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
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
import { redeemInviteCode, updateUsername } from '@/lib/api';
import {
  clearPendingInviteCode,
  getPendingInviteCode,
  normalizeInviteCode,
} from '@/lib/invites';

interface InviteCodeGateProps {
  initialCode?: string | null;
  onRedeemed?: () => void;
}

export function InviteCodeGate({ initialCode, onRedeemed }: InviteCodeGateProps) {
  const { colors } = useAppTheme();
  const {
    profile,
    demoMode,
    signOut,
    markInviteVerifiedLocal,
    updateUsernameLocal,
    refreshProfile,
  } = useAuth();

  const [code, setCode] = useState(() => (initialCode ? normalizeInviteCode(initialCode) : ''));
  const [username, setUsername] = useState(profile?.username ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.username && !username) {
      setUsername(profile.username);
    }
  }, [profile?.username, username]);

  useEffect(() => {
    if (initialCode) {
      setCode(normalizeInviteCode(initialCode));
      return;
    }
    getPendingInviteCode().then((saved) => {
      if (saved) {
        setCode((prev) => prev || normalizeInviteCode(saved));
      }
    });
  }, [initialCode]);

  const handleRedeem = async () => {
    const cleaned = normalizeInviteCode(code);
    if (!cleaned || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      // Update username first if the user customized their Google-generated handle
      if (profile) {
        const nextHandle = username.trim().toLowerCase().replace(/^@+/, '');
        if (nextHandle && nextHandle !== profile.username.toLowerCase()) {
          const updated = await updateUsername(
            profile.id,
            profile.username,
            nextHandle,
            profile.username_updated_at,
            demoMode
          );
          updateUsernameLocal(updated.username, updated.username_updated_at);
        }
      }

      await redeemInviteCode(cleaned, demoMode);
      await clearPendingInviteCode();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      markInviteVerifiedLocal();
      onRedeemed?.();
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

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                YOUR @USERNAME
              </Text>
              <View
                style={[
                  styles.handleWrap,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.atSign, { color: colors.textMuted }]}>@</Text>
                <TextInput
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                    if (error) setError(null);
                  }}
                  placeholder="your_handle"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={24}
                  editable={!submitting}
                  style={[styles.handleInput, { color: colors.text }]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                INVITE CODE
              </Text>
              <TextInput
                value={code}
                onChangeText={(text) => {
                  setCode(normalizeInviteCode(text));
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
            </View>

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
            {profile?.display_name && (
              <Text style={[styles.signedInText, { color: colors.textMuted }]}>
                Signed in as {profile.display_name}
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
  fieldGroup: {
    width: '100%',
    gap: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingLeft: 2,
  },
  handleWrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 2,
  },
  atSign: {
    fontSize: 16,
    fontWeight: '700',
  },
  handleInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0,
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
