import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { ArrowLeft, Bell, RefreshCw } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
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

import { UserAvatar } from '@/components/UserAvatar';
import { WebPullToRefresh } from '@/components/WebPullToRefresh';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  fetchActivityFeed,
  getActivityLastSeenAt,
  markActivitySeen,
} from '@/lib/api';
import { formatRelativeTime } from '@/lib/time';
import { ActivityItem } from '@/types/models';

function getActivityCopy(item: ActivityItem): { badge: string; message: string } {
  const drink = item.drink_name ? ` ${item.drink_name}` : ' pour';
  switch (item.type) {
    case 'reaction':
      return {
        badge: item.emoji || '🍻',
        message: `cheered your${drink}`,
      };
    case 'comment':
      return {
        badge: '💬',
        message: `commented on your${drink}`,
      };
    case 'comment_like':
      return {
        badge: '❤️',
        message: 'hearted your comment',
      };
    case 'tag':
      return {
        badge: '🥂',
        message: `tagged you in${drink}`,
      };
    case 'friend_request':
      return {
        badge: '👋',
        message: 'wants to join your crew',
      };
  }
}

export default function ActivityScreen() {
  const { colors } = useAppTheme();
  const { profile, demoMode } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<ActivityItem[]>([]);
  const [previousSeenAt, setPreviousSeenAt] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadActivity = useCallback(async () => {
    if (!profile) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [lastSeen, data] = await Promise.all([
        getActivityLastSeenAt(profile.id),
        fetchActivityFeed(profile.id, demoMode),
      ]);
      setPreviousSeenAt((prev) => (prev > 0 ? prev : lastSeen));
      setItems(data);
      await markActivitySeen(profile.id);
    } catch {
      // keep existing items on transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile, demoMode]);

  useFocusEffect(
    useCallback(() => {
      loadActivity();
    }, [loadActivity])
  );

  const handleOpenItem = (item: ActivityItem) => {
    if (item.type === 'friend_request') {
      router.push('/(tabs)/friends');
      return;
    }
    if (item.checkin_id) {
      router.push({ pathname: '/post/[id]', params: { id: item.checkin_id } });
      return;
    }
    if (item.actor_id) {
      router.push({ pathname: '/user/[id]', params: { id: item.actor_id } });
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
          hitSlop={8}
        >
          <ArrowLeft size={18} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Activity</Text>
        {Platform.OS === 'web' ? (
          <Pressable
            onPress={() => {
              setRefreshing(true);
              loadActivity();
            }}
            style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}
            hitSlop={8}
            accessibilityLabel="Refresh activity"
          >
            <RefreshCw size={15} color={colors.textSecondary} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
        <WebPullToRefresh
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadActivity();
          }}
        >
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadActivity();
                }}
                tintColor={colors.accent}
              />
            }
          renderItem={({ item }) => {
            const { badge, message } = getActivityCopy(item);
            const itemMs = new Date(item.created_at).getTime();
            const isNew =
              item.type === 'friend_request' ||
              (previousSeenAt > 0 && itemMs > previousSeenAt);

            return (
              <Pressable
                onPress={() => handleOpenItem(item)}
                style={({ pressed }) => [
                  styles.row,
                  {
                    backgroundColor: isNew ? colors.accentSoft : colors.surface,
                    borderColor: isNew ? colors.accent : colors.border,
                  },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Pressable
                  onPress={() =>
                    item.actor_id &&
                    router.push({ pathname: '/user/[id]', params: { id: item.actor_id } })
                  }
                  style={styles.avatarWrap}
                >
                  <UserAvatar
                    profile={item.actor ?? undefined}
                    size={40}
                    fallbackColor={colors.accent}
                  />
                  <View
                    style={[
                      styles.badgeCircle,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Text style={styles.badgeEmoji}>{badge}</Text>
                  </View>
                </Pressable>

                <View style={styles.bodyCol}>
                  <Text style={[styles.rowText, { color: colors.text }]} numberOfLines={2}>
                    <Text style={styles.actorName}>
                      {item.actor?.display_name ??
                        (item.actor?.username ? `@${item.actor.username}` : 'A friend')}{' '}
                    </Text>
                    {message}
                  </Text>
                  {item.snippet ? (
                    <Text
                      numberOfLines={2}
                      style={[styles.snippetText, { color: colors.textSecondary }]}
                    >
                      &ldquo;{item.snippet}&rdquo;
                    </Text>
                  ) : null}
                  <Text style={[styles.timeText, { color: colors.textMuted }]}>
                    {formatRelativeTime(item.created_at)}
                  </Text>
                </View>

                {item.photo_url ? (
                  <Image
                    source={{ uri: item.photo_url }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : isNew ? (
                  <View style={[styles.unreadDot, { backgroundColor: colors.accent }]} />
                ) : null}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={[styles.emptyIconWrap, { backgroundColor: colors.surface }]}>
                <Bell size={24} color={colors.textMuted} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                All caught up!
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Cheers, comments, hearts, tags, and crew requests show up right here.
              </Text>
            </View>
          }
        />
        </WebPullToRefresh>
      )}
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
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 34,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 40,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  avatarWrap: {
    position: 'relative',
  },
  badgeCircle: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmoji: {
    fontSize: 11,
  },
  bodyCol: {
    flex: 1,
    gap: 3,
  },
  rowText: {
    fontSize: 14,
    lineHeight: 19,
  },
  actorName: {
    fontWeight: '700',
  },
  snippetText: {
    fontSize: 13,
    lineHeight: 17,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#18181B',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
