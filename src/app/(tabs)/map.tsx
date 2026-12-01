import { useFocusEffect } from 'expo-router';
import { MapPin, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { DrinkIcon } from '@/components/DrinkIcon';
import { getDrinkById } from '@/constants/drinks';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { fetchFeedCheckins } from '@/lib/api';
import { formatRelativeTime } from '@/lib/time';
import { Checkin } from '@/types/models';

export default function MapScreen() {
  const { colors, isDark } = useAppTheme();
  const { demoMode } = useAuth();

  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Checkin | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchFeedCheckins(demoMode)
        .then(setCheckins)
        .catch(() => {})
        .finally(() => setLoading(false));
    }, [demoMode])
  );

  const pinnedCheckins = useMemo(
    () => checkins.filter((c) => c.latitude != null && c.longitude != null),
    [checkins]
  );

  const initialRegion = useMemo(() => {
    const first = pinnedCheckins[0];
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
  }, [pinnedCheckins]);

  const selectedDrink = selected ? getDrinkById(selected.drink_id) : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Map</Text>
        <Text style={[styles.headerSub, { color: colors.textMuted }]}>
          {pinnedCheckins.length} {pinnedCheckins.length === 1 ? 'pin' : 'pins'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : Platform.OS === 'web' ? (
        <View style={styles.center}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Map is native-only (iOS & Android)
          </Text>
          <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
            Open jjan in Expo Go on your phone to explore check-in pins.
          </Text>
        </View>
      ) : (
        <View style={styles.mapWrap}>
          <MapView
            style={StyleSheet.absoluteFill}
            userInterfaceStyle={isDark ? 'dark' : 'light'}
            initialRegion={initialRegion}
            showsUserLocation
          >
            {pinnedCheckins.map((item) => (
              <Marker
                key={item.id}
                coordinate={{
                  latitude: item.latitude!,
                  longitude: item.longitude!,
                }}
                pinColor={colors.accent}
                onPress={() => setSelected(item)}
              />
            ))}
          </MapView>

          {selected && selectedDrink && (
            <View
              style={[
                styles.floatingCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardDrinkRow}>
                  <DrinkIcon
                    icon={selectedDrink.icon}
                    liquidColor={selectedDrink.liquidColor}
                    strokeColor={colors.text}
                    size={26}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>
                      {selected.profile?.display_name ?? 'Friend'} · {selected.drink_name}
                    </Text>
                    <Text style={[styles.cardMeta, { color: colors.textMuted }]}>
                      {formatRelativeTime(selected.created_at)}
                    </Text>
                  </View>
                </View>
                <Pressable onPress={() => setSelected(null)} hitSlop={10}>
                  <X size={18} color={colors.textMuted} />
                </Pressable>
              </View>

              {selected.location_name ? (
                <View style={styles.locRow}>
                  <MapPin size={14} color={colors.accent} />
                  <Text style={[styles.locText, { color: colors.textSecondary }]}>
                    {selected.location_name}
                  </Text>
                </View>
              ) : null}

              {selected.note ? (
                <Text style={[styles.noteText, { color: colors.text }]}>
                  {selected.note}
                </Text>
              ) : null}
            </View>
          )}
        </View>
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
  headerSub: {
    fontSize: 13,
    fontWeight: '600',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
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
