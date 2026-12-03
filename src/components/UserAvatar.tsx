import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Profile } from '@/types/models';

interface UserAvatarProps {
  profile?: Pick<Profile, 'display_name' | 'username' | 'avatar_color' | 'avatar_url'> | null;
  size?: number;
  fallbackColor?: string;
}

export function UserAvatar({
  profile,
  size = 36,
  fallbackColor = '#F59E0B',
}: UserAvatarProps) {
  const initials = (profile?.display_name ?? profile?.username ?? '?')
    .slice(0, 2)
    .toUpperCase();
  const radius = size / 2;
  const fontSize = Math.max(11, Math.round(size * 0.36));

  if (profile?.avatar_url) {
    return (
      <Image
        source={{ uri: profile.avatar_url }}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius: radius,
          },
        ]}
        contentFit="cover"
        transition={150}
      />
    );
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: profile?.avatar_color ?? fallbackColor,
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: '#27272A',
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
