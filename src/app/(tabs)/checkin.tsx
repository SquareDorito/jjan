import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { Camera, Check, Ghost, MapPin, Users, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DrinkIcon } from '@/components/DrinkIcon';
import { DrinkPicker } from '@/components/DrinkPicker';
import { DualCameraModal } from '@/components/DualCameraModal';
import { DualPhotoView } from '@/components/DualPhotoView';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useAppTheme } from '@/context/ThemeContext';
import { createCheckin, fetchFriendships } from '@/lib/api';
import { DrinkItem, Profile } from '@/types/models';

export default function CheckInScreen() {
  const { colors } = useAppTheme();
  const { ghostMode: profileGhostMode, settingsLoaded } = useSettings();
  const { profile, demoMode } = useAuth();
  const router = useRouter();

  const [selectedDrink, setSelectedDrink] = useState<DrinkItem | null>(null);
  const [note, setNote] = useState('');
  const [backPhotoUri, setBackPhotoUri] = useState<string | null>(null);
  const [frontPhotoUri, setFrontPhotoUri] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Per-post ghost mode: defaults to profile-level ghostMode
  const [postGhostMode, setPostGhostMode] = useState(profileGhostMode);

  const [locationLoading, setLocationLoading] = useState(false);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationName, setLocationName] = useState('');

  const [friends, setFriends] = useState<Profile[]>([]);
  const [taggedFriendIds, setTaggedFriendIds] = useState<string[]>([]);

  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const hasPhotos = Boolean(backPhotoUri || frontPhotoUri);
  const hasPhotosRef = useRef(hasPhotos);
  useEffect(() => {
    hasPhotosRef.current = hasPhotos;
  }, [hasPhotos]);

  const postGhostModeRef = useRef(postGhostMode);
  useEffect(() => {
    postGhostModeRef.current = postGhostMode;
  }, [postGhostMode]);

  // Keep per-post default synced when settings load or profile-level Ghost Mode changes
  useEffect(() => {
    if (!settingsLoaded) return;
    setPostGhostMode(profileGhostMode);
  }, [profileGhostMode, settingsLoaded]);

  const latitudeRef = useRef(latitude);
  useEffect(() => {
    latitudeRef.current = latitude;
  }, [latitude]);

  const locationLoadingRef = useRef(locationLoading);
  useEffect(() => {
    locationLoadingRef.current = locationLoading;
  }, [locationLoading]);

  const clearLocation = useCallback(() => {
    setLatitude(null);
    setLongitude(null);
    setLocationName('');
  }, []);

  const attachCurrentLocation = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = opts?.silent ?? false;
    if (postGhostModeRef.current || locationLoadingRef.current) return;

    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        if (!silent) {
          Alert.alert('Location permission', 'Enable location access to pin where you are.');
        }
        return;
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      // If user enabled Ghost Mode for this post while GPS was resolving, discard result
      if (postGhostModeRef.current) return;

      setLatitude(pos.coords.latitude);
      setLongitude(pos.coords.longitude);

      if (Platform.OS === 'web') {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
          );
          if (res.ok && !postGhostModeRef.current) {
            const geo = (await res.json()) as {
              address?: {
                neighbourhood?: string;
                suburb?: string;
                city?: string;
                town?: string;
                village?: string;
              };
            };
            const parts = [
              geo.address?.neighbourhood || geo.address?.suburb,
              geo.address?.city || geo.address?.town || geo.address?.village,
            ].filter(Boolean);
            setLocationName(parts.slice(0, 2).join(', ') || 'Pinned location');
          } else if (!postGhostModeRef.current) {
            setLocationName('Pinned location');
          }
        } catch {
          if (!postGhostModeRef.current) setLocationName('Pinned location');
        }
      } else {
        const places = await Location.reverseGeocodeAsync({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        if (postGhostModeRef.current) return;

        const first = places[0];
        if (first) {
          const parts = [first.name || first.street, first.district || first.city].filter(Boolean);
          setLocationName(parts.slice(0, 2).join(', '));
        } else {
          setLocationName('Pinned location');
        }
      }
      if (!silent) {
        Haptics.selectionAsync().catch(() => {});
      }
    } catch {
      if (!silent) {
        Alert.alert('Could not get location', 'Try again or type a place name manually.');
      }
    } finally {
      setLocationLoading(false);
    }
  }, []);

  // Automatically open the dual camera when entering Check In without photos yet (native only)
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') return;
      if (!hasPhotosRef.current) {
        setCameraOpen(true);
      }
    }, [])
  );

  // Load accepted friends for "Drinking With" tagging
  useFocusEffect(
    useCallback(() => {
      if (!profile) return;
      let active = true;
      fetchFriendships(profile.id, demoMode)
        .then((rows) => {
          if (!active) return;
          const accepted = rows
            .filter((f) => f.status === 'accepted')
            .map((f) => (f.requester_id === profile.id ? f.addressee : f.requester))
            .filter((p): p is Profile => Boolean(p));
          setFriends(accepted);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [profile, demoMode])
  );

  const toggleTagFriend = (friendId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setTaggedFriendIds((prev) =>
      prev.includes(friendId) ? prev.filter((id) => id !== friendId) : [...prev, friendId]
    );
  };

  // Automatically drop a location pin on focus unless per-post Ghost Mode is enabled (native only)
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web' || !settingsLoaded) return;
      if (postGhostModeRef.current) {
        clearLocation();
      } else if (latitudeRef.current == null) {
        attachCurrentLocation({ silent: true });
      }
    }, [settingsLoaded, attachCurrentLocation, clearLocation])
  );

  // If per-post Ghost Mode is toggled ON, immediately wipe location; if OFF, auto-drop pin
  const prevPostGhostModeRef = useRef(postGhostMode);
  useEffect(() => {
    if (Platform.OS === 'web' || !settingsLoaded) return;
    if (postGhostMode) {
      clearLocation();
    } else if (prevPostGhostModeRef.current && latitudeRef.current == null) {
      attachCurrentLocation({ silent: true });
    }
    prevPostGhostModeRef.current = postGhostMode;
  }, [postGhostMode, settingsLoaded, attachCurrentLocation, clearLocation]);

  const handleTogglePostGhostMode = () => {
    Haptics.selectionAsync().catch(() => {});
    setPostGhostMode((prev) => !prev);
  };

  const handlePost = async () => {
    setFormError(null);
    if (!selectedDrink || !profile) {
      const msg = 'Pick what you are drinking first.';
      setFormError(msg);
      if (Platform.OS !== 'web') Alert.alert('Empty glass!', msg);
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
        latitude: postGhostMode ? null : latitude,
        longitude: postGhostMode ? null : longitude,
        locationName: postGhostMode ? null : locationName.trim() || null,
        taggedFriendIds,
        demoMode,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      // Reset form (returning per-post ghost mode to profile default) and jump to Feed
      setSelectedDrink(null);
      setNote('');
      setBackPhotoUri(null);
      setFrontPhotoUri(null);
      setTaggedFriendIds([]);
      setPostGhostMode(profileGhostMode);
      setFormError(null);
      clearLocation();
      router.push('/(tabs)');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Please try again.';
      setFormError(msg);
      if (Platform.OS !== 'web') Alert.alert('Could not post', msg);
    } finally {
      setPosting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.root, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>New Jjan!</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={handleTogglePostGhostMode}
            accessibilityLabel="Toggle Ghost Mode for this post"
            style={[
              styles.headerGhostPill,
              {
                backgroundColor: postGhostMode ? colors.accentSoft : colors.surfaceElevated,
                borderColor: postGhostMode ? colors.accent : colors.border,
              },
            ]}
          >
            <Ghost size={14} color={postGhostMode ? colors.accent : colors.textSecondary} />
            <Text
              style={[
                styles.headerGhostText,
                { color: postGhostMode ? colors.accent : colors.textSecondary },
              ]}
            >
              {postGhostMode ? 'Ghost ON' : 'Ghost'}
            </Text>
          </Pressable>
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
                Post Jjan!
              </Text>
            )}
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {formError && (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.surface, borderColor: colors.danger },
              ]}
            >
              <Text style={[styles.errorBannerText, { color: colors.danger }]}>
                {formError}
              </Text>
            </View>
          )}

          {/* On web, offer an immediate prominent photo-capture card at the top */}
          {Platform.OS === 'web' && !hasPhotos && (
            <Pressable
              onPress={() => setCameraOpen(true)}
              style={({ pressed }) => [
                styles.webPhotoHero,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={[styles.webPhotoHeroIcon, { backgroundColor: colors.accentSoft }]}>
                <Camera size={22} color={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.photoStripTitle, { color: colors.text }]}>
                  Snap your drink &amp; selfie
                </Text>
                <Text style={[styles.photoStripSub, { color: colors.textMuted }]}>
                  Open camera or pick from photo library
                </Text>
              </View>
            </Pressable>
          )}

          {/* Compact photo strip right after camera capture */}
          {hasPhotos && (
            <View
              style={[
                styles.photoStrip,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Pressable onPress={() => setCameraOpen(true)} style={styles.photoThumbWrap}>
                <Image
                  source={{ uri: backPhotoUri ?? frontPhotoUri ?? undefined }}
                  style={styles.photoThumb}
                  contentFit="cover"
                />
                {backPhotoUri && frontPhotoUri && (
                  <Image
                    source={{ uri: frontPhotoUri }}
                    style={styles.photoThumbPip}
                    contentFit="cover"
                  />
                )}
              </Pressable>
              <View style={styles.photoStripMeta}>
                <Text style={[styles.photoStripTitle, { color: colors.text }]}>
                  Dual photo snapped!
                </Text>
                <Text style={[styles.photoStripSub, { color: colors.textMuted }]}>
                  Now pick what&apos;s in your glass
                </Text>
              </View>
              <Pressable
                onPress={() => setCameraOpen(true)}
                style={[styles.stripActionBtn, { backgroundColor: colors.surfaceElevated }]}
              >
                <Camera size={14} color={colors.text} />
                <Text style={[styles.stripActionText, { color: colors.text }]}>Retake</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setBackPhotoUri(null);
                  setFrontPhotoUri(null);
                }}
                hitSlop={8}
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}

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
                Sipping: {selectedDrink.name}
              </Text>
              <Pressable onPress={() => setSelectedDrink(null)} hitSlop={8}>
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
          )}

          {/* Section 1: Drink Picker (immediately follows dual camera) */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              WHAT&apos;S IN YOUR GLASS?
            </Text>
            <DrinkPicker
              selectedDrink={selectedDrink}
              onSelect={(drink) => setSelectedDrink(drink)}
            />
          </View>

          {/* Section 2: Location + Note + Photo Preview/Retake */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
              SET THE VIBE (OPTIONAL)
            </Text>

            <View style={styles.quickActionRow}>
              {!hasPhotos && (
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
                    Drink + your face
                  </Text>
                </Pressable>
              )}

              {!postGhostMode && (
                <Pressable
                  onPress={() => attachCurrentLocation({ silent: false })}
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
                    {locationLoading ? 'Pinning...' : latitude ? 'Pinned!' : 'Drop a Pin'}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={[styles.actionCardSub, { color: colors.textMuted }]}
                  >
                    {locationLoading
                      ? 'Finding your spot'
                      : locationName || "Where's the party?"}
                  </Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleTogglePostGhostMode}
                style={[
                  styles.actionCard,
                  {
                    backgroundColor: postGhostMode ? colors.accentSoft : colors.surface,
                    borderColor: postGhostMode ? colors.accent : colors.border,
                  },
                ]}
              >
                <Ghost size={20} color={postGhostMode ? colors.accent : colors.textSecondary} />
                <Text style={[styles.actionCardTitle, { color: colors.text }]}>
                  {postGhostMode ? 'Ghost (This Post)' : 'Ghost Mode'}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[styles.actionCardSub, { color: colors.textMuted }]}
                >
                  {postGhostMode
                    ? 'Location hidden on this post'
                    : 'Hide location on this post'}
                </Text>
              </Pressable>
            </View>

            {/* Editable place name once pinned (or allow manual bar name) */}
            {!postGhostMode && (latitude != null || locationName.length > 0) && (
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
                  placeholder="Bar, rooftop, or couch..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.inlineInput, { color: colors.text }]}
                />
                <Pressable onPress={clearLocation} hitSlop={8}>
                  <X size={16} color={colors.textMuted} />
                </Pressable>
              </View>
            )}

            {/* "Drinking With" Friend Tagging */}
            {friends.length > 0 && (
              <View style={styles.tagSection}>
                <View style={styles.tagHeaderRow}>
                  <Users size={13} color={colors.textSecondary} />
                  <Text style={[styles.tagHeaderText, { color: colors.textSecondary }]}>
                    DRINKING WITH
                    {taggedFriendIds.length > 0 ? ` (${taggedFriendIds.length})` : ''}
                  </Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tagChipsRow}
                >
                  {friends.map((friend) => {
                    const selected = taggedFriendIds.includes(friend.id);
                    return (
                      <Pressable
                        key={friend.id}
                        onPress={() => toggleTagFriend(friend.id)}
                        style={[
                          styles.tagChip,
                          {
                            backgroundColor: selected ? colors.accentSoft : colors.surface,
                            borderColor: selected ? colors.accent : colors.border,
                          },
                        ]}
                      >
                        <UserAvatar profile={friend} size={22} fallbackColor={colors.accent} />
                        <Text
                          style={[
                            styles.tagChipText,
                            { color: selected ? colors.accent : colors.text },
                          ]}
                        >
                          @{friend.username}
                        </Text>
                        {selected && <Check size={13} color={colors.accent} strokeWidth={2.5} />}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Spill the tea... (optional)"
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

            {hasPhotos && (
              <View style={styles.photoPreviewWrap}>
                <DualPhotoView
                  backPhotoUri={backPhotoUri}
                  frontPhotoUri={frontPhotoUri}
                />
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <DualCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCancel={() => {
          setCameraOpen(false);
          if (Platform.OS !== 'web') {
            router.navigate('/(tabs)');
          }
        }}
        confirmLabel={selectedDrink ? 'Use Photo' : 'Pick Drink'}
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerGhostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  headerGhostText: {
    fontSize: 12,
    fontWeight: '700',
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
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorBannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  webPhotoHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  webPhotoHeroIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  photoThumbWrap: {
    width: 46,
    height: 58,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#18181B',
    position: 'relative',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoThumbPip: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: 16,
    height: 21,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  photoStripMeta: {
    flex: 1,
    gap: 2,
  },
  photoStripTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  photoStripSub: {
    fontSize: 12,
  },
  stripActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  stripActionText: {
    fontSize: 12,
    fontWeight: '600',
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
  tagSection: {
    gap: 8,
  },
  tagHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagHeaderText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  tagChipsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 6,
    paddingRight: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  tagChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  webReadOnlyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  webReadOnlyCard: {
    maxWidth: 380,
    width: '100%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  webIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  webReadOnlyTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  webReadOnlySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 4,
  },
});
