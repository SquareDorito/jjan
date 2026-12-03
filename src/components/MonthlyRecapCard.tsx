import * as Haptics from 'expo-haptics';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { DrinkIcon } from '@/components/DrinkIcon';
import { DRINK_CATEGORIES, getDrinkById } from '@/constants/drinks';
import { useAppTheme } from '@/context/ThemeContext';
import { Checkin } from '@/types/models';

interface MonthlyRecapCardProps {
  posts: Checkin[];
  username?: string;
}

export function MonthlyRecapCard({ posts, username }: MonthlyRecapCardProps) {
  const { colors } = useAppTheme();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  const [monthOffset, setMonthOffset] = useState(0); // 0 = current month, -1 = last month, etc.
  const [copiedWeb, setCopiedWeb] = useState(false);

  const selectedDate = useMemo(
    () => new Date(currentYear, currentMonth + monthOffset, 1),
    [currentYear, currentMonth, monthOffset]
  );

  const selectedYear = selectedDate.getFullYear();
  const selectedMonthIndex = selectedDate.getMonth();
  const monthLabel = selectedDate.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const monthPosts = useMemo(
    () =>
      posts.filter((p) => {
        const d = new Date(p.created_at);
        return d.getFullYear() === selectedYear && d.getMonth() === selectedMonthIndex;
      }),
    [posts, selectedYear, selectedMonthIndex]
  );

  const stats = useMemo(() => {
    const drinkCounts = new Map<string, { drinkId: string; name: string; count: number }>();
    const spotCounts = new Map<string, number>();
    const buddyCounts = new Map<string, { username: string; displayName: string; count: number }>();
    const categoryCounts = new Map<string, number>();
    const activeDays = new Set<string>();
    let totalReactions = 0;

    for (const p of monthPosts) {
      const d = new Date(p.created_at);
      activeDays.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
      totalReactions += (p.reactions ?? []).length;

      const existingDrink = drinkCounts.get(p.drink_id);
      if (existingDrink) {
        existingDrink.count += 1;
      } else {
        drinkCounts.set(p.drink_id, {
          drinkId: p.drink_id,
          name: p.drink_name,
          count: 1,
        });
      }

      categoryCounts.set(p.drink_category, (categoryCounts.get(p.drink_category) ?? 0) + 1);

      const loc = p.location_name?.trim();
      if (loc) {
        spotCounts.set(loc, (spotCounts.get(loc) ?? 0) + 1);
      }

      for (const tag of p.tags ?? []) {
        const handle = tag.profile?.username;
        if (!handle) continue;
        const existingBuddy = buddyCounts.get(tag.tagged_user_id);
        if (existingBuddy) {
          existingBuddy.count += 1;
        } else {
          buddyCounts.set(tag.tagged_user_id, {
            username: handle,
            displayName: tag.profile?.display_name ?? handle,
            count: 1,
          });
        }
      }
    }

    const topDrink =
      Array.from(drinkCounts.values()).sort((a, b) => b.count - a.count)[0] ?? null;

    const topSpotEntry =
      Array.from(spotCounts.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;
    const topSpot = topSpotEntry
      ? { name: topSpotEntry[0], count: topSpotEntry[1] }
      : null;

    const topBuddy =
      Array.from(buddyCounts.values()).sort((a, b) => b.count - a.count)[0] ?? null;

    const topCategories = Array.from(categoryCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([catId, count]) => ({
        id: catId,
        label: DRINK_CATEGORIES.find((c) => c.id === catId)?.label ?? catId,
        count,
      }));

    return {
      totalPours: monthPosts.length,
      nightsOut: activeDays.size,
      totalReactions,
      topDrink,
      topSpot,
      topBuddy,
      topCategories,
    };
  }, [monthPosts]);

  const handleShare = async () => {
    if (stats.totalPours === 0) return;
    Haptics.selectionAsync().catch(() => {});

    const lines = [
      `🍻 My ${monthLabel} Jjan! Recap${username ? ` (@${username})` : ''}`,
      `• ${stats.totalPours} ${stats.totalPours === 1 ? 'Jjan' : 'Jjans'} across ${stats.nightsOut} ${stats.nightsOut === 1 ? 'night' : 'nights'}`,
    ];
    if (stats.topDrink) {
      lines.push(`• Top pour: ${stats.topDrink.name} (×${stats.topDrink.count})`);
    }
    if (stats.topSpot) {
      lines.push(`• Favorite spot: ${stats.topSpot.name}`);
    }
    if (stats.topBuddy) {
      lines.push(`• Top drinking buddy: @${stats.topBuddy.username}`);
    }
    lines.push('Cheers! 짠');

    const message = lines.join('\n');

    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(message).catch(() => {});
        setCopiedWeb(true);
        setTimeout(() => setCopiedWeb(false), 2000);
      }
      return;
    }

    await Share.share({ message }).catch(() => {});
  };

  const topDrinkMeta = stats.topDrink ? getDrinkById(stats.topDrink.drinkId) : null;
  const canGoForward = monthOffset < 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Card Header + Month Selector */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={[styles.sparkleBadge, { backgroundColor: colors.accentSoft }]}>
            <Sparkles size={14} color={colors.accent} />
          </View>
          <View>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>MONTHLY RECAP</Text>
            <Text style={[styles.monthTitle, { color: colors.text }]}>{monthLabel}</Text>
          </View>
        </View>

        <View style={styles.monthControls}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setMonthOffset((m) => m - 1);
            }}
            style={[styles.navBtn, { backgroundColor: colors.surfaceElevated }]}
            hitSlop={6}
            accessibilityLabel="Previous month"
          >
            <ChevronLeft size={16} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => {
              if (!canGoForward) return;
              Haptics.selectionAsync().catch(() => {});
              setMonthOffset((m) => Math.min(0, m + 1));
            }}
            disabled={!canGoForward}
            style={[
              styles.navBtn,
              {
                backgroundColor: colors.surfaceElevated,
                opacity: canGoForward ? 1 : 0.35,
              },
            ]}
            hitSlop={6}
            accessibilityLabel="Next month"
          >
            <ChevronRight size={16} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {stats.totalPours === 0 ? (
        <View style={[styles.emptyWrap, { backgroundColor: colors.surfaceElevated }]}>
          <Calendar size={18} color={colors.textMuted} />
          <Text style={[styles.emptyText, { color: colors.textMuted }]}>
            No pours logged in {monthLabel} yet.
          </Text>
        </View>
      ) : (
        <>
          {/* Headline Stats */}
          <View style={styles.metricsRow}>
            <View style={[styles.metricTile, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {stats.totalPours}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Jjans</Text>
            </View>
            <View style={[styles.metricTile, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {stats.nightsOut}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                {stats.nightsOut === 1 ? 'Night Out' : 'Nights Out'}
              </Text>
            </View>
            <View style={[styles.metricTile, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {stats.totalReactions}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Reactions</Text>
            </View>
          </View>

          {/* Highlights */}
          <View style={styles.highlightsList}>
            {stats.topDrink && topDrinkMeta && (
              <View
                style={[
                  styles.highlightRow,
                  { backgroundColor: colors.accentSoft, borderColor: colors.accent },
                ]}
              >
                <DrinkIcon
                  icon={topDrinkMeta.icon}
                  liquidColor={topDrinkMeta.liquidColor}
                  strokeColor={colors.text}
                  size={24}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.highlightLabel, { color: colors.textSecondary }]}>
                    Top Pour
                  </Text>
                  <Text style={[styles.highlightValue, { color: colors.text }]}>
                    {stats.topDrink.name} · ×{stats.topDrink.count}
                  </Text>
                </View>
              </View>
            )}

            {stats.topSpot && (
              <View
                style={[
                  styles.highlightRow,
                  { backgroundColor: colors.surfaceElevated, borderColor: 'transparent' },
                ]}
              >
                <MapPin size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.highlightLabel, { color: colors.textSecondary }]}>
                    Favorite Spot
                  </Text>
                  <Text numberOfLines={1} style={[styles.highlightValue, { color: colors.text }]}>
                    {stats.topSpot.name}
                    {stats.topSpot.count > 1 ? ` · ×${stats.topSpot.count}` : ''}
                  </Text>
                </View>
              </View>
            )}

            {stats.topBuddy && (
              <View
                style={[
                  styles.highlightRow,
                  { backgroundColor: colors.surfaceElevated, borderColor: 'transparent' },
                ]}
              >
                <Users size={18} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.highlightLabel, { color: colors.textSecondary }]}>
                    Top Drinking Buddy
                  </Text>
                  <Text numberOfLines={1} style={[styles.highlightValue, { color: colors.text }]}>
                    {stats.topBuddy.displayName} (@{stats.topBuddy.username})
                    {stats.topBuddy.count > 1 ? ` · ×${stats.topBuddy.count}` : ''}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Category Mix Pills */}
          {stats.topCategories.length > 0 && (
            <View style={styles.catRow}>
              {stats.topCategories.map((cat) => (
                <View
                  key={cat.id}
                  style={[styles.catPill, { backgroundColor: colors.surfaceElevated }]}
                >
                  <Text style={[styles.catPillText, { color: colors.textSecondary }]}>
                    {cat.label}
                  </Text>
                  <Text style={[styles.catPillCount, { color: colors.accent }]}>
                    {Math.round((cat.count / stats.totalPours) * 100)}%
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Share Recap CTA */}
          <Pressable
            onPress={handleShare}
            style={({ pressed }) => [
              styles.shareBtn,
              { backgroundColor: colors.accent },
              pressed && { opacity: 0.88 },
            ]}
          >
            {copiedWeb ? (
              <Check size={15} color={colors.accentText} />
            ) : (
              <Share2 size={15} color={colors.accentText} />
            )}
            <Text style={[styles.shareBtnText, { color: colors.accentText }]}>
              {copiedWeb ? 'Recap Copied!' : `Share ${monthLabel.split(' ')[0]} Recap`}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sparkleBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  monthControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 20,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '500',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 2,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  highlightsList: {
    gap: 8,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  highlightLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  highlightValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  catRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  catPillCount: {
    fontSize: 12,
    fontWeight: '800',
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    borderRadius: 12,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
