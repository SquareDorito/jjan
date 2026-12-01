import * as Haptics from 'expo-haptics';
import { MapPin, Trash2 } from 'lucide-react-native';
import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { DrinkIcon } from '@/components/DrinkIcon';
import { DualPhotoView } from '@/components/DualPhotoView';
import { getDrinkById } from '@/constants/drinks';
import { useAppTheme } from '@/context/ThemeContext';
import { formatRelativeTime } from '@/lib/time';
import { Checkin } from '@/types/models';

interface CheckinCardProps {
  checkin: Checkin;
  currentUserId: string;
  onPressLocation: (checkin: Checkin) => void;
  onToggleCheers: (checkinId: string) => void;
  onDelete?: (checkinId: string) => void;
}

export function CheckinCard({
  checkin,
  currentUserId,
  onPressLocation,
  onToggleCheers,
  onDelete,
}: CheckinCardProps) {
  const { colors } = useAppTheme();
  const drink = getDrinkById(checkin.drink_id);
  const author = checkin.profile;
  const initials = (author?.display_name ?? author?.username ?? '?')
    .slice(0, 2)
    .toUpperCase();

  const reactions = checkin.reactions ?? [];
  const cheersCount = reactions.filter((r) => r.emoji === '🍻').length;
  const hasCheered = reactions.some(
    (r) => r.emoji === '🍻' && r.user_id === currentUserId
  );

  const isOwn = checkin.user_id === currentUserId;
  const hasCoords = checkin.latitude != null && checkin.longitude != null;

  const confirmDelete = () => {
    if (!onDelete) return;
    Alert.alert('Delete check-in?', 'This will remove it from your friends’ feeds.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(checkin.id) },
    ]);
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
        <View style={styles.authorRow}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: author?.avatar_color ?? colors.accent },
            ]}
          >
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.authorMeta}>
            <Text style={[styles.authorName, { color: colors.text }]}>
              {author?.display_name ?? 'Friend'}
            </Text>
            <Text style={[styles.timeText, { color: colors.textMuted }]}>
              @{author?.username ?? 'friend'} · {formatRelativeTime(checkin.created_at)}
            </Text>
          </View>
        </View>

        <View style={[styles.drinkPill, { backgroundColor: colors.surfaceElevated }]}>
          <DrinkIcon
            icon={drink.icon}
            liquidColor={drink.liquidColor}
            strokeColor={colors.text}
            size={20}
          />
          <Text style={[styles.drinkPillText, { color: colors.text }]}>
            {checkin.drink_name}
          </Text>
        </View>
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
        <Text style={[styles.note, { color: colors.text }]}>{checkin.note}</Text>
      ) : null}

      {/* Footer: Location Pin Chip + Cheers Reaction */}
      <View style={styles.footer}>
        {hasCoords || checkin.location_name ? (
          <Pressable
            disabled={!hasCoords}
            onPress={() => hasCoords && onPressLocation(checkin)}
            style={({ pressed }) => [
              styles.locationChip,
              { backgroundColor: colors.surfaceElevated },
              pressed && { opacity: 0.75 },
            ]}
          >
            <MapPin size={14} color={colors.accent} />
            <Text
              numberOfLines={1}
              style={[styles.locationText, { color: colors.textSecondary }]}
            >
              {checkin.location_name || 'View pin'}
            </Text>
          </Pressable>
        ) : (
          <View />
        )}

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onToggleCheers(checkin.id);
            }}
            style={({ pressed }) => [
              styles.cheersBtn,
              {
                backgroundColor: hasCheered ? colors.accentSoft : colors.surfaceElevated,
                borderColor: hasCheered ? colors.accent : 'transparent',
              },
              pressed && { transform: [{ scale: 0.95 }] },
            ]}
          >
            <Text style={styles.cheersEmoji}>🍻</Text>
            <Text
              style={[
                styles.cheersCount,
                { color: hasCheered ? colors.accent : colors.textSecondary },
              ]}
            >
              {cheersCount > 0 ? cheersCount : 'jjan'}
            </Text>
          </Pressable>

          {isOwn && onDelete && (
            <Pressable onPress={confirmDelete} style={styles.deleteBtn} hitSlop={8}>
              <Trash2 size={16} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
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
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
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
  note: {
    fontSize: 15,
    lineHeight: 21,
  },
  footer: {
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
    maxWidth: '62%',
  },
  locationText: {
    fontSize: 12,
    fontWeight: '500',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cheersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  cheersEmoji: {
    fontSize: 14,
  },
  cheersCount: {
    fontSize: 13,
    fontWeight: '600',
  },
  deleteBtn: {
    padding: 6,
  },
});
