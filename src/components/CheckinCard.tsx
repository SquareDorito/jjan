import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  ChevronRight,
  MapPin,
  MessageCircle,
  Trash2,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { DrinkIcon } from '@/components/DrinkIcon';
import { DualPhotoView } from '@/components/DualPhotoView';
import { UserAvatar } from '@/components/UserAvatar';
import { getDrinkById } from '@/constants/drinks';
import { PRIMARY_CHEERS_EMOJI } from '@/constants/reactions';
import { useAppTheme } from '@/context/ThemeContext';
import { confirmAction } from '@/lib/confirm';
import { formatRelativeTime } from '@/lib/time';
import { Checkin } from '@/types/models';

interface CheckinCardProps {
  checkin: Checkin;
  currentUserId: string;
  onPressLocation: (checkin: Checkin) => void;
  onPressPost?: (checkin: Checkin) => void;
  onPressUser?: (userId: string) => void;
  onToggleReaction: (checkinId: string, emoji: string) => void;
  onToggleCommentLike?: (checkinId: string, commentId: string) => void;
  onDelete?: (checkinId: string) => void;
}

export function CheckinCard({
  checkin,
  currentUserId,
  onPressLocation,
  onPressPost,
  onPressUser,
  onToggleReaction,
  onToggleCommentLike,
  onDelete,
}: CheckinCardProps) {
  const { colors } = useAppTheme();
  const router = useRouter();

  const drink = getDrinkById(checkin.drink_id);
  const author = checkin.profile;
  const reactions = checkin.reactions ?? [];
  const tags = checkin.tags ?? [];
  const comments = checkin.comments ?? [];
  const latestComment = comments.length > 0 ? comments[comments.length - 1] : null;
  const extraCommentCount = Math.max(0, comments.length - 1);

  const isOwn = checkin.user_id === currentUserId;
  const hasCoords = checkin.latitude != null && checkin.longitude != null;
  const isWeb = Platform.OS === 'web';

  const cheersReactions = reactions.filter((r) => r.emoji === PRIMARY_CHEERS_EMOJI);
  const cheersCount = cheersReactions.length;
  const hasCheered = cheersReactions.some((r) => r.user_id === currentUserId);

  const confirmDelete = () => {
    if (!onDelete) return;
    confirmAction(
      'Delete check-in?',
      'This will remove it from your friends’ feeds.',
      'Delete',
      () => onDelete(checkin.id)
    );
  };

  const handleReact = (emoji: string) => {
    if (isOwn) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onToggleReaction(checkin.id, emoji);
  };

  const handleLikeComment = (commentId: string) => {
    if (!onToggleCommentLike) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onToggleCommentLike(checkin.id, commentId);
  };

  const handleOpenPost = () => {
    onPressPost?.(checkin);
  };

  const handleOpenUser = (userId?: string) => {
    if (!userId) return;
    if (onPressUser) {
      onPressUser(userId);
    } else {
      router.push(`/user/${userId}`);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Header: Avatar + Author + Time + Drink Badge */}
      <View style={styles.header}>
        <Pressable
          onPress={() => handleOpenUser(checkin.user_id)}
          style={({ pressed }) => [styles.authorRow, pressed && { opacity: 0.75 }]}
        >
          <UserAvatar profile={author} size={36} fallbackColor={colors.accent} />
          <View style={styles.authorMeta}>
            <Text style={[styles.authorName, { color: colors.text }]}>
              {author?.display_name ?? 'Friend'}
            </Text>
            <Text style={[styles.timeText, { color: colors.textMuted }]}>
              @{author?.username ?? 'friend'} · {formatRelativeTime(checkin.created_at)}
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={handleOpenPost}
          style={[styles.drinkPill, { backgroundColor: colors.surfaceElevated }]}
        >
          <DrinkIcon
            icon={drink.icon}
            liquidColor={drink.liquidColor}
            strokeColor={colors.text}
            size={20}
          />
          <Text style={[styles.drinkPillText, { color: colors.text }]}>
            {checkin.drink_name}
          </Text>
        </Pressable>
      </View>

      {/* BeReal-style Dual Photo */}
      {(checkin.back_photo_url || checkin.front_photo_url) && (
        <DualPhotoView
          backPhotoUri={checkin.back_photo_url}
          frontPhotoUri={checkin.front_photo_url}
        />
      )}

      {/* Optional Note */}
      {checkin.note ? (
        <Pressable onPress={handleOpenPost}>
          <Text style={[styles.note, { color: colors.text }]}>{checkin.note}</Text>
        </Pressable>
      ) : null}

      {/* Cheers Reaction + Comment / Delete Actions */}
      <View style={styles.actionsBar}>
        <View style={styles.reactionsRow}>
          {isOwn ? (
            <Pressable
              disabled={cheersCount === 0 || !onPressPost}
              onPress={handleOpenPost}
              accessibilityLabel={`Cheers received: ${cheersCount}`}
              style={({ pressed }) => [
                styles.reactionChip,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: 'transparent',
                  opacity: cheersCount === 0 ? 0.45 : 1,
                },
                pressed && cheersCount > 0 && { opacity: 0.75 },
              ]}
            >
              <Text style={styles.reactionEmoji}>{PRIMARY_CHEERS_EMOJI}</Text>
              {cheersCount > 0 && (
                <Text style={[styles.reactionCount, { color: colors.textSecondary }]}>
                  {cheersCount}
                </Text>
              )}
            </Pressable>
          ) : (
            <Pressable
              onPress={() => handleReact(PRIMARY_CHEERS_EMOJI)}
              accessibilityLabel="Jjan! cheers"
              style={({ pressed }) => [
                styles.reactionChip,
                {
                  backgroundColor: hasCheered ? colors.accentSoft : colors.surfaceElevated,
                  borderColor: hasCheered ? colors.accent : 'transparent',
                },
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <Text style={styles.reactionEmoji}>{PRIMARY_CHEERS_EMOJI}</Text>
              {cheersCount > 0 && (
                <Text
                  style={[
                    styles.reactionCount,
                    { color: hasCheered ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {cheersCount}
                </Text>
              )}
            </Pressable>
          )}
        </View>

        <View style={styles.metaRight}>
          {onPressPost && (
            <Pressable
              onPress={handleOpenPost}
              style={[styles.commentIconBtn, { backgroundColor: colors.surfaceElevated }]}
              hitSlop={6}
            >
              <MessageCircle size={14} color={colors.textSecondary} />
              {comments.length > 0 && (
                <Text style={[styles.commentCountText, { color: colors.textSecondary }]}>
                  {comments.length}
                </Text>
              )}
            </Pressable>
          )}
          {isOwn && onDelete && (
            <Pressable onPress={confirmDelete} style={styles.deleteBtn} hitSlop={8}>
              <Trash2 size={16} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Strava-style 1-Comment Preview + View More Comments */}
      {onPressPost && (
        <View style={[styles.commentPreviewBox, { borderTopColor: colors.border }]}>
          {latestComment ? (
            <>
              <View style={styles.previewCommentRow}>
                <Pressable onPress={() => handleOpenUser(latestComment.user_id)}>
                  <UserAvatar
                    profile={latestComment.profile}
                    size={22}
                    fallbackColor={colors.accent}
                  />
                </Pressable>
                <Pressable onPress={handleOpenPost} style={{ flex: 1 }}>
                  <Text
                    numberOfLines={2}
                    style={[styles.previewCommentText, { color: colors.text }]}
                  >
                    <Text
                      onPress={() => handleOpenUser(latestComment.user_id)}
                      style={styles.previewCommentAuthor}
                    >
                      @{latestComment.profile?.username ?? 'friend'}{' '}
                    </Text>
                    {latestComment.body}
                  </Text>
                </Pressable>
                <Text style={[styles.previewCommentTime, { color: colors.textMuted }]}>
                  {formatRelativeTime(latestComment.created_at)}
                </Text>
                {(() => {
                  const cmLikes = latestComment.likes ?? [];
                  const isOwnCm = latestComment.user_id === currentUserId;
                  const likedByMe = cmLikes.some((l) => l.user_id === currentUserId);
                  if (isOwnCm) {
                    return cmLikes.length > 0 ? (
                      <View style={styles.previewHeartStatic}>
                        <Text style={styles.previewHeartEmoji}>❤️</Text>
                        <Text style={[styles.previewHeartCount, { color: colors.textMuted }]}>
                          {cmLikes.length}
                        </Text>
                      </View>
                    ) : null;
                  }
                  if (!onToggleCommentLike) return null;
                  return (
                    <Pressable
                      onPress={() => handleLikeComment(latestComment.id)}
                      hitSlop={8}
                      accessibilityLabel={likedByMe ? 'Unlike comment' : 'Like comment'}
                      style={({ pressed }) => [
                        styles.previewHeartBtn,
                        pressed && { transform: [{ scale: 0.9 }] },
                      ]}
                    >
                      <Text
                        style={[
                          styles.previewHeartEmoji,
                          !likedByMe && { opacity: 0.6 },
                        ]}
                      >
                        {likedByMe ? '❤️' : '🤍'}
                      </Text>
                      {cmLikes.length > 0 && (
                        <Text
                          style={[
                            styles.previewHeartCount,
                            { color: likedByMe ? colors.accent : colors.textMuted },
                          ]}
                        >
                          {cmLikes.length}
                        </Text>
                      )}
                    </Pressable>
                  );
                })()}
              </View>

              {extraCommentCount > 0 ? (
                <Pressable onPress={handleOpenPost} style={styles.viewMoreRow} hitSlop={6}>
                  <Text style={[styles.viewMoreText, { color: colors.accent }]}>
                    View {extraCommentCount === 1 ? '1 more comment' : `all ${comments.length} comments`}
                  </Text>
                  <ChevronRight size={14} color={colors.accent} />
                </Pressable>
              ) : (
                <Pressable onPress={handleOpenPost} style={styles.viewMoreRow} hitSlop={6}>
                  <Text style={[styles.viewMoreMuted, { color: colors.textMuted }]}>
                    {isWeb ? 'View post details' : 'View details & reply'}
                  </Text>
                  <ChevronRight size={13} color={colors.textMuted} />
                </Pressable>
              )}
            </>
          ) : (
            <Pressable onPress={handleOpenPost} style={styles.emptyCommentRow} hitSlop={6}>
              <Text style={[styles.viewMoreMuted, { color: colors.textMuted }]}>
                {isWeb ? 'View post details' : 'Add a comment...'}
              </Text>
              <ChevronRight size={13} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      )}

      {/* Location + "Drinking With" Details Footer */}
      {(hasCoords || checkin.location_name || tags.length > 0) && (
        <View style={[styles.detailsFooter, { borderTopColor: colors.border }]}>
          {(hasCoords || checkin.location_name) && (
            <Pressable
              disabled={!hasCoords}
              onPress={() => hasCoords && onPressLocation(checkin)}
              style={({ pressed }) => [
                styles.locationChip,
                { backgroundColor: colors.surfaceElevated },
                pressed && { opacity: 0.75 },
              ]}
            >
              <MapPin size={13} color={colors.accent} />
              <Text
                numberOfLines={1}
                style={[styles.locationText, { color: colors.textSecondary }]}
              >
                {checkin.location_name || 'View pin'}
              </Text>
            </Pressable>
          )}

          {tags.length > 0 && (
            <View style={[styles.taggedRow, { backgroundColor: colors.surfaceElevated }]}>
              <Users size={13} color={colors.accent} />
              <Text numberOfLines={1} style={[styles.taggedText, { color: colors.textSecondary }]}>
                with{' '}
                {tags.map((t, idx) => (
                  <React.Fragment key={t.tagged_user_id}>
                    <Text
                      onPress={() => handleOpenUser(t.tagged_user_id)}
                      style={{ color: colors.text, fontWeight: '600' }}
                    >
                      @{t.profile?.username ?? 'friend'}
                    </Text>
                    {idx < tags.length - 1 ? ', ' : ''}
                  </React.Fragment>
                ))}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 11,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  authorMeta: {
    flex: 1,
  },
  authorName: {
    fontSize: 15,
    fontWeight: '600',
  },
  timeText: {
    fontSize: 12,
  },
  drinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  drinkPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  taggedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  taggedText: {
    fontSize: 12,
    flexShrink: 1,
  },
  note: {
    fontSize: 15,
    lineHeight: 21,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: '68%',
  },
  locationText: {
    fontSize: 12,
    fontWeight: '500',
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  commentIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
  },
  commentCountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 6,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  detailsFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 9,
  },
  reactionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  reactionEmoji: {
    fontSize: 14,
  },
  reactionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  commentPreviewBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 6,
  },
  previewCommentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  previewCommentText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  previewCommentAuthor: {
    fontWeight: '700',
  },
  previewCommentTime: {
    fontSize: 11,
    marginTop: 2,
  },
  previewHeartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  previewHeartStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
  previewHeartEmoji: {
    fontSize: 12,
  },
  previewHeartCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  viewMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 30,
    paddingTop: 1,
  },
  viewMoreText: {
    fontSize: 12,
    fontWeight: '700',
  },
  viewMoreMuted: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyCommentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
