import { useFocusEffect, useRouter } from 'expo-router';
import { List, Map as MapIcon, MapPin, Plus, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { CheckinCard } from '@/components/CheckinCard';
import { DrinkIcon } from '@/components/DrinkIcon';
import { LocationPinModal } from '@/components/LocationPinModal';
import { NativeMap } from '@/components/NativeMap';
import { getDrinkById } from '@/constants/drinks';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { deleteCheckin, fetchFeedCheckins, toggleReaction } from '@/lib/api';
import { formatRelativeTime } from '@/lib/time';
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
  }, [demoMode]);

  useFocusEffect(
    useCallback(() => {
      loadFeed();
    }, [loadFeed])
  );

  const handleToggleCheers = async (checkinId: string) => {
    if (!profile) return;
    await toggleReaction(checkinId, profile.id, '🍻', demoMode);
    loadFeed();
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
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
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

          <Pressable
            onPress={() => router.push('/(tabs)/checkin')}
            style={[styles.newBtn, { backgroundColor: colors.accent }]}
          >
            <Plus size={16} color={colors.accentText} strokeWidth={2.5} />
            <Text style={[styles.newBtnText, { color: colors.accentText }]}>Pour</Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : viewMode === 'scroll' ? (
        <FlatList
          data={checkins}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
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
              onToggleCheers={handleToggleCheers}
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
                styles.floatingCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardDrinkRow}>
                  <DrinkIcon
                    icon={selectedMapDrink.icon}
                    liquidColor={selectedMapDrink.liquidColor}
                    strokeColor={colors.text}
                    size={26}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      {selectedMapPin.profile?.display_name ?? 'Friend'} ·{' '}
                      {selectedMapPin.drink_name}
                    </Text>
                    <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                      {formatRelativeTime(selectedMapPin.created_at)}
                    </Text>
                  </View>
                </View>
                <Pressable onPress={() => setSelectedMapPin(null)} hitSlop={10}>
                  <X size={18} color={colors.textMuted} />
                </Pressable>
              </View>

              {selectedMapPin.location_name ? (
                <View style={styles.locRow}>
                  <MapPin size={14} color={colors.accent} />
                  <Text style={[styles.locText, { color: colors.textSecondary }]}>
                    {selectedMapPin.location_name}
                  </Text>
                </View>
              ) : null}

              {selectedMapPin.note ? (
                <Text style={[styles.noteText, { color: colors.text }]}>
                  {selectedMapPin.note}
                </Text>
              ) : null}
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
    gap: 8,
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
    paddingHorizontal: 10,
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
    paddingHorizontal: 12,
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
  floatingCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 18,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardDrinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardMeta: {
    fontSize: 12,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locText: {
    fontSize: 13,
    fontWeight: '500',
  },
  noteText: {
    fontSize: 14,
    lineHeight: 19,
  },
});
