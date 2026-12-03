import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Check, Download } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { savePhotosToDevice } from '@/lib/savePhotos';

interface DualPhotoViewProps {
  backPhotoUri: string | null;
  frontPhotoUri: string | null;
  aspectRatio?: number;
  borderRadius?: number;
  defaultPrimary?: 'back' | 'front';
  allowDownload?: boolean;
}

/**
 * BeReal-style dual photo display.
 * Tap the corner PiP thumbnail to swap main & selfie views.
 */
export function DualPhotoView({
  backPhotoUri,
  frontPhotoUri,
  aspectRatio = 4 / 5,
  borderRadius = 16,
  defaultPrimary = 'back',
  allowDownload = true,
}: DualPhotoViewProps) {
  const [swapped, setSwapped] = useState(defaultPrimary === 'front');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const primaryUri = swapped ? frontPhotoUri ?? backPhotoUri : backPhotoUri ?? frontPhotoUri;
  const secondaryUri = swapped ? backPhotoUri : frontPhotoUri;
  const hasBoth = Boolean(backPhotoUri && frontPhotoUri);

  if (!primaryUri) return null;

  const handleSwap = () => {
    if (!hasBoth) return;
    Haptics.selectionAsync().catch(() => {});
    setSwapped((prev) => !prev);
  };

  const handleDownload = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const count = await savePhotosToDevice([backPhotoUri, frontPhotoUri]);
      if (count > 0) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setSaved(true);
        setTimeout(() => setSaved(false), 2200);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not save photo. Please try again.';
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') window.alert(message);
      } else {
        Alert.alert('Could not save photo', message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { aspectRatio, borderRadius }]}>
      <Image
        source={{ uri: primaryUri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
      />

      {hasBoth && secondaryUri && (
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleSwap();
          }}
          style={({ pressed }) => [styles.pipContainer, pressed && styles.pipPressed]}
          accessibilityLabel="Swap front and back photo"
        >
          <Image
            source={{ uri: secondaryUri }}
            style={styles.pipImage}
            contentFit="cover"
            transition={150}
          />
        </Pressable>
      )}

      {allowDownload && (
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            handleDownload();
          }}
          disabled={saving}
          hitSlop={8}
          accessibilityLabel={
            hasBoth ? 'Save both photos to your device' : 'Save photo to your device'
          }
          style={({ pressed }) => [
            styles.downloadBtn,
            saved && styles.downloadBtnSaved,
            pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : saved ? (
            <>
              <Check size={14} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.downloadLabel}>
                {hasBoth ? 'Saved 2' : 'Saved'}
              </Text>
            </>
          ) : (
            <Download size={16} color="#FFFFFF" strokeWidth={2.2} />
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#18181B',
    position: 'relative',
  },
  pipContainer: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: '30%',
    aspectRatio: 3 / 4,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  pipPressed: {
    transform: [{ scale: 0.96 }],
  },
  pipImage: {
    width: '100%',
    height: '100%',
  },
  downloadBtn: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(9, 9, 11, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  downloadBtnSaved: {
    backgroundColor: 'rgba(16, 185, 129, 0.9)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  downloadLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
