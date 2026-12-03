import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

interface DualPhotoViewProps {
  backPhotoUri: string | null;
  frontPhotoUri: string | null;
  aspectRatio?: number;
  borderRadius?: number;
  defaultPrimary?: 'back' | 'front';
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
}: DualPhotoViewProps) {
  const [swapped, setSwapped] = useState(defaultPrimary === 'front');

  const primaryUri = swapped ? frontPhotoUri ?? backPhotoUri : backPhotoUri ?? frontPhotoUri;
  const secondaryUri = swapped ? backPhotoUri : frontPhotoUri;
  const hasBoth = Boolean(backPhotoUri && frontPhotoUri);

  if (!primaryUri) return null;

  const handleSwap = () => {
    if (!hasBoth) return;
    Haptics.selectionAsync().catch(() => {});
    setSwapped((prev) => !prev);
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
          onPress={handleSwap}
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
});
