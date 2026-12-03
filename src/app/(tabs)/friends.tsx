import * as Haptics from 'expo-haptics';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Check,
  MessageCircle,
  Plus,
  Search,
  Share2,
  Star,
  Ticket,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  acceptFriendRequest,
  createInviteCode,
  deleteInviteCode,
  fetchFriendships,
  fetchMyInviteCodes,
  fetchStarredFriendIds,
  redeemInviteCode,
  removeFriendship,
  searchProfiles,
  sendFriendRequest,
  toggleStarredFriend,
} from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import {
  normalizeInviteCode,
  sendInviteViaText,
  shareInviteCode,
} from '@/lib/invites';
import { Friendship, InviteCode, Profile } from '@/types/models';

export default function FriendsScreen() {
  const { colors } = useAppTheme();
  const { profile, demoMode } = useAuth();
  const router = useRouter();
  const { inviteCode: incomingInviteCode } = useLocalSearchParams<{
    inviteCode?: string;
  }>();

  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [starredIds, setStarredIds] = useState<Set<string>>(new Set());
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);
  const [creatingCode, setCreatingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [redeemDraft, setRedeemDraft] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (typeof incomingInviteCode === 'string' && incomingInviteCode.trim()) {
      setRedeemDraft(normalizeInviteCode(incomingInviteCode));
      setRedeemFeedback(null);
    }
  }, [incomingInviteCode]);

  const loadFriends = useCallback(async () => {
    if (!profile) return;
    try {
      const [data, stars, codes] = await Promise.all([
        fetchFriendships(profile.id, demoMode),
        fetchStarredFriendIds(profile.id, demoMode),
        fetchMyInviteCodes(profile.id, demoMode),
      ]);
      setFriendships(data);
      setStarredIds(new Set(stars));
      setInviteCodes(codes);
    } catch {
      // ignore transient error
    }
  }, [profile, demoMode]);

  const handleGenerateInvite = async (maxUses: number) => {
    if (!profile || creatingCode) return;
    setCreatingCode(true);
    try {
      const created = await createInviteCode(profile.id, maxUses, demoMode);
      setInviteCodes((prev) => [created, ...prev]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      Alert.alert(
        'Could not create invite code',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setCreatingCode(false);
    }
  };

  const handleTextInvite = async (invite: InviteCode) => {
    Haptics.selectionAsync().catch(() => {});
    const outcome = await sendInviteViaText(invite.code, profile?.username);
    if (outcome === 'copied') {
      setCopiedCode(invite.code);
      setTimeout(() => setCopiedCode((prev) => (prev === invite.code ? null : prev)), 2000);
    }
  };

  const handleShareInvite = async (invite: InviteCode) => {
    Haptics.selectionAsync().catch(() => {});
    const outcome = await shareInviteCode(invite.code, profile?.username);
    if (outcome === 'copied') {
      setCopiedCode(invite.code);
      setTimeout(() => setCopiedCode((prev) => (prev === invite.code ? null : prev)), 2000);
    }
  };

  const handleDeleteInvite = (code: string) => {
    confirmAction('Delete invite code?', `Revoke ${code}?`, 'Delete', async () => {
      await deleteInviteCode(code, demoMode);
      setInviteCodes((prev) => prev.filter((c) => c.code !== code));
    });
  };

  const handleRedeemCode = async () => {
    const cleaned = redeemDraft.trim().toUpperCase();
    if (!cleaned || redeeming) return;
    setRedeeming(true);
    setRedeemFeedback(null);
    try {
      const res = await redeemInviteCode(cleaned, demoMode);
      setRedeemDraft('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setRedeemFeedback({
        type: 'success',
        text: res.inviter_username
          ? `Connected with @${res.inviter_username}! 🍻`
          : 'Invite code redeemed! 🍻',
      });
      loadFriends();
    } catch (err) {
      setRedeemFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not redeem invite code.',
      });
    } finally {
      setRedeeming(false);
    }
  };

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
    <SafeAreaView
      edges={['top']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Friends</Text>
        <Text style={[styles.headerCount, { color: colors.textMuted }]}>
          {acceptedFriends.length} in your crew
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Invite Codes (Auto-Friend) */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              INVITE CODES
            </Text>
            <Text style={[styles.starHint, { color: colors.textMuted }]}>
              Auto-adds to your crew
            </Text>
          </View>

          <View
            style={[
              styles.inviteCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.inviteHeaderRow}>
              <View style={[styles.ticketIconWrap, { backgroundColor: colors.accentSoft }]}>
                <Ticket size={16} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowName, { color: colors.text }]}>
                  Send an invite code
                </Text>
                <Text style={[styles.rowHandle, { color: colors.textMuted }]}>
                  Friends unlock Jjan! &amp; connect with you automatically.
                </Text>
              </View>
            </View>

            <View style={styles.inviteActionRow}>
              <Pressable
                onPress={() => handleGenerateInvite(1)}
                disabled={creatingCode}
                style={[styles.inviteCreateBtn, { backgroundColor: colors.accent }]}
              >
                {creatingCode ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <>
                    <Plus size={14} color={colors.accentText} strokeWidth={2.5} />
                    <Text style={[styles.inviteCreateText, { color: colors.accentText }]}>
                      1-Use Code
                    </Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => handleGenerateInvite(5)}
                disabled={creatingCode}
                style={[
                  styles.inviteCreateBtnSecondary,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <Plus size={14} color={colors.text} strokeWidth={2.5} />
                <Text style={[styles.inviteCreateTextSecondary, { color: colors.text }]}>
                  5-Use Crew Code
                </Text>
              </Pressable>
            </View>

            {inviteCodes.length > 0 && (
              <View style={styles.inviteCodesList}>
                {inviteCodes.map((inv) => {
                  const exhausted = inv.use_count >= inv.max_uses;
                  const isCopied = copiedCode === inv.code;
                  return (
                    <View
                      key={inv.code}
                      style={[
                        styles.codeRow,
                        {
                          backgroundColor: colors.surfaceElevated,
                          opacity: exhausted ? 0.55 : 1,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.codeText, { color: colors.text }]}>
                          {inv.code}
                        </Text>
                        <Text style={[styles.codeMeta, { color: colors.textMuted }]}>
                          {exhausted
                            ? 'All uses claimed'
                            : `${inv.use_count} / ${inv.max_uses} used`}
                        </Text>
                      </View>
                      {!exhausted && (
                        Platform.OS === 'web' ? (
                          <Pressable
                            onPress={() => handleShareInvite(inv)}
                            style={[styles.shareCodeBtn, { backgroundColor: colors.accentSoft }]}
                          >
                            {isCopied ? (
                              <Check size={13} color={colors.accent} />
                            ) : (
                              <Share2 size={13} color={colors.accent} />
                            )}
                            <Text style={[styles.shareCodeText, { color: colors.accent }]}>
                              {isCopied ? 'Copied' : 'Copy'}
                            </Text>
                          </Pressable>
                        ) : (
                          <>
                            <Pressable
                              onPress={() => handleTextInvite(inv)}
                              style={[styles.shareCodeBtn, { backgroundColor: colors.accent }]}
                            >
                              <MessageCircle size={13} color={colors.accentText} />
                              <Text style={[styles.shareCodeText, { color: colors.accentText }]}>
                                Text
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleShareInvite(inv)}
                              accessibilityLabel="Share invite code"
                              hitSlop={6}
                              style={[styles.shareIconBtn, { backgroundColor: colors.accentSoft }]}
                            >
                              <Share2 size={13} color={colors.accent} />
                            </Pressable>
                          </>
                        )
                      )}
                      <Pressable
                        onPress={() => handleDeleteInvite(inv.code)}
                        hitSlop={8}
                        style={{ padding: 4 }}
                      >
                        <Trash2 size={14} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Redeem an invite code directly to auto-add a friend */}
            <View style={[styles.redeemBox, { borderTopColor: colors.border }]}>
              <TextInput
                value={redeemDraft}
                onChangeText={(t) => {
                  setRedeemDraft(t.toUpperCase().replace(/[^A-Z0-9-]/g, ''));
                  if (redeemFeedback) setRedeemFeedback(null);
                }}
                placeholder="Have a friend's code? (JJAN-XXXX)"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={16}
                returnKeyType="done"
                onSubmitEditing={handleRedeemCode}
                style={[
                  styles.redeemInput,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <Pressable
                onPress={handleRedeemCode}
                disabled={!redeemDraft.trim() || redeeming}
                style={[
                  styles.redeemBtn,
                  {
                    backgroundColor: redeemDraft.trim()
                      ? colors.accent
                      : colors.surfaceElevated,
                  },
                ]}
              >
                {redeeming ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <Text
                    style={[
                      styles.redeemBtnText,
                      {
                        color: redeemDraft.trim() ? colors.accentText : colors.textMuted,
                      },
                    ]}
                  >
                    Redeem
                  </Text>
                )}
              </Pressable>
            </View>
            {redeemFeedback && (
              <Text
                style={[
                  styles.redeemFeedbackText,
                  {
                    color:
                      redeemFeedback.type === 'success' ? colors.success : colors.danger,
                  },
                ]}
              >
                {redeemFeedback.text}
              </Text>
            )}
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
              <Pressable
                onPress={() => router.push(`/user/${u.id}`)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
              >
                <UserAvatar profile={u} size={36} fallbackColor={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowName, { color: colors.text }]}>{u.display_name}</Text>
                  <Text style={[styles.rowHandle, { color: colors.textMuted }]}>@{u.username}</Text>
                </View>
              </Pressable>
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
                  <Pressable
                    onPress={() => sender && router.push(`/user/${sender.id}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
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
                  </Pressable>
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
                  <Pressable
                    onPress={() => friend && router.push(`/user/${friend.id}`)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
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
                  </Pressable>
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
                      confirmAction(
                        'Remove friend?',
                        `Remove ${friend?.display_name ?? 'this friend'}?`,
                        'Remove',
                        async () => {
                          await removeFriendship(f.id, demoMode);
                          loadFriends();
                        }
                      )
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
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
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
  inviteCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  inviteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ticketIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  inviteCreateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
  },
  inviteCreateText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inviteCreateBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  inviteCreateTextSecondary: {
    fontSize: 13,
    fontWeight: '700',
  },
  inviteCodesList: {
    gap: 8,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  codeText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  codeMeta: {
    fontSize: 11,
  },
  shareCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  shareIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareCodeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  redeemBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
  },
  redeemInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  redeemBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  redeemBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  redeemFeedbackText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
