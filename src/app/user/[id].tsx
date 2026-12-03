import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Check,
  Clock,
  Lock,
  Star,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckinCard } from '@/components/CheckinCard';
import { LocationPinModal } from '@/components/LocationPinModal';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  acceptFriendRequest,
  deleteCheckin,
  fetchFriendshipWithUser,
  fetchPublicProfile,
  fetchStarredFriendIds,
  fetchUserCheckins,
  removeFriendship,
  sendFriendRequest,
  toggleCommentLike,
  toggleReaction,
  toggleStarredFriend,
} from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { Checkin, Friendship, Profile } from '@/types/models';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { profile: currentUser, demoMode } = useAuth();

  const targetUserId = Array.isArray(id) ? id[0] : id;
  const isSelf = Boolean(currentUser && targetUserId && currentUser.id === targetUserId);

  const [targetProfile, setTargetProfile] = useState<Profile | null>(null);
  const [friendship, setFriendship] = useState<Friendship | null>(null);
  const [isStarred, setIsStarred] = useState(false);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [selectedPin, setSelectedPin] = useState<Checkin | null>(null);

  const loadData = useCallback(async () => {
    if (!targetUserId || !currentUser) {
      setLoading(false);
      return;
    }

    try {
      const [userProf, rel, starredIds] = await Promise.all([
        fetchPublicProfile(targetUserId, demoMode),
        isSelf
          ? Promise.resolve(null)
          : fetchFriendshipWithUser(currentUser.id, targetUserId, demoMode),
        isSelf
          ? Promise.resolve<string[]>([])
          : fetchStarredFriendIds(currentUser.id, demoMode),
      ]);

      setTargetProfile(userProf);
      setFriendship(rel);
      setIsStarred(starredIds.includes(targetUserId));

      const canViewPosts = isSelf || rel?.status === 'accepted';
      if (userProf && canViewPosts) {
        const posts = await fetchUserCheckins(targetUserId, demoMode);
        setCheckins(posts);
      } else {
        setCheckins([]);
      }
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [targetUserId, currentUser, demoMode, isSelf]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSendRequest = async () => {
    if (!currentUser || !targetProfile || actionBusy) return;
    setActionBusy(true);
    try {
      await sendFriendRequest(currentUser.id, targetProfile.id, demoMode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await loadData();
    } catch (err) {
      Alert.alert(
        'Could not send request',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleAcceptRequest = async () => {
    if (!friendship || actionBusy) return;
    setActionBusy(true);
    try {
      await acceptFriendRequest(friendship.id, demoMode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await loadData();
    } catch (err) {
      Alert.alert(
        'Could not accept request',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleRemoveOrCancel = () => {
    if (!friendship || !targetProfile) return;
    const isAccepted = friendship.status === 'accepted';
    confirmAction(
      isAccepted ? 'Remove friend?' : 'Cancel friend request?',
      isAccepted
        ? `Remove ${targetProfile.display_name} from your crew?`
        : `Cancel your request with ${targetProfile.display_name}?`,
      isAccepted ? 'Remove' : 'Cancel',
      async () => {
        setActionBusy(true);
        try {
          await removeFriendship(friendship.id, demoMode);
          await loadData();
        } finally {
          setActionBusy(false);
        }
      }
    );
  };

  const handleToggleStar = async () => {
    if (!currentUser || !targetProfile) return;
    const prev = isStarred;
    setIsStarred(!prev);
    Haptics.selectionAsync().catch(() => {});
    try {
      await toggleStarredFriend(currentUser.id, targetProfile.id, prev, demoMode);
    } catch {
      setIsStarred(prev);
    }
  };

  const handleToggleReaction = async (checkinId: string, emoji: string) => {
    if (!currentUser) return;
    await toggleReaction(checkinId, currentUser.id, emoji, demoMode);
    loadData();
  };

  const handleToggleCommentLike = async (checkinId: string, commentId: string) => {
    if (!currentUser) return;
    setCheckins((prev) =>
      prev.map((c) => {
        if (c.id !== checkinId) return c;
        return {
          ...c,
          comments: (c.comments ?? []).map((cm) => {
            if (cm.id !== commentId || cm.user_id === currentUser.id) return cm;
            const likes = cm.likes ?? [];
            const existing = likes.find((l) => l.user_id === currentUser.id);
            return {
              ...cm,
              likes: existing
                ? likes.filter((l) => l.id !== existing.id)
                : [
                    ...likes,
                    {
                      id: `optimistic-${Date.now()}`,
                      comment_id: commentId,
                      user_id: currentUser.id,
                      created_at: new Date().toISOString(),
                    },
                  ],
            };
          }),
        };
      })
    );
    await toggleCommentLike(checkinId, commentId, currentUser.id, demoMode);
    loadData();
  };

  const handleDeletePost = async (checkinId: string) => {
    await deleteCheckin(checkinId, demoMode);
    setCheckins((prev) => prev.filter((c) => c.id !== checkinId));
  };

  const stats = useMemo(() => {
    const counts: Record<string, number> = {};
    const spots = new Set<string>();
    for (const c of checkins) {
      counts[c.drink_name] = (counts[c.drink_name] ?? 0) + 1;
      if (c.location_name) spots.add(c.location_name);
    }
    const topDrink = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '—';
    return {
      total: checkins.length,
      topDrink,
      spots: spots.size,
    };
  }, [checkins]);

  const isAcceptedFriend = friendship?.status === 'accepted';
  const isIncomingPending =
    friendship?.status === 'pending' && friendship.addressee_id === currentUser?.id;
  const isOutgoingPending =
    friendship?.status === 'pending' && friendship.requester_id === currentUser?.id;
  const canViewPosts = isSelf || isAcceptedFriend;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={[styles.backBtn, { backgroundColor: colors.surfaceElevated }]}
          hitSlop={8}
        >
          <ArrowLeft size={18} color={colors.text} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.headerTitle, { color: colors.text }]}>
          {targetProfile ? `@${targetProfile.username}` : 'Profile'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : !targetProfile ? (
        <View style={styles.center}>
          <Text style={[styles.missingTitle, { color: colors.text }]}>User not found</Text>
          <Text style={[styles.missingSub, { color: colors.textMuted }]}>
            This profile may have been deleted.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              tintColor={colors.accent}
            />
          }
        >
          {/* Hero Card */}
          <View
            style={[
              styles.heroCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <UserAvatar
              profile={targetProfile}
              size={78}
              fallbackColor={colors.accent}
            />
            <Text style={[styles.displayName, { color: colors.text }]}>
              {targetProfile.display_name}
            </Text>
            <Text style={[styles.handle, { color: colors.textMuted }]}>
              @{targetProfile.username}
            </Text>

            {/* Relationship Actions */}
            <View style={styles.actionsRow}>
              {isSelf ? (
                <Pressable
                  onPress={() => router.push('/(tabs)/profile')}
                  style={[
                    styles.secondaryActionBtn,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.secondaryActionText, { color: colors.text }]}>
                    Go to Your Profile
                  </Text>
                </Pressable>
              ) : isAcceptedFriend ? (
                <>
                  <View
                    style={[
                      styles.friendBadge,
                      { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                    ]}
                  >
                    <UserCheck size={15} color={colors.accent} />
                    <Text style={[styles.friendBadgeText, { color: colors.accent }]}>
                      Friends
                    </Text>
                  </View>

                  <Pressable
                    onPress={handleToggleStar}
                    style={[
                      styles.secondaryActionBtn,
                      {
                        backgroundColor: isStarred
                          ? colors.accentSoft
                          : colors.surfaceElevated,
                        borderColor: isStarred ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Star
                      size={15}
                      color={isStarred ? colors.accent : colors.textSecondary}
                      fill={isStarred ? colors.accent : 'transparent'}
                    />
                    <Text
                      style={[
                        styles.secondaryActionText,
                        { color: isStarred ? colors.accent : colors.text },
                      ]}
                    >
                      {isStarred ? 'VIP On' : 'Star'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleRemoveOrCancel}
                    disabled={actionBusy}
                    accessibilityLabel="Remove friend"
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <UserMinus size={15} color={colors.textMuted} />
                  </Pressable>
                </>
              ) : isIncomingPending ? (
                <>
                  <Pressable
                    onPress={handleAcceptRequest}
                    disabled={actionBusy}
                    style={[styles.primaryActionBtn, { backgroundColor: colors.accent }]}
                  >
                    {actionBusy ? (
                      <ActivityIndicator size="small" color={colors.accentText} />
                    ) : (
                      <>
                        <Check size={16} color={colors.accentText} strokeWidth={2.5} />
                        <Text
                          style={[styles.primaryActionText, { color: colors.accentText }]}
                        >
                          Accept Request
                        </Text>
                      </>
                    )}
                  </Pressable>
                  <Pressable
                    onPress={handleRemoveOrCancel}
                    disabled={actionBusy}
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <X size={16} color={colors.textSecondary} />
                  </Pressable>
                </>
              ) : isOutgoingPending ? (
                <>
                  <View
                    style={[
                      styles.secondaryActionBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <Clock size={15} color={colors.textMuted} />
                    <Text style={[styles.secondaryActionText, { color: colors.textMuted }]}>
                      Request Sent
                    </Text>
                  </View>
                  <Pressable
                    onPress={handleRemoveOrCancel}
                    disabled={actionBusy}
                    accessibilityLabel="Cancel friend request"
                    style={[
                      styles.iconActionBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}
                  >
                    <X size={15} color={colors.textMuted} />
                  </Pressable>
                </>
              ) : (
                <Pressable
                  onPress={handleSendRequest}
                  disabled={actionBusy}
                  style={[styles.primaryActionBtn, { backgroundColor: colors.accent }]}
                >
                  {actionBusy ? (
                    <ActivityIndicator size="small" color={colors.accentText} />
                  ) : (
                    <>
                      <UserPlus size={16} color={colors.accentText} />
                      <Text
                        style={[styles.primaryActionText, { color: colors.accentText }]}
                      >
                        Add Friend
                      </Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          </View>

          {canViewPosts ? (
            <>
              {/* Stats Strip */}
              <View style={styles.statsRow}>
                <View
                  style={[
                    styles.statCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.statValue, { color: colors.text }]}>{stats.total}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Jjans</Text>
                </View>
                <View
                  style={[
                    styles.statCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.statValueSmall, { color: colors.text }]}
                  >
                    {stats.topDrink}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Top Pour</Text>
                </View>
                <View
                  style={[
                    styles.statCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.statValue, { color: colors.text }]}>{stats.spots}</Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Spots</Text>
                </View>
              </View>

              {/* Recent Pours */}
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                RECENT POURS
              </Text>
              {checkins.length === 0 ? (
                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    No pours shared yet.
                  </Text>
                </View>
              ) : (
                <View style={styles.postsList}>
                  {checkins.map((item) => (
                    <CheckinCard
                      key={item.id}
                      checkin={item}
                      currentUserId={currentUser?.id ?? ''}
                      onPressLocation={setSelectedPin}
                      onPressPost={(c) => router.push(`/post/${c.id}`)}
                      onPressUser={(uid) => {
                        if (uid !== targetUserId) router.push(`/user/${uid}`);
                      }}
                      onToggleReaction={handleToggleReaction}
                      onToggleCommentLike={handleToggleCommentLike}
                      onDelete={isSelf ? handleDeletePost : undefined}
                    />
                  ))}
                </View>
              )}
            </>
          ) : (
            <View
              style={[
                styles.lockedCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.lockCircle, { backgroundColor: colors.surfaceElevated }]}>
                <Lock size={22} color={colors.textMuted} />
              </View>
              <Text style={[styles.lockedTitle, { color: colors.text }]}>
                Crew-only pours
              </Text>
              <Text style={[styles.lockedSub, { color: colors.textMuted }]}>
                Add @{targetProfile.username} as a friend to see their check-ins, photos, and
                map pins.
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      <LocationPinModal checkin={selectedPin} onClose={() => setSelectedPin(null)} />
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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  headerSpacer: {
    width: 34,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  missingSub: {
    fontSize: 14,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  heroCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 6,
  },
  handle: {
    fontSize: 14,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  friendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  friendBadgeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  statValueSmall: {
    fontSize: 14,
    fontWeight: '800',
    marginTop: 4,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 4,
  },
  postsList: {
    gap: 14,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
  },
  lockedCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  lockCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  lockedTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  lockedSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
