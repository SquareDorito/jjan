import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { Check, Search, Star, UserPlus, X } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  acceptFriendRequest,
  fetchFriendships,
  fetchStarredFriendIds,
  removeFriendship,
  searchProfiles,
  sendFriendRequest,
  toggleStarredFriend,
} from '@/lib/api';
import { Friendship, Profile } from '@/types/models';

export default function FriendsScreen() {
  const { colors } = useAppTheme();
  const { profile, demoMode } = useAuth();

  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);

  const loadFriends = useCallback(async () => {
    if (!profile) return;
    try {
      const [data, stars] = await Promise.all([
        fetchFriendships(profile.id, demoMode),
        fetchStarredFriendIds(profile.id, demoMode),
      ]);
      setFriendships(data);
      setStarredIds(new Set(stars));
    } catch {
      // ignore transient error
    }
  }, [profile, demoMode]);

  const handleToggleStar = async (friendId: string) => {
    if (!profile) return;
    const currentlyStarred = starredIds.has(friendId);
    Haptics.selectionAsync().catch(() => {});

    // Optimistic update
    setStarredIds((prev) => {
      const next = new Set(prev);
      if (currentlyStarred) {
        next.delete(friendId);
      } else {
        next.add(friendId);
      }
      return next;
    });

    try {
      await toggleStarredFriend(profile.id, friendId, currentlyStarred, demoMode);
    } catch {
      // Revert on error
      setStarredIds((prev) => {
        const next = new Set(prev);
        if (currentlyStarred) {
          next.add(friendId);
        } else {
          next.delete(friendId);
        }
        return next;
      });
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadFriends();
    }, [loadFriends])
  );

  const handleSearch = async (text: string) => {
    setQuery(text);
    if (!profile || text.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const results = await searchProfiles(text, profile.id, demoMode);
      setSearchResults(results);
    } finally {
      setSearching(false);
    }
  };

  const handleAddFriend = async (targetId: string) => {
    if (!profile) return;
    try {
      await sendFriendRequest(profile.id, targetId, demoMode);
      setQuery('');
      setSearchResults([]);
      loadFriends();
    } catch (err) {
      Alert.alert(
        'Could not add friend',
        err instanceof Error ? err.message : 'Already requested?'
      );
    }
  };

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === profile?.id
  );

  const getOtherProfile = (f: Friendship): Profile | undefined =>
    f.requester_id === profile?.id ? f.addressee : f.requester;

  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .sort((a, b) => {
      const aOther = getOtherProfile(a)?.id ?? '';
      const bOther = getOtherProfile(b)?.id ?? '';
      const aStar = starredIds.has(aOther) ? 1 : 0;
      const bStar = starredIds.has(bOther) ? 1 : 0;
      return bStar - aStar;
    });

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Friends</Text>
        <Text style={[styles.headerCount, { color: colors.textMuted }]}>
          {acceptedFriends.length} in your crew
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Add Friends */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            ADD FRIENDS
          </Text>
          <View
            style={[
              styles.searchBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Search size={17} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={handleSearch}
              placeholder="Find drinking buddies (@username)..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {query.length > 0 && (
              <Pressable
                onPress={() => {
                  setQuery('');
                  setSearchResults([]);
                }}
              >
                <X size={16} color={colors.textMuted} />
              </Pressable>
            )}
          </View>

          {searchResults.map((u) => (
            <View
              key={u.id}
              style={[
                styles.rowCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <UserAvatar profile={u} size={36} fallbackColor={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowName, { color: colors.text }]}>{u.display_name}</Text>
                <Text style={[styles.rowHandle, { color: colors.textMuted }]}>@{u.username}</Text>
              </View>
              <Pressable
                onPress={() => handleAddFriend(u.id)}
                style={[styles.addBtn, { backgroundColor: colors.accent }]}
              >
                <UserPlus size={15} color={colors.accentText} />
                <Text style={[styles.addBtnText, { color: colors.accentText }]}>Add</Text>
              </Pressable>
            </View>
          ))}

          {!searching && query.trim().length >= 2 && searchResults.length === 0 && (
            <Text style={[styles.mutedHint, { color: colors.textMuted }]}>
              Nobody goes by &ldquo;{query}&rdquo; yet.
            </Text>
          )}
        </View>

        {/* Incoming Requests */}
        {incomingRequests.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              REQUESTS ({incomingRequests.length})
            </Text>
            {incomingRequests.map((req) => {
              const sender = req.requester;
              return (
                <View
                  key={req.id}
                  style={[
                    styles.rowCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <UserAvatar profile={sender} size={36} fallbackColor={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowName, { color: colors.text }]}>
                      {sender?.display_name ?? 'User'}
                    </Text>
                    <Text style={[styles.rowHandle, { color: colors.textMuted }]}>
                      @{sender?.username ?? 'user'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={async () => {
                      await acceptFriendRequest(req.id, demoMode);
                      loadFriends();
                    }}
                    style={[styles.iconCircle, { backgroundColor: colors.accent }]}
                  >
                    <Check size={16} color={colors.accentText} />
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      await removeFriendship(req.id, demoMode);
                      loadFriends();
                    }}
                    style={[styles.iconCircle, { backgroundColor: colors.surfaceElevated }]}
                  >
                    <X size={16} color={colors.textSecondary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {/* Accepted Friends */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              YOUR CREW ({acceptedFriends.length})
            </Text>
            {acceptedFriends.length > 0 && (
              <Text style={[styles.starHint, { color: colors.textMuted }]}>
                ⭐ Star for instant alerts
              </Text>
            )}
          </View>
          {acceptedFriends.length === 0 ? (
            <Text style={[styles.mutedHint, { color: colors.textMuted }]}>
              Drinking solo? Search a @username above and rally the crew.
            </Text>
          ) : (
            acceptedFriends.map((f) => {
              const friend = getOtherProfile(f);
              const isStarred = friend ? starredIds.has(friend.id) : false;
              return (
                <View
                  key={f.id}
                  style={[
                    styles.rowCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isStarred ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <UserAvatar profile={friend} size={36} fallbackColor={colors.accent} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowName, { color: colors.text }]}>
                      {friend?.display_name ?? 'Friend'}
                    </Text>
                    <Text style={[styles.rowHandle, { color: colors.textMuted }]}>
                      @{friend?.username ?? 'friend'}
                      {isStarred ? ' · VIP alerts on' : ''}
                    </Text>
                  </View>
                  {friend && (
                    <Pressable
                      onPress={() => handleToggleStar(friend.id)}
                      hitSlop={8}
                      accessibilityLabel={
                        isStarred ? 'Unstar friend notifications' : 'Star friend for instant alerts'
                      }
                      style={[
                        styles.starBtn,
                        {
                          backgroundColor: isStarred ? colors.accentSoft : colors.surfaceElevated,
                        },
                      ]}
                    >
                      <Star
                        size={16}
                        color={isStarred ? colors.accent : colors.textMuted}
                        fill={isStarred ? colors.accent : 'transparent'}
                      />
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() =>
                      Alert.alert('Remove friend?', `Remove ${friend?.display_name ?? 'this friend'}?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Remove',
                          style: 'destructive',
                          onPress: async () => {
                            await removeFriendship(f.id, demoMode);
                            loadFriends();
                          },
                        },
                      ])
                    }
                    hitSlop={8}
                  >
                    <X size={16} color={colors.textMuted} />
                  </Pressable>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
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
  headerCount: {
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    gap: 22,
    paddingBottom: 40,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  starHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  starBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowName: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowHandle: {
    fontSize: 12,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mutedHint: {
    fontSize: 13,
  },
});
