import { MapPin as MapPinIcon } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

export interface MapPin {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
  description?: string;
}

export interface NativeMapProps {
  initialRegion: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  pins: MapPin[];
  pinColor: string;
  isDark: boolean;
  showsUserLocation?: boolean;
  onPressPin?: (pinId: string) => void;
  onPressMap?: () => void;
}

/**
 * Web fallback for native maps so Expo Web bundles cleanly without react-native-maps.
 */
export function NativeMap({ pins, onPressPin }: NativeMapProps) {
  const { colors } = useAppTheme();

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
    >
      <Text style={[styles.heading, { color: colors.text }]}>
        Pinned Locations ({pins.length})
      </Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>
        Interactive native maps render on iOS & Android via Expo Go.
      </Text>
      <View style={styles.list}>
        {pins.map((pin) => (
          <Pressable
            key={pin.id}
            onPress={() => onPressPin?.(pin.id)}
            style={[
              styles.row,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <MapPinIcon size={18} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>
                {pin.title || 'Check-in'}
              </Text>
              <Text style={[styles.coords, { color: colors.textMuted }]}>
                {pin.description ? `${pin.description} · ` : ''}
                {pin.latitude.toFixed(4)}, {pin.longitude.toFixed(4)}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    gap: 10,
  },
  heading: {
    fontSize: 17,
    fontWeight: '700',
  },
  sub: {
    fontSize: 13,
    marginBottom: 8,
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  coords: {
    fontSize: 12,
  },
});
