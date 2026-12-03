import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Send,
  Smartphone,
  Trash2,
  Users,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DrinkIcon } from '@/components/DrinkIcon';
import { DualPhotoView } from '@/components/DualPhotoView';
import { NativeMap } from '@/components/NativeMap';
import { UserAvatar } from '@/components/UserAvatar';
import { getDrinkById, getDrinkCategoryLabel } from '@/constants/drinks';
import { PRIMARY_CHEERS_EMOJI } from '@/constants/reactions';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import {
  addComment,
  deleteCheckin,
  deleteComment,
  fetchCheckinById,
  toggleCommentLike,
  toggleReaction,
} from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { formatRelativeTime } from '@/lib/time';
import { Checkin, Comment } from '@/types/models';

function formatFullTimestamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { profile, demoMode } = useAuth();

  const [checkin, setCheckin] = useState<Checkin | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  const isWeb = Platform.OS === 'web';
  const checkinId = Array.isArray(id) ? id[0] : id;

  const loadPost = useCallback(async () => {
    if (!checkinId) {
      setLoading(false);
      return;
    }
    try {
      const data = await fetchCheckinById(checkinId, demoMode);
      setCheckin(data);
    } catch {
      // keep existing state on transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [checkinId, demoMode]);

  useEffect(() => {
    loadPost();
  }, [loadPost]);

  const handleToggleReaction = async (emoji: string) => {
    if (!checkin || !profile || checkin.user_id === profile.id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await toggleReaction(checkin.id, profile.id, emoji, demoMode);
    loadPost();
  };

  const handleToggleCommentLike = async (comment: Comment) => {
    if (!checkin || !profile || comment.user_id === profile.id) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // Optimistic update
    setCheckin((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        comments: (prev.comments ?? []).map((cm) => {
          if (cm.id !== comment.id) return cm;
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
                    comment_id: comment.id,
                    user_id: profile.id,
                    created_at: new Date().toISOString(),
                  },
                ],
          };
        }),
      };
    });
    await toggleCommentLike(checkin.id, comment.id, profile.id, demoMode);
    loadPost();
  };

  const handleSendComment = async () => {
    if (!checkin || !profile || !commentText.trim() || sendingComment) return;
    setSendingComment(true);
    try {
      const created = await addComment(
        checkin.id,
        profile.id,
        commentText,
        demoMode,
        profile
      );
      setCommentText('');
      setCheckin((prev) =>
        prev ? { ...prev, comments: [...(prev.comments ?? []), created] } : prev
      );
      Haptics.selectionAsync().catch(() => {});
    } catch (err) {
      Alert.alert(
        'Could not post comment',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = (comment: Comment) => {
    if (!checkin) return;
    confirmAction('Delete comment?', 'Remove this comment from the post?', 'Delete', async () => {
      await deleteComment(comment.id, checkin.id, demoMode);
      setCheckin((prev) =>
        prev
          ? { ...prev, comments: (prev.comments ?? []).filter((c) => c.id !== comment.id) }
          : prev
      );
    });
  };

  const handleDeletePost = () => {
    if (!checkin) return;
    confirmAction(
      'Delete check-in?',
      'This will remove it from your friends’ feeds.',
      'Delete',
      async () => {
        await deleteCheckin(checkin.id, demoMode);
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)');
        }
      }
    );
  };

  const openInMaps = () => {
    if (!checkin || checkin.latitude == null || checkin.longitude == null) return;
    const label = encodeURIComponent(checkin.location_name || checkin.drink_name);
    const url =
      Platform.OS === 'web'
        ? `https://www.google.com/maps/search/?api=1&query=${checkin.latitude},${checkin.longitude}`
        : Platform.select({
            ios: `maps:0,0?q=${label}@${checkin.latitude},${checkin.longitude}`,
            android: `geo:0,0?q=${checkin.latitude},${checkin.longitude}(${label})`,
          });
    if (url) Linking.openURL(url);
  };

  const drink = checkin ? getDrinkById(checkin.drink_id) : null;
  const categoryLabel = useMemo(() => {
    if (!checkin) return '';
    return getDrinkCategoryLabel(checkin.drink_category);
  }, [checkin]);

  const reactions = checkin?.reactions ?? [];
  const tags = checkin?.tags ?? [];
  const comments = checkin?.comments ?? [];
  const isOwn = Boolean(checkin && profile && checkin.user_id === profile.id);
  const hasCoords = checkin?.latitude != null && checkin?.longitude != null;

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
        <Text style={[styles.headerTitle, { color: colors.text }]}>Pour Details</Text>
        {isOwn ? (
          <Pressable onPress={handleDeletePost} style={styles.headerActionBtn} hitSlop={8}>
            <Trash2 size={18} color={colors.textMuted} />
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : !checkin || !drink ? (
        <View style={styles.center}>
          <Text style={[styles.missingTitle, { color: colors.text }]}>
            Pour not found
          </Text>
          <Text style={[styles.missingSub, { color: colors.textMuted }]}>
            It may have been deleted or isn&apos;t visible to your account.
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadPost();
                }}
                tintColor={colors.accent}
              />
            }
          >
            {/* Author + Timestamp */}
            <Pressable
              onPress={() => router.push(`/user/${checkin.user_id}`)}
              style={({ pressed }) => [styles.authorBlock, pressed && { opacity: 0.75 }]}
            >
              <UserAvatar
                profile={checkin.profile}
                size={46}
                fallbackColor={colors.accent}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.authorName, { color: colors.text }]}>
                  {checkin.profile?.display_name ?? 'Friend'}
                </Text>
                <Text style={[styles.authorSub, { color: colors.textMuted }]}>
                  @{checkin.profile?.username ?? 'friend'} · {formatRelativeTime(checkin.created_at)}
                </Text>
              </View>
            </Pressable>

            {/* 1. Dual Photo + Note */}
            {(checkin.back_photo_url || checkin.front_photo_url) && (
              <DualPhotoView
                backPhotoUri={checkin.back_photo_url}
                frontPhotoUri={checkin.front_photo_url}
              />
            )}

            {checkin.note ? (
              <Text style={[styles.note, { color: colors.text }]}>{checkin.note}</Text>
            ) : null}

            {/* 2. Cheers Reaction + Who Reacted */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionLabelRow}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  CHEERS ({reactions.length})
                </Text>
              </View>

              {!isOwn ? (
                <View style={styles.reactionGrid}>
                  {(() => {
                    const matching = reactions.filter((r) => r.emoji === PRIMARY_CHEERS_EMOJI);
                    const reacted = matching.some((r) => r.user_id === profile?.id);
                    return (
                      <Pressable
                        onPress={() => handleToggleReaction(PRIMARY_CHEERS_EMOJI)}
                        accessibilityLabel="Jjan! cheers"
                        style={({ pressed }) => [
                          styles.reactionChip,
                          {
                            backgroundColor: reacted
                              ? colors.accentSoft
                              : colors.surfaceElevated,
                            borderColor: reacted ? colors.accent : 'transparent',
                          },
                          pressed && { transform: [{ scale: 0.94 }] },
                        ]}
                      >
                        <Text style={styles.reactionEmoji}>{PRIMARY_CHEERS_EMOJI}</Text>
                        {matching.length > 0 && (
                          <Text
                            style={[
                              styles.reactionCount,
                              { color: reacted ? colors.accent : colors.textSecondary },
                            ]}
                          >
                            {matching.length}
                          </Text>
                        )}
                      </Pressable>
                    );
                  })()}
                </View>
              ) : reactions.length === 0 ? (
                <Text style={[styles.noCommentsText, { color: colors.textMuted }]}>
                  No cheers yet — waiting on the crew 🍻
                </Text>
              ) : null}

              {reactions.length > 0 && (
                <View
                  style={[
                    styles.whoReactedList,
                    !isOwn && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 10 },
                  ]}
                >
                  {reactions.map((r) => {
                    const reactorProfile =
                      r.profile ??
                      (r.user_id === profile?.id
                        ? profile
                        : r.user_id === checkin.user_id
                        ? checkin.profile
                        : undefined);
                    return (
                      <Pressable
                        key={r.id}
                        onPress={() => router.push(`/user/${r.user_id}`)}
                        style={({ pressed }) => [
                          styles.whoReactedRow,
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <UserAvatar
                          profile={reactorProfile}
                          size={22}
                          fallbackColor={colors.accent}
                        />
                        <Text style={[styles.whoReactedName, { color: colors.text }]}>
                          {reactorProfile?.display_name ?? 'Friend'}
                        </Text>
                        <Text style={[styles.whoReactedHandle, { color: colors.textMuted }]}>
                          @{reactorProfile?.username ?? 'friend'}
                        </Text>
                        <Text style={styles.whoReactedEmoji}>{r.emoji}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* 3. Full Comments Thread */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionLabelRow}>
                <MessageCircle size={14} color={colors.accent} />
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                  COMMENTS ({comments.length})
                </Text>
              </View>

              {comments.length === 0 ? (
                <Text style={[styles.noCommentsText, { color: colors.textMuted }]}>
                  {isWeb
                    ? 'No comments yet.'
                    : 'No comments yet — be the first to hype up this pour!'}
                </Text>
              ) : (
                <View style={styles.commentsList}>
                  {comments.map((cm) => {
                    const commenterProfile =
                      cm.profile ??
                      (cm.user_id === profile?.id
                        ? profile
                        : cm.user_id === checkin.user_id
                        ? checkin.profile
                        : undefined);
                    const canDelete =
                      Boolean(profile) &&
                      (cm.user_id === profile?.id || checkin.user_id === profile?.id);
                    const cmLikes = cm.likes ?? [];
                    const isOwnComment = Boolean(profile && cm.user_id === profile.id);
                    const hasLikedComment = Boolean(
                      profile && cmLikes.some((l) => l.user_id === profile.id)
                    );
                    return (
                      <View
                        key={cm.id}
                        style={[
                          styles.commentRow,
                          { borderBottomColor: colors.border },
                        ]}
                      >
                        <Pressable onPress={() => router.push(`/user/${cm.user_id}`)}>
                          <UserAvatar
                            profile={commenterProfile}
                            size={30}
                            fallbackColor={colors.accent}
                          />
                        </Pressable>
                        <View style={styles.commentBodyWrap}>
                          <Pressable
                            onPress={() => router.push(`/user/${cm.user_id}`)}
                            style={styles.commentHeaderRow}
                          >
                            <Text style={[styles.commentAuthor, { color: colors.text }]}>
                              {commenterProfile?.display_name ?? 'Friend'}
                            </Text>
                            <Text style={[styles.commentHandle, { color: colors.textMuted }]}>
                              @{commenterProfile?.username ?? 'friend'} ·{' '}
                              {formatRelativeTime(cm.created_at)}
                            </Text>
                          </Pressable>
                          <Text style={[styles.commentBody, { color: colors.text }]}>
                            {cm.body}
                          </Text>
                        </View>
                        <View style={styles.commentActions}>
                          {isOwnComment ? (
                            cmLikes.length > 0 ? (
                              <View style={styles.commentHeartStatic}>
                                <Text style={styles.commentHeartEmoji}>❤️</Text>
                                <Text
                                  style={[styles.commentHeartCount, { color: colors.textMuted }]}
                                >
                                  {cmLikes.length}
                                </Text>
                              </View>
                            ) : null
                          ) : (
                            <Pressable
                              onPress={() => handleToggleCommentLike(cm)}
                              hitSlop={8}
                              accessibilityLabel={
                                hasLikedComment ? 'Unlike comment' : 'Like comment'
                              }
                              style={({ pressed }) => [
                                styles.commentHeartBtn,
                                pressed && { transform: [{ scale: 0.9 }] },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.commentHeartEmoji,
                                  !hasLikedComment && { opacity: 0.6 },
                                ]}
                              >
                                {hasLikedComment ? '❤️' : '🤍'}
                              </Text>
                              {cmLikes.length > 0 && (
                                <Text
                                  style={[
                                    styles.commentHeartCount,
                                    {
                                      color: hasLikedComment
                                        ? colors.accent
                                        : colors.textSecondary,
                                    },
                                  ]}
                                >
                                  {cmLikes.length}
                                </Text>
                              )}
                            </Pressable>
                          )}
                          {canDelete && (
                            <Pressable
                              onPress={() => handleDeleteComment(cm)}
                              hitSlop={8}
                              style={styles.commentDeleteBtn}
                            >
                              <Trash2 size={14} color={colors.textMuted} />
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* 4. Drink Summary Banner */}
            <View
              style={[
                styles.drinkBanner,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.drinkIconBox, { backgroundColor: colors.surfaceElevated }]}>
                <DrinkIcon
                  icon={drink.icon}
                  liquidColor={drink.liquidColor}
                  strokeColor={colors.text}
                  size={30}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.drinkTitle, { color: colors.text }]}>
                  {checkin.drink_name}
                </Text>
                <View style={styles.drinkMetaRow}>
                  <Text style={[styles.drinkCategory, { color: colors.accent }]}>
                    {categoryLabel}
                  </Text>
                  <Text style={[styles.dotSep, { color: colors.textMuted }]}>·</Text>
                  <Clock size={12} color={colors.textMuted} />
                  <Text style={[styles.exactTime, { color: colors.textMuted }]}>
                    {formatFullTimestamp(checkin.created_at)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Drinking With Tags */}
            {tags.length > 0 && (
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.sectionLabelRow}>
                  <Users size={14} color={colors.accent} />
                  <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
                    DRINKING WITH ({tags.length})
                  </Text>
                </View>
                <View style={styles.tagPillsWrap}>
                  {tags.map((tag) => (
                    <Pressable
                      key={tag.tagged_user_id}
                      onPress={() => router.push(`/user/${tag.tagged_user_id}`)}
                      style={({ pressed }) => [
                        styles.tagPill,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <UserAvatar
                        profile={tag.profile}
                        size={24}
                        fallbackColor={colors.accent}
                      />
                      <Text style={[styles.tagPillName, { color: colors.text }]}>
                        {tag.profile?.display_name ?? 'Friend'}
                      </Text>
                      <Text style={[styles.tagPillHandle, { color: colors.textMuted }]}>
                        @{tag.profile?.username ?? 'friend'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {/* 5. Location & Mini Map Card */}
            {(hasCoords || checkin.location_name) && (
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.locationHeader}>
                  <View style={styles.locationTitleRow}>
                    <MapPin size={15} color={colors.accent} />
                    <Text
                      numberOfLines={1}
                      style={[styles.locationName, { color: colors.text }]}
                    >
                      {checkin.location_name || 'Pinned Spot'}
                    </Text>
                  </View>
                  {hasCoords && (
                    <Pressable
                      onPress={openInMaps}
                      style={[styles.openMapBtn, { backgroundColor: colors.surfaceElevated }]}
                    >
                      <ExternalLink size={12} color={colors.accent} />
                      <Text style={[styles.openMapText, { color: colors.accent }]}>Maps</Text>
                    </Pressable>
                  )}
                </View>
                {hasCoords && (
                  <View style={[styles.miniMapWrap, { borderColor: colors.border }]}>
                    <NativeMap
                      isDark={isDark}
                      pinColor={colors.accent}
                      initialRegion={{
                        latitude: checkin.latitude!,
                        longitude: checkin.longitude!,
                        latitudeDelta: 0.01,
                        longitudeDelta: 0.01,
                      }}
                      pins={[
                        {
                          id: checkin.id,
                          latitude: checkin.latitude!,
                          longitude: checkin.longitude!,
                          title: checkin.location_name || checkin.drink_name,
                        },
                      ]}
                    />
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Bottom Composer (Mobile) or View-Only Banner (Web) */}
          {isWeb ? (
            <View
              style={[
                styles.webComposerNote,
                { backgroundColor: colors.surface, borderTopColor: colors.border },
              ]}
            >
              <Smartphone size={14} color={colors.textMuted} />
              <Text style={[styles.webComposerText, { color: colors.textMuted }]}>
                Web is view-only — open Jjan! on mobile to drop a comment.
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.composerBar,
                { backgroundColor: colors.surface, borderTopColor: colors.border },
              ]}
            >
              <TextInput
                value={commentText}
                onChangeText={setCommentText}
                placeholder="Drop a comment..."
                placeholderTextColor={colors.textMuted}
                maxLength={280}
                returnKeyType="send"
                onSubmitEditing={handleSendComment}
                editable={!sendingComment}
                style={[
                  styles.composerInput,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <Pressable
                onPress={handleSendComment}
                disabled={!commentText.trim() || sendingComment}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: commentText.trim()
                      ? colors.accent
                      : colors.surfaceElevated,
                  },
                ]}
              >
                {sendingComment ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <Send
                    size={16}
                    color={commentText.trim() ? colors.accentText : colors.textMuted}
                  />
                )}
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerActionBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 6,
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
    gap: 14,
    paddingBottom: 28,
    maxWidth: 600,
    width: '100%',
    alignSelf: 'center',
  },
  authorBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorName: {
    fontSize: 18,
    fontWeight: '800',
  },
  authorSub: {
    fontSize: 13,
    marginTop: 1,
  },
  drinkBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  drinkIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drinkTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  drinkMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  drinkCategory: {
    fontSize: 12,
    fontWeight: '700',
  },
  dotSep: {
    fontSize: 12,
  },
  exactTime: {
    fontSize: 12,
  },
  note: {
    fontSize: 16,
    lineHeight: 23,
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  tagPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 5,
    paddingRight: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagPillName: {
    fontSize: 13,
    fontWeight: '600',
  },
  tagPillHandle: {
    fontSize: 12,
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  locationName: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  openMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  openMapText: {
    fontSize: 12,
    fontWeight: '700',
  },
  miniMapWrap: {
    height: 156,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  reactionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reactionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  reactionEmoji: {
    fontSize: 15,
  },
  reactionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  whoReactedList: {
    gap: 8,
  },
  whoReactedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  whoReactedName: {
    fontSize: 13,
    fontWeight: '600',
  },
  whoReactedHandle: {
    fontSize: 12,
    flex: 1,
  },
  whoReactedEmoji: {
    fontSize: 15,
  },
  noCommentsText: {
    fontSize: 13,
    lineHeight: 19,
  },
  commentsList: {
    gap: 10,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  commentBodyWrap: {
    flex: 1,
    gap: 3,
  },
  commentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  commentAuthor: {
    fontSize: 13,
    fontWeight: '700',
  },
  commentHandle: {
    fontSize: 11,
  },
  commentBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  commentHeartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
  commentHeartStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  commentHeartEmoji: {
    fontSize: 13,
  },
  commentHeartCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  commentDeleteBtn: {
    padding: 4,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  composerInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webComposerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  webComposerText: {
    fontSize: 13,
  },
});
