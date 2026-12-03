import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Camera,
  Clock,
  Ghost,
  LogOut,
  Moon,
  Pencil,
  Smartphone,
  Sun,
  X,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckinCard } from '@/components/CheckinCard';
import { DrinkIcon } from '@/components/DrinkIcon';
import { LocationPinModal } from '@/components/LocationPinModal';
import { MonthlyRecapCard } from '@/components/MonthlyRecapCard';
import { UserAvatar } from '@/components/UserAvatar';
import { getDrinkById } from '@/constants/drinks';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { ThemeMode, useAppTheme } from '@/context/ThemeContext';
import {
  deleteCheckin,
  fetchUserCheckins,
  formatCooldownRemaining,
  getUsernameCooldownRemainingMs,
  toggleCommentLike,
  toggleReaction,
  updateUsername,
  uploadProfileAvatar,
} from '@/lib/api';
import { Checkin } from '@/types/models';

interface DrinkCount {
  drinkId: string;
  drinkName: string;
  count: number;
}

export default function ProfileScreen() {
  const { colors, mode, setMode } = useAppTheme();
  const { ghostMode, setGhostMode } = useSettings();
  const { profile, demoMode, signOut, updateAvatarUrl, updateUsernameLocal } = useAuth();
  const router = useRouter();

  const [posts, setPosts] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [selectedPin, setSelectedPin] = useState<Checkin | null>(null);

  // Username editor modal state
  const [usernameModalOpen, setUsernameModalOpen] = useState(false);
  const [usernameDraft, setUsernameDraft] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [savingUsername, setSavingUsername] = useState(false);

  const openUsernameModal = () => {
    if (!profile) return;
    setUsernameDraft(profile.username);
    setUsernameError(null);
    setUsernameModalOpen(true);
  };

  const cooldownRemainingMs = getUsernameCooldownRemainingMs(profile?.username_updated_at);
  const isUsernameOnCooldown = cooldownRemainingMs > 0;

  const handleSaveUsername = async () => {
    if (!profile || savingUsername) return;
    setUsernameError(null);
    setSavingUsername(true);
    try {
      const updated = await updateUsername(
        profile.id,
        profile.username,
        usernameDraft,
        profile.username_updated_at,
        demoMode
      );
      updateUsernameLocal(updated.username, updated.username_updated_at);
      setPosts((prev) =>
        prev.map((p) =>
          p.profile ? { ...p, profile: { ...p.profile, username: updated.username } } : p
        )
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setUsernameModalOpen(false);
    } catch (err) {
      setUsernameError(
        err instanceof Error ? err.message : 'Could not update username. Please try again.'
      );
    } finally {
      setSavingUsername(false);
    }
  };

  const loadPosts = useCallback(async () => {
    if (!profile) return;
    try {
      const data = await fetchUserCheckins(profile.id, demoMode);
      setPosts(data);
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile, demoMode]);

  useFocusEffect(
    useCallback(() => {
      loadPosts();
    }, [loadPosts])
  );

  const handlePickAvatar = async () => {
    if (!profile || uploadingAvatar) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Photo library access', 'Allow photo access to pick your profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.[0]?.uri) return;

    setUploadingAvatar(true);
    try {
      const nextUrl = await uploadProfileAvatar(profile.id, result.assets[0].uri, demoMode);
      updateAvatarUrl(nextUrl);
      setPosts((prev) =>
        prev.map((p) =>
          p.profile ? { ...p, profile: { ...p.profile, avatar_url: nextUrl } } : p
        )
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert(
        'Could not update photo',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleToggleReaction = async (checkinId: string, emoji: string) => {
    if (!profile) return;
    await toggleReaction(checkinId, profile.id, emoji, demoMode);
    loadPosts();
  };

  const handleToggleCommentLike = async (checkinId: string, commentId: string) => {
    if (!profile) return;
    setPosts((prev) =>
      prev.map((c) => {
        if (c.id !== checkinId) return c;
        return {
          ...c,
          comments: (c.comments ?? []).map((cm) => {
            if (cm.id !== commentId || cm.user_id === profile.id) return cm;
            const likes = cm.likes ?? [];
            const existing = likes.find((l) => l.user_id === profile.id);
            return {
              ...cm,
              likes: existing
                ? likes.filter((l) => l.id !== existing.id)
                : [
                    ...likes,
                    {
                      id: `optimistic-${Date.now()}`,
                      comment_id: commentId,
                      user_id: profile.id,
                      created_at: new Date().toISOString(),
                    },
                  ],
            };
          }),
        };
      })
    );
    await toggleCommentLike(checkinId, commentId, profile.id, demoMode);
    loadPosts();
  };

  const handleOpenPost = (checkin: Checkin) => {
    router.push({ pathname: '/post/[id]', params: { id: checkin.id } });
  };

  const handleDelete = async (checkinId: string) => {
    await deleteCheckin(checkinId, demoMode);
    setPosts((prev) => prev.filter((c) => c.id !== checkinId));
  };

  const drinkBreakdown = useMemo<DrinkCount[]>(() => {
    const map = new Map<string, DrinkCount>();
    for (const post of posts) {
      const existing = map.get(post.drink_id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(post.drink_id, {
          drinkId: post.drink_id,
          drinkName: post.drink_name,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [posts]);

  const totalCheers = useMemo(
    () =>
      posts.reduce(
        (sum, p) => sum + (p.reactions ?? []).filter((r) => r.emoji === '🍻').length,
        0
      ),
    [posts]
  );

  const themeOptions: { key: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { key: 'system', label: 'System', icon: <Smartphone size={15} color={colors.text} /> },
    { key: 'light', label: 'Light', icon: <Sun size={15} color={colors.text} /> },
    { key: 'dark', label: 'Dark', icon: <Moon size={15} color={colors.text} /> },
  ];

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
        <Pressable onPress={signOut} style={styles.signOutBtn} hitSlop={8}>
          <LogOut size={17} color={colors.textSecondary} />
          <Text style={[styles.signOutText, { color: colors.textSecondary }]}>
            {demoMode ? 'Exit Demo' : 'Sign Out'}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadPosts();
            }}
            tintColor={colors.accent}
          />
        }
      >
        {/* Hero Profile Card with Tappable Avatar Upload */}
        {profile && (
          <View
            style={[
              styles.heroCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={handlePickAvatar}
              disabled={uploadingAvatar}
              style={styles.avatarWrap}
            >
              <UserAvatar profile={profile} size={76} fallbackColor={colors.accent} />
              <View
                style={[
                  styles.avatarBadge,
                  { backgroundColor: colors.accent, borderColor: colors.surface },
                ]}
              >
                {uploadingAvatar ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <Camera size={14} color={colors.accentText} />
                )}
              </View>
            </Pressable>

            <View style={styles.heroMeta}>
              <Text style={[styles.heroName, { color: colors.text }]}>
                {profile.display_name}
              </Text>
              <Pressable
                onPress={openUsernameModal}
                style={styles.heroHandleRow}
                hitSlop={6}
              >
                <Text style={[styles.heroHandle, { color: colors.textMuted }]}>
                  @{profile.username}
                </Text>
                <View
                  style={[
                    styles.editHandleBadge,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                >
                  <Pencil size={11} color={colors.textSecondary} />
                </View>
              </Pressable>
              <Pressable onPress={handlePickAvatar} disabled={uploadingAvatar} hitSlop={6}>
                <Text style={[styles.heroAction, { color: colors.accent }]}>
                  {uploadingAvatar
                    ? 'Uploading photo...'
                    : profile.avatar_url
                    ? 'Change profile photo'
                    : 'Add a profile photo'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statValue, { color: colors.text }]}>{posts.length}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Jjans</Text>
          </View>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statValue, { color: colors.text }]}>
              {drinkBreakdown.length}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Unique Drinks</Text>
          </View>
          <View
            style={[
              styles.statCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statValue, { color: colors.text }]}>{totalCheers}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Cheers 🍻</Text>
          </View>
        </View>

        {/* Monthly Recap */}
        <MonthlyRecapCard posts={posts} username={profile?.username} />

        {/* Drink Overview ("Your Bar Tab") */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            YOUR BAR TAB
          </Text>
          {loading ? (
            <ActivityIndicator color={colors.accent} style={{ paddingVertical: 18 }} />
          ) : drinkBreakdown.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Glass is looking empty!
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Every drink you pour shows up here in your personal bar tab.
              </Text>
              {Platform.OS !== 'web' && (
                <Pressable
                  onPress={() => router.push('/(tabs)/checkin')}
                  style={[styles.emptyBtn, { backgroundColor: colors.accent }]}
                >
                  <Text style={[styles.emptyBtnText, { color: colors.accentText }]}>
                    Pour your first Jjan!
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.drinkGrid}>
              {drinkBreakdown.map((item) => {
                const drink = getDrinkById(item.drinkId);
                return (
                  <View
                    key={item.drinkId}
                    style={[
                      styles.drinkTile,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <DrinkIcon
                      icon={drink.icon}
                      liquidColor={drink.liquidColor}
                      strokeColor={colors.text}
                      size={26}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.drinkTileName, { color: colors.text }]}
                    >
                      {item.drinkName}
                    </Text>
                    <View
                      style={[
                        styles.drinkCountBadge,
                        { backgroundColor: colors.accentSoft },
                      ]}
                    >
                      <Text style={[styles.drinkCountText, { color: colors.accent }]}>
                        ×{item.count}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Privacy & Appearance Settings */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            SETTINGS
          </Text>
          <View
            style={[
              styles.settingCard,
              {
                backgroundColor: ghostMode ? colors.accentSoft : colors.surface,
                borderColor: ghostMode ? colors.accent : colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.ghostIconWrap,
                { backgroundColor: ghostMode ? colors.accent : colors.surfaceElevated },
              ]}
            >
              <Ghost size={18} color={ghostMode ? colors.accentText : colors.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.settingTitle, { color: colors.text }]}>Ghost Mode</Text>
              <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                {ghostMode
                  ? 'Boo! Location is hidden on check-ins'
                  : 'Auto-drops your pin on check-in'}
              </Text>
            </View>
            <Switch
              value={ghostMode}
              onValueChange={setGhostMode}
              trackColor={{ false: colors.surfaceElevated, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View
            style={[
              styles.themeSegmented,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            {themeOptions.map((opt) => {
              const active = mode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setMode(opt.key)}
                  style={[
                    styles.themeOption,
                    active && { backgroundColor: colors.surface },
                  ]}
                >
                  {opt.icon}
                  <Text
                    style={[
                      styles.themeOptionText,
                      { color: active ? colors.text : colors.textSecondary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* User's Posts History */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            YOUR POSTS ({posts.length})
          </Text>
          {!loading && posts.length === 0 ? (
            <Text style={[styles.mutedHint, { color: colors.textMuted }]}>
              {Platform.OS === 'web'
                ? 'No posts yet — open the Jjan! mobile app to snap your first pour!'
                : 'No posts yet — tap Check In to snap your first pour!'}
            </Text>
          ) : (
            <View style={styles.postsList}>
              {posts.map((post) => (
                <CheckinCard
                  key={post.id}
                  checkin={
                    profile
                      ? {
                          ...post,
                          profile: {
                            ...(post.profile ?? profile),
                            avatar_url: profile.avatar_url,
                            username: profile.username,
                          },
                        }
                      : post
                  }
                  currentUserId={profile?.id ?? ''}
                  onPressLocation={(c) => setSelectedPin(c)}
                  onPressPost={handleOpenPost}
                  onToggleReaction={handleToggleReaction}
                  onToggleCommentLike={handleToggleCommentLike}
                  onDelete={handleDelete}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <LocationPinModal checkin={selectedPin} onClose={() => setSelectedPin(null)} />

      {/* Switch @username Modal */}
      <Modal
        visible={usernameModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!savingUsername) setUsernameModalOpen(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => !savingUsername && setUsernameModalOpen(false)}
          />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Switch @username
              </Text>
              <Pressable
                onPress={() => !savingUsername && setUsernameModalOpen(false)}
                hitSlop={8}
              >
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            <Text style={[styles.modalSub, { color: colors.textMuted }]}>
              You can switch once every 24 hours. Handles are unique across Jjan!.
            </Text>

            {isUsernameOnCooldown ? (
              <View
                style={[
                  styles.cooldownBanner,
                  { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                ]}
              >
                <Clock size={16} color={colors.accent} />
                <Text style={[styles.cooldownText, { color: colors.text }]}>
                  You already switched today — try again in{' '}
                  <Text style={{ fontWeight: '800', color: colors.accent }}>
                    {formatCooldownRemaining(cooldownRemainingMs)}
                  </Text>
                  .
                </Text>
              </View>
            ) : (
              <>
                <View
                  style={[
                    styles.handleInputWrap,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: usernameError ? '#EF4444' : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.atSign, { color: colors.textMuted }]}>@</Text>
                  <TextInput
                    value={usernameDraft}
                    onChangeText={(text) => {
                      setUsernameDraft(text.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                      if (usernameError) setUsernameError(null);
                    }}
                    placeholder="your_handle"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoFocus
                    maxLength={24}
                    returnKeyType="done"
                    onSubmitEditing={handleSaveUsername}
                    editable={!savingUsername}
                    style={[styles.handleInput, { color: colors.text }]}
                  />
                </View>

                <Text style={[styles.handleHint, { color: colors.textMuted }]}>
                  2–24 lowercase letters, numbers, or underscores.
                </Text>

                {usernameError && (
                  <Text style={styles.handleError}>{usernameError}</Text>
                )}
              </>
            )}

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setUsernameModalOpen(false)}
                disabled={savingUsername}
                style={[
                  styles.modalBtnSecondary,
                  { backgroundColor: colors.surfaceElevated },
                ]}
              >
                <Text style={[styles.modalBtnSecondaryText, { color: colors.text }]}>
                  {isUsernameOnCooldown ? 'Got it' : 'Cancel'}
                </Text>
              </Pressable>

              {!isUsernameOnCooldown && (
                <Pressable
                  onPress={handleSaveUsername}
                  disabled={savingUsername || !usernameDraft.trim()}
                  style={[
                    styles.modalBtnPrimary,
                    {
                      backgroundColor: colors.accent,
                      opacity: savingUsername || !usernameDraft.trim() ? 0.5 : 1,
                    },
                  ]}
                >
                  {savingUsername ? (
                    <ActivityIndicator size="small" color={colors.accentText} />
                  ) : (
                    <Text style={[styles.modalBtnPrimaryText, { color: colors.accentText }]}>
                      Save
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    gap: 20,
    paddingBottom: 40,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMeta: {
    flex: 1,
    gap: 3,
  },
  heroName: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroHandleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  heroHandle: {
    fontSize: 13,
  },
  editHandleBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAction: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
    gap: 3,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  emptyCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  drinkGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  drinkTile: {
    width: '48.6%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  drinkTileName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  drinkCountBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  drinkCountText: {
    fontSize: 12,
    fontWeight: '800',
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  ghostIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingSub: {
    fontSize: 12,
  },
  themeSegmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  themeOptionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  postsList: {
    gap: 14,
  },
  mutedHint: {
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  modalSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  cooldownBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  cooldownText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  handleInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
    gap: 4,
  },
  atSign: {
    fontSize: 16,
    fontWeight: '700',
  },
  handleInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  handleHint: {
    fontSize: 12,
  },
  handleError: {
    fontSize: 13,
    fontWeight: '600',
    color: '#EF4444',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalBtnSecondary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalBtnPrimary: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnPrimaryText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
