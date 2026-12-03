import React from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';

export interface MapPin {
  id: string;
  latitude: number;
  longitude: number;
  title?: string;
  description?: string;
}

export interface NativeMapProps {
  initialRegion: Region;
  pins: MapPin[];
  pinColor: string;
  isDark: boolean;
  showsUserLocation?: boolean;
  onPressPin?: (pinId: string) => void;
  onPressMap?: () => void;
}

export function NativeMap({
  initialRegion,
  pins,
  pinColor,
  isDark,
  showsUserLocation = false,
  onPressPin,
  onPressMap,
}: NativeMapProps) {
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      userInterfaceStyle={isDark ? 'dark' : 'light'}
      initialRegion={initialRegion}
      showsUserLocation={showsUserLocation}
      onPress={onPressMap}
    >
      {pins.map((pin) => (
        <Marker
          key={pin.id}
          coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
          title={onPressPin ? undefined : pin.title}
          description={onPressPin ? undefined : pin.description}
          pinColor={pinColor}
          onPress={
            onPressPin
              ? (e) => {
                  e.stopPropagation();
                  onPressPin(pin.id);
                }
              : undefined
          }
        />
      ))}
    </MapView>
  );
}
