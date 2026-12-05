import { useFocusEffect, useRouter } from 'expo-router';
import { Bell, List, Map as MapIcon, MapPin, Plus, RefreshCw, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CheckinCard } from '@/components/CheckinCard';
import { DrinkIcon } from '@/components/DrinkIcon';
import { DualPhotoView } from '@/components/DualPhotoView';
import { LocationPinModal } from '@/components/LocationPinModal';
import { NativeMap } from '@/components/NativeMap';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { UserAvatar } from '@/components/UserAvatar';
import { WebPullToRefresh } from '@/components/WebPullToRefresh';
import { getDrinkById } from '@/constants/drinks';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  deleteCheckin,
  fetchActivityFeed,
  fetchFeedCheckins,
  getActivityLastSeenAt,
  toggleCommentLike,
  toggleReaction,
} from '@/lib/api';
import { Checkin } from '@/types/models';

type FeedViewMode = 'scroll' | 'map';

/**
 * Returns the earlier of:
 *  - Start of the current local day (00:00)
 *  - 6 hours ago
 * Keeps late-night outings visible past midnight while showing all of today's spots.
 */
function getMapCutoffMs(): number {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000;
  return Math.min(startOfToday.getTime(), sixHoursAgo);
}

export default function FeedScreen() {
  const { colors, isDark } = useAppTheme();
  const { profile, demoMode } = useAuth();
  const router = useRouter();

  const [viewMode, setViewMode] = useState<FeedViewMode>('scroll');
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPinModal, setSelectedPinModal] = useState<Checkin | null>(null);
  const [selectedMapPin, setSelectedMapPin] = useState<Checkin | null>(null);
  const [unreadActivityCount, setUnreadActivityCount] = useState(0);

  const loadUnreadActivity = useCallback(async () => {
    if (!profile) {
      setUnreadActivityCount(0);
      return;
    }
    try {
      const [lastSeen, items] = await Promise.all([
        getActivityLastSeenAt(profile.id),
        fetchActivityFeed(profile.id, demoMode),
      ]);
      const count = items.filter((item) => {
        if (item.type === 'friend_request') return true;
        return new Date(item.created_at).getTime() > lastSeen;
      }).length;
      setUnreadActivityCount(count);
    } catch {
      // ignore transient error
    }
  }, [profile, demoMode]);

  const loadFeed = useCallback(async () => {
    try {
      const data = await fetchFeedCheckins(demoMode);
      setCheckins(data);
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    loadUnreadActivity();
  }, [demoMode, loadUnreadActivity]);

  useFocusEffect(
    useCallback(() => {
      loadFeed();
    }, [loadFeed])
  );

  // Auto-refresh Feed & Activity badge when switching back to the PWA tab on web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadFeed();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [loadFeed]);

  const handleToggleReaction = async (checkinId: string, emoji: string) => {
    if (!profile) return;
    await toggleReaction(checkinId, profile.id, emoji, demoMode);
    loadFeed();
  };

  const handleToggleCommentLike = async (checkinId: string, commentId: string) => {
    if (!profile) return;
    setCheckins((prev) =>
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
    loadFeed();
  };

  const handleOpenPost = (checkin: Checkin) => {
    router.push({ pathname: '/post/[id]', params: { id: checkin.id } });
  };

  const handleDelete = async (checkinId: string) => {
    await deleteCheckin(checkinId, demoMode);
    setCheckins((prev) => prev.filter((c) => c.id !== checkinId));
    setSelectedMapPin((prev) => (prev?.id === checkinId ? null : prev));
  };

  const mapCheckins = useMemo(() => {
    const cutoff = getMapCutoffMs();
    return checkins.filter(
      (c) =>
        c.latitude != null &&
        c.longitude != null &&
        new Date(c.created_at).getTime() >= cutoff
    );
  }, [checkins]);

  const initialRegion = useMemo(() => {
    const first = mapCheckins[0];
    if (first && first.latitude != null && first.longitude != null) {
      return {
        latitude: first.latitude,
        longitude: first.longitude,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      };
    }
    return {
      latitude: 40.7359,
      longitude: -73.9911,
      latitudeDelta: 0.12,
      longitudeDelta: 0.12,
    };
  }, [mapCheckins]);

  const selectedMapDrink = selectedMapPin ? getDrinkById(selectedMapPin.drink_id) : null;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.brandTitle, { color: colors.text }]}>Jjan!</Text>
          {demoMode && (
            <View style={[styles.demoBadge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.demoBadgeText, { color: colors.accent }]}>DEMO</Text>
            </View>
          )}
        </View>

        <View style={styles.headerRight}>
          {/* Scroll vs Map View Toggle */}
          <View
            style={[
              styles.viewToggle,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Pressable
              onPress={() => setViewMode('scroll')}
              style={[
                styles.viewToggleBtn,
                viewMode === 'scroll' && { backgroundColor: colors.surface },
              ]}
            >
              <List
                size={15}
                color={viewMode === 'scroll' ? colors.text : colors.textMuted}
              />
              <Text
                style={[
                  styles.viewToggleText,
                  { color: viewMode === 'scroll' ? colors.text : colors.textMuted },
                ]}
              >
                Feed
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('map')}
              style={[
                styles.viewToggleBtn,
                viewMode === 'map' && { backgroundColor: colors.surface },
              ]}
            >
              <MapIcon
                size={15}
                color={viewMode === 'map' ? colors.accent : colors.textMuted}
              />
              <Text
                style={[
                  styles.viewToggleText,
                  { color: viewMode === 'map' ? colors.text : colors.textMuted },
                ]}
              >
                Map{mapCheckins.length > 0 ? ` (${mapCheckins.length})` : ''}
              </Text>
            </Pressable>
          </View>

          {Platform.OS === 'web' && (
            <Pressable
              onPress={() => {
                setRefreshing(true);
                loadFeed();
              }}
              disabled={refreshing}
              hitSlop={6}
              accessibilityLabel="Refresh feed"
              style={[
                styles.headerIconBtn,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                  opacity: refreshing ? 0.55 : 1,
                },
              ]}
            >
              <RefreshCw size={14} color={colors.textSecondary} />
            </Pressable>
          )}

          <Pressable
            onPress={() => router.push('/activity')}
            hitSlop={6}
            accessibilityLabel="Activity notifications"
            style={[
              styles.headerIconBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <Bell size={15} color={colors.text} />
            {unreadActivityCount > 0 && (
              <View style={[styles.bellDot, { backgroundColor: colors.accent }]} />
            )}
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/checkin')}
            style={[styles.newBtn, { backgroundColor: colors.accent }]}
          >
            <Plus size={15} color={colors.accentText} strokeWidth={2.5} />
            <Text style={[styles.newBtnText, { color: colors.accentText }]}>Pour</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : viewMode === 'scroll' ? (
        <WebPullToRefresh
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadFeed();
          }}
        >
          <FlatList
            data={checkins}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={Platform.OS === 'web' ? <PwaInstallBanner /> : undefined}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadFeed();
                }}
                tintColor={colors.accent}
              />
            }
            renderItem={({ item }) => (
              <CheckinCard
                checkin={item}
                currentUserId={profile?.id ?? ''}
                onPressLocation={(c) => setSelectedPinModal(c)}
                onPressPost={handleOpenPost}
                onToggleReaction={handleToggleReaction}
                onToggleCommentLike={handleToggleCommentLike}
                onDelete={handleDelete}
              />
            )}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Nobody&apos;s poured one yet?!
                </Text>
                <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                  Start the round or add your crew to see what everyone&apos;s sipping.
                </Text>
              </View>
            }
          />
        </WebPullToRefresh>
      ) : (
        <View style={styles.mapWrap}>
          <NativeMap
            isDark={isDark}
            pinColor={colors.accent}
            initialRegion={initialRegion}
            showsUserLocation
            pins={mapCheckins.map((item) => ({
              id: item.id,
              latitude: item.latitude!,
              longitude: item.longitude!,
              title: `${item.profile?.display_name ?? 'Friend'} · ${item.drink_name}`,
              description: item.location_name ?? undefined,
            }))}
            onPressPin={(pinId) => {
              const found = mapCheckins.find((c) => c.id === pinId);
              if (found) setSelectedMapPin(found);
            }}
            onPressMap={() => setSelectedMapPin(null)}
          />

          {/* Time-window status pill */}
          <View
            style={[
              styles.mapPill,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <MapPin size={13} color={colors.accent} />
            <Text style={[styles.mapPillText, { color: colors.text }]}>
              {mapCheckins.length === 0
                ? 'No spots pinned yet today'
                : `${mapCheckins.length} ${mapCheckins.length === 1 ? 'spot' : 'spots'} · today & last 6h`}
            </Text>
          </View>

          {selectedMapPin && selectedMapDrink && (
            <View
              style={[
                styles.selfieBubble,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {selectedMapPin.front_photo_url || selectedMapPin.back_photo_url ? (
                <View style={styles.bubblePhotoWrap}>
                  <DualPhotoView
                    key={selectedMapPin.id}
                    backPhotoUri={selectedMapPin.back_photo_url}
                    frontPhotoUri={selectedMapPin.front_photo_url}
                    defaultPrimary="front"
                    aspectRatio={1}
                    borderRadius={18}
                  />
                  <Pressable
                    onPress={() => setSelectedMapPin(null)}
                    style={styles.bubbleCloseOverlay}
                    hitSlop={10}
                  >
                    <X size={15} color="#FFFFFF" />
                  </Pressable>
                </View>
              ) : (
                <View style={styles.bubbleNoPhotoTop}>
                  <UserAvatar
                    profile={selectedMapPin.profile}
                    size={54}
                    fallbackColor={colors.accent}
                  />
                  <Pressable
                    onPress={() => setSelectedMapPin(null)}
                    style={[
                      styles.bubbleCloseBtn,
                      { backgroundColor: colors.surfaceElevated },
                    ]}
                    hitSlop={10}
                  >
                    <X size={15} color={colors.textMuted} />
                  </Pressable>
                </View>
              )}

              <View style={styles.bubbleFooter}>
                <Pressable
                  onPress={() => router.push(`/user/${selectedMapPin.user_id}`)}
                  style={{ flex: 1 }}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.bubbleUsername, { color: colors.text }]}
                  >
                    @{selectedMapPin.profile?.username ?? 'friend'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handleOpenPost(selectedMapPin)}
                  style={[
                    styles.bubbleDrinkBadge,
                    { backgroundColor: colors.surfaceElevated },
                  ]}
                >
                  <DrinkIcon
                    icon={selectedMapDrink.icon}
                    liquidColor={selectedMapDrink.liquidColor}
                    strokeColor={colors.text}
                    size={16}
                  />
                </Pressable>
              </View>
            </View>
          )}
        </View>
      )}

      <LocationPinModal checkin={selectedPinModal} onClose={() => setSelectedPinModal(null)} />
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  demoBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  demoBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  viewToggle: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    borderWidth: 1,
    gap: 2,
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
  },
  viewToggleText: {
    fontSize: 12,
    fontWeight: '700',
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  newBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  emptyBox: {
    paddingVertical: 64,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 28,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
  },
  mapPill: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 4,
  },
  mapPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  selfieBubble: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 22,
    width: 226,
    borderRadius: 24,
    borderWidth: 1,
    padding: 8,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 10,
  },
  bubblePhotoWrap: {
    position: 'relative',
  },
  bubbleCloseOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(9, 9, 11, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleNoPhotoTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingTop: 4,
  },
  bubbleCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingBottom: 2,
    gap: 8,
  },
  bubbleUsername: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  bubbleDrinkBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
