import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Camera, MapPin, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { DrinkIcon } from '@/components/DrinkIcon';
import { DrinkPicker } from '@/components/DrinkPicker';
import { DualCameraModal } from '@/components/DualCameraModal';
import { DualPhotoView } from '@/components/DualPhotoView';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { createCheckin } from '@/lib/api';
import { DrinkItem } from '@/types/models';

export default function CheckInScreen() {
  const { colors } = useAppTheme();
  const { profile, demoMode } = useAuth();
  const router = useRouter();

  const [selectedDrink, setSelectedDrink] = useState<DrinkItem | null>(null);
  const [note, setNote] = useState('');
  const [backPhotoUri, setBackPhotoUri] = useState<string | null>(null);
  const [frontPhotoUri, setFrontPhotoUri] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [locationLoading, setLocationLoading] = useState(false);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationName, setLocationName] = useState('');

  const [posting, setPosting] = useState(false);

  const attachCurrentLocation = async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location permission', 'Enable location access to pin where you are.');
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLatitude(pos.coords.latitude);
      setLongitude(pos.coords.longitude);

      const places = await Location.reverseGeocodeAsync({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
      const first = places[0];
      if (first) {
        const parts = [first.name || first.street, first.district || first.city].filter(Boolean);
        setLocationName(parts.slice(0, 2).join(', '));
      } else {
        setLocationName('Pinned location');
      }
      Haptics.selectionAsync().catch(() => {});
    } catch {
      Alert.alert('Could not get location', 'Try again or type a place name manually.');
    } finally {
      setLocationLoading(false);
    }
  };

  const clearLocation = () => {
    setLatitude(null);
    setLongitude(null);
    setLocationName('');
  };

  const handlePost = async () => {
    if (!selectedDrink || !profile) {
      Alert.alert('Pick a drink', 'Select what you are drinking first.');
      return;
    }

    setPosting(true);
    try {
      await createCheckin({
        userId: profile.id,
        drink: selectedDrink,
        note,
        backPhotoUri,
        frontPhotoUri,
        latitude,
        longitude,
        locationName: locationName.trim() || null,
        demoMode,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      // Reset form and jump to Feed
      setSelectedDrink(null);
      setNote('');
      setBackPhotoUri(null);
      setFrontPhotoUri(null);
      clearLocation();
      router.push('/(tabs)');
    } catch (err) {
      Alert.alert('Could not post', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const hasPhotos = Boolean(backPhotoUri || frontPhotoUri);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Check In</Text>
        <Pressable
          onPress={handlePost}
          disabled={!selectedDrink || posting}
          style={[
            styles.postBtn,
            {
              backgroundColor: selectedDrink ? colors.accent : colors.surfaceElevated,
            },
          ]}
        >
          {posting ? (
            <ActivityIndicator size="small" color={colors.accentText} />
          ) : (
            <Text
              style={[
                styles.postBtnText,
                { color: selectedDrink ? colors.accentText : colors.textMuted },
              ]}
            >
              Post jjan
            </Text>
          )}
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Selected drink summary */}
          {selectedDrink && (
            <View
              style={[
                styles.selectedBanner,
                { backgroundColor: colors.accentSoft, borderColor: colors.accent },
              ]}
            >
              <DrinkIcon
                icon={selectedDrink.icon}
                liquidColor={selectedDrink.liquidColor}
                strokeColor={colors.text}
                size={28}
              />
              <Text style={[styles.selectedLabel, { color: colors.text }]}>
                Drinking: {selectedDrink.name}
              </Text>
              <Pressable onPress={() => setSelectedDrink(null)} hitSlop={8}>
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}

          {/* Section 1: Dual Photo + Location + Note */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              MOMENT (OPTIONAL)
            </Text>

            {hasPhotos ? (
              <View style={styles.photoPreviewWrap}>
                <DualPhotoView
                  backPhotoUri={backPhotoUri}
                  frontPhotoUri={frontPhotoUri}
                />
                <View style={styles.photoActionsRow}>
                  <Pressable
                    onPress={() => setCameraOpen(true)}
                    style={[styles.smallBtn, { backgroundColor: colors.surfaceElevated }]}
                  >
                    <Camera size={15} color={colors.text} />
                    <Text style={[styles.smallBtnText, { color: colors.text }]}>
                      Retake Dual Photo
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setBackPhotoUri(null);
                      setFrontPhotoUri(null);
                    }}
                    style={[styles.smallBtn, { backgroundColor: colors.surfaceElevated }]}
                  >
                    <X size={15} color={colors.textSecondary} />
                    <Text style={[styles.smallBtnText, { color: colors.textSecondary }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.quickActionRow}>
                <Pressable
                  onPress={() => setCameraOpen(true)}
                  style={[
                    styles.actionCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Camera size={20} color={colors.accent} />
                  <Text style={[styles.actionCardTitle, { color: colors.text }]}>
                    Dual Photo
                  </Text>
                  <Text style={[styles.actionCardSub, { color: colors.textMuted }]}>
                    Back + Selfie
                  </Text>
                </Pressable>

                <Pressable
                  onPress={attachCurrentLocation}
                  disabled={locationLoading}
                  style={[
                    styles.actionCard,
                    {
                      backgroundColor: latitude ? colors.accentSoft : colors.surface,
                      borderColor: latitude ? colors.accent : colors.border,
                    },
                  ]}
                >
                  {locationLoading ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                  ) : (
                    <MapPin size={20} color={colors.accent} />
                  )}
                  <Text style={[styles.actionCardTitle, { color: colors.text }]}>
                    {latitude ? 'Pinned' : 'Pin Location'}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.actionCardSub, { color: colors.textMuted }]}
                  >
                    {locationName || 'Tap to drop pin'}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Editable place name once pinned (or allow manual bar name) */}
            {(latitude != null || locationName.length > 0) && (
              <View
                style={[
                  styles.inlineInputRow,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <MapPin size={16} color={colors.accent} />
                <TextInput
                  value={locationName}
                  onChangeText={setLocationName}
                  placeholder="Bar or neighborhood name"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.inlineInput, { color: colors.text }]}
                />
                <Pressable onPress={clearLocation} hitSlop={8}>
                  <X size={16} color={colors.textMuted} />
                </Pressable>
              </View>
            )}

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Add a quick note..."
              placeholderTextColor={colors.textMuted}
              maxLength={140}
              style={[
                styles.noteInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>

          {/* Section 2: Minimal Drink Picker */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              WHAT ARE YOU DRINKING?
            </Text>
            <DrinkPicker
              selectedDrink={selectedDrink}
              onSelect={(drink) => setSelectedDrink(drink)}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <DualCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={({ backUri, frontUri }) => {
          setBackPhotoUri(backUri);
          setFrontPhotoUri(frontUri);
        }}
      />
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
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  postBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    minWidth: 92,
    alignItems: 'center',
  },
  postBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 20,
    paddingBottom: 40,
  },
  selectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  selectedLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 4,
  },
  actionCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  actionCardSub: {
    fontSize: 12,
  },
  photoPreviewWrap: {
    gap: 10,
  },
  photoActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  smallBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inlineInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inlineInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
});
