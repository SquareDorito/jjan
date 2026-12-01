import { useFocusEffect } from 'expo-router';
import { Check, LogOut, Moon, Search, Smartphone, Sun, UserPlus, X } from 'lucide-react-native';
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

import { useAuth } from '@/context/AuthContext';
import { ThemeMode, useAppTheme } from '@/context/ThemeContext';
import {
  acceptFriendRequest,
  fetchFriendships,
  removeFriendship,
  searchProfiles,
  sendFriendRequest,
} from '@/lib/api';
import { Friendship, Profile } from '@/types/models';

export default function FriendsScreen() {
  const { colors, mode, setMode } = useAppTheme();
  const { profile, demoMode, signOut } = useAuth();

  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);

  const loadFriends = useCallback(async () => {
    if (!profile) return;
    try {
      const data = await fetchFriendships(profile.id, demoMode);
      setFriendships(data);
    } catch {
      // ignore transient error
    }
  }, [profile, demoMode]);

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
      Alert.alert('Could not add friend', err instanceof Error ? err.message : 'Already requested?');
    }
  };

  const incomingRequests = friendships.filter(
    (f) => f.status === 'pending' && f.addressee_id === profile?.id
  );
  const acceptedFriends = friendships.filter((f) => f.status === 'accepted');

  const getOtherProfile = (f: Friendship): Profile | undefined =>
    f.requester_id === profile?.id ? f.addressee : f.requester;

  const themeOptions: { key: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { key: 'system', label: 'System', icon: <Smartphone size={15} color={colors.text} /> },
    { key: 'light', label: 'Light', icon: <Sun size={15} color={colors.text} /> },
    { key: 'dark', label: 'Dark', icon: <Moon size={15} color={colors.text} /> },
  ];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Friends</Text>
        <Pressable onPress={signOut} style={styles.signOutBtn} hitSlop={8}>
          <LogOut size={18} color={colors.textSecondary} />
          <Text style={[styles.signOutText, { color: colors.textSecondary }]}>
            {demoMode ? 'Exit Demo' : 'Sign Out'}
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Profile Card */}
        {profile && (
          <View
            style={[
              styles.profileCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: profile.avatar_color }]}>
              <Text style={styles.avatarText}>
                {profile.display_name.slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {profile.display_name}
              </Text>
              <Text style={[styles.profileHandle, { color: colors.textMuted }]}>
                @{profile.username}
              </Text>
            </View>
          </View>
        )}

        {/* Appearance: Dark / Light / System */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            APPEARANCE
          </Text>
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
              placeholder="Search by @username..."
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
              <View style={[styles.smallAvatar, { backgroundColor: u.avatar_color }]}>
                <Text style={styles.smallAvatarText}>
                  {u.display_name.slice(0, 2).toUpperCase()}
                </Text>
              </View>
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
              No users found for &ldquo;{query}&rdquo;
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
                  <View
                    style={[
                      styles.smallAvatar,
                      { backgroundColor: sender?.avatar_color ?? colors.accent },
                    ]}
                  >
                    <Text style={styles.smallAvatarText}>
                      {(sender?.display_name ?? '?').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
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
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            YOUR CREW ({acceptedFriends.length})
          </Text>
          {acceptedFriends.length === 0 ? (
            <Text style={[styles.mutedHint, { color: colors.textMuted }]}>
              No friends yet. Search by username above to invite your crew.
            </Text>
          ) : (
            acceptedFriends.map((f) => {
              const friend = getOtherProfile(f);
              return (
                <View
                  key={f.id}
                  style={[
                    styles.rowCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View
                    style={[
                      styles.smallAvatar,
                      { backgroundColor: friend?.avatar_color ?? colors.accent },
                    ]}
                  >
                    <Text style={styles.smallAvatarText}>
                      {(friend?.display_name ?? '?').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowName, { color: colors.text }]}>
                      {friend?.display_name ?? 'Friend'}
                    </Text>
                    <Text style={[styles.rowHandle, { color: colors.textMuted }]}>
                      @{friend?.username ?? 'friend'}
                    </Text>
                  </View>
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
    gap: 22,
    paddingBottom: 40,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
  },
  profileHandle: {
    fontSize: 13,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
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
  smallAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallAvatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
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
