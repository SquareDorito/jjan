import { ExternalLink, MapPin, X } from 'lucide-react-native';
import React from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { useAppTheme } from '@/context/ThemeContext';
import { Checkin } from '@/types/models';

interface LocationPinModalProps {
  checkin: Checkin | null;
  onClose: () => void;
}

export function LocationPinModal({ checkin, onClose }: LocationPinModalProps) {
  const { colors, isDark } = useAppTheme();

  if (!checkin || checkin.latitude == null || checkin.longitude == null) {
    return null;
  }

  const lat = checkin.latitude;
  const lng = checkin.longitude;
  const label = checkin.location_name || `${checkin.profile?.display_name ?? 'Friend'}'s check-in`;

  const openInMaps = () => {
    const encoded = encodeURIComponent(label);
    const url =
      Platform.OS === 'ios'
        ? `maps:0,0?q=${encoded}@${lat},${lng}`
        : `geo:${lat},${lng}?q=${lat},${lng}(${encoded})`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <Modal visible={Boolean(checkin)} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.headerTitleWrap}>
            <MapPin size={18} color={colors.accent} />
            <Text numberOfLines={1} style={[styles.headerTitle, { color: colors.text }]}>
              {label}
            </Text>
          </View>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={10}>
            <X size={22} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.mapWrap}>
          {Platform.OS === 'web' ? (
            <View style={[styles.webFallback, { backgroundColor: colors.surface }]}>
              <Text style={[styles.webText, { color: colors.text }]}>
                {label} ({lat.toFixed(4)}, {lng.toFixed(4)})
              </Text>
            </View>
          ) : (
            <MapView
              style={StyleSheet.absoluteFill}
              userInterfaceStyle={isDark ? 'dark' : 'light'}
              initialRegion={{
                latitude: lat,
                longitude: lng,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
              }}
            >
              <Marker
                coordinate={{ latitude: lat, longitude: lng }}
                title={checkin.drink_name}
                description={label}
                pinColor={colors.accent}
              />
            </MapView>
          )}
        </View>

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <View style={styles.footerMeta}>
            <Text style={[styles.footerDrink, { color: colors.text }]}>
              {checkin.profile?.display_name ?? 'Friend'} · {checkin.drink_name}
            </Text>
            {checkin.note ? (
              <Text style={[styles.footerNote, { color: colors.textSecondary }]}>
                {checkin.note}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={openInMaps}
            style={[styles.mapsBtn, { backgroundColor: colors.surfaceElevated }]}
          >
            <ExternalLink size={16} color={colors.text} />
            <Text style={[styles.mapsBtnText, { color: colors.text }]}>Open in Maps</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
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
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 4,
  },
  mapWrap: {
    flex: 1,
  },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  webText: {
    fontSize: 15,
  },
  footer: {
    padding: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  footerMeta: {
    flex: 1,
    gap: 2,
  },
  footerDrink: {
    fontSize: 15,
    fontWeight: '600',
  },
  footerNote: {
    fontSize: 13,
  },
  mapsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  mapsBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
