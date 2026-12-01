import { useFocusEffect, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import React, { useCallback, useState } from 'react';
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
import { LocationPinModal } from '@/components/LocationPinModal';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { deleteCheckin, fetchFeedCheckins, toggleReaction } from '@/lib/api';
import { Checkin } from '@/types/models';

export default function FeedScreen() {
  const { colors } = useAppTheme();
  const { profile, demoMode } = useAuth();
  const router = useRouter();

  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPin, setSelectedPin] = useState<Checkin | null>(null);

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
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.titleRow}>
          <Text style={[styles.brandTitle, { color: colors.text }]}>jjan</Text>
          {demoMode && (
            <View style={[styles.demoBadge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.demoBadgeText, { color: colors.accent }]}>DEMO</Text>
            </View>
          )}
        </View>
        <Pressable
          onPress={() => router.push('/(tabs)/checkin')}
          style={[styles.newBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={16} color={colors.accentText} strokeWidth={2.5} />
          <Text style={[styles.newBtnText, { color: colors.accentText }]}>Drink</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : (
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
              onPressLocation={(c) => setSelectedPin(c)}
              onToggleCheers={handleToggleCheers}
              onDelete={handleDelete}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Quiet night so far
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                Log your first drink or add friends to see their check-ins here.
              </Text>
            </View>
          }
        />
      )}

      <LocationPinModal checkin={selectedPin} onClose={() => setSelectedPin(null)} />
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  demoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  demoBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  newBtnText: {
    fontSize: 14,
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
});
