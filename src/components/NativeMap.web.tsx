import { MapPin as MapPinIcon } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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

interface LeafletLike {
  map: (el: HTMLElement, opts?: Record<string, unknown>) => any;
  tileLayer: (url: string, opts?: Record<string, unknown>) => any;
  layerGroup: () => any;
  marker: (latlng: [number, number], opts?: Record<string, unknown>) => any;
  divIcon: (opts: Record<string, unknown>) => any;
  latLngBounds: (latlngs: [number, number][]) => any;
  DomEvent?: { stopPropagation: (e: unknown) => void };
}

const LEAFLET_CSS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';

let leafletPromise: Promise<LeafletLike> | null = null;

function loadLeaflet(): Promise<LeafletLike> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  const win = window as unknown as { L?: LeafletLike };
  if (win.L) {
    return Promise.resolve(win.L);
  }
  if (leafletPromise) {
    return leafletPromise;
  }

  leafletPromise = new Promise<LeafletLike>((resolve, reject) => {
    if (!document.querySelector('link[data-jjan-leaflet="true"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = LEAFLET_CSS_URL;
      link.setAttribute('data-jjan-leaflet', 'true');
      document.head.appendChild(link);
    }

    const existing = document.querySelector(
      'script[data-jjan-leaflet="true"]'
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => {
        if (win.L) resolve(win.L);
        else reject(new Error('Leaflet failed to initialize'));
      });
      existing.addEventListener('error', () => reject(new Error('Leaflet load error')));
      return;
    }

    const script = document.createElement('script');
    script.src = LEAFLET_JS_URL;
    script.async = true;
    script.setAttribute('data-jjan-leaflet', 'true');
    script.onload = () => {
      if (win.L) resolve(win.L);
      else reject(new Error('Leaflet failed to initialize'));
    };
    script.onerror = () => {
      leafletPromise = null;
      reject(new Error('Leaflet failed to load'));
    };
    document.head.appendChild(script);
  });

  return leafletPromise;
}

function deltaToZoom(latitudeDelta: number): number {
  if (!latitudeDelta || latitudeDelta <= 0) return 13;
  const zoom = Math.round(Math.log2(360 / latitudeDelta));
  return Math.max(3, Math.min(17, zoom));
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Interactive Leaflet web map using CartoDB Dark/Light tiles (no API key required).
 */
export function NativeMap({
  initialRegion,
  pins,
  pinColor,
  isDark,
  onPressPin,
  onPressMap,
}: NativeMapProps) {
  const { colors } = useAppTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);
  const leafletRef = useRef<LeafletLike | null>(null);

  const onPressPinRef = useRef(onPressPin);
  const onPressMapRef = useRef(onPressMap);
  onPressPinRef.current = onPressPin;
  onPressMapRef.current = onPressMap;

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // Initialize Leaflet map once
  useEffect(() => {
    let active = true;
    let resizeObserver: ResizeObserver | null = null;

    loadLeaflet()
      .then((L) => {
        if (!active || !containerRef.current) return;
        leafletRef.current = L;

        const map = L.map(containerRef.current, {
          center: [initialRegion.latitude, initialRegion.longitude],
          zoom: deltaToZoom(initialRegion.latitudeDelta),
          zoomControl: false,
          attributionControl: true,
        });

        map.on('click', () => {
          onPressMapRef.current?.();
        });

        markersLayerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;

        if (typeof ResizeObserver !== 'undefined') {
          resizeObserver = new ResizeObserver(() => {
            map.invalidateSize();
          });
          resizeObserver.observe(containerRef.current);
        }

        // Ensure tiles render properly after modal/tab animations settle
        setTimeout(() => {
          if (active && mapRef.current) {
            mapRef.current.invalidateSize();
          }
        }, 120);

        setReady(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      resizeObserver?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      tileLayerRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap CartoDB basemap when light/dark theme changes
  useEffect(() => {
    if (!ready || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;

    if (tileLayerRef.current) {
      mapRef.current.removeLayer(tileLayerRef.current);
    }

    const tileUrl = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap &copy; CARTO',
    }).addTo(mapRef.current);
  }, [ready, isDark]);

  // Sync markers and fit bounds whenever pins change
  useEffect(() => {
    if (!ready || !mapRef.current || !markersLayerRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const layer = markersLayerRef.current;
    layer.clearLayers();

    const safeColor = pinColor || '#F59E0B';
    const coords: [number, number][] = [];

    for (const pin of pins) {
      const point: [number, number] = [pin.latitude, pin.longitude];
      coords.push(point);

      const icon = L.divIcon({
        className: 'jjan-map-pin',
        html:
          `<div style="` +
          `width:24px;height:24px;border-radius:12px;` +
          `background:${escapeHtml(safeColor)};` +
          `border:3px solid #FFFFFF;` +
          `box-shadow:0 3px 10px rgba(0,0,0,0.45);` +
          `cursor:pointer;` +
          `display:flex;align-items:center;justify-content:center;` +
          `"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker(point, {
        icon,
        title: pin.title || 'Check-in',
      });

      marker.on('click', (evt: unknown) => {
        L.DomEvent?.stopPropagation(evt);
        onPressPinRef.current?.(pin.id);
      });

      marker.addTo(layer);
    }

    if (coords.length > 1) {
      const bounds = L.latLngBounds(coords);
      mapRef.current.fitBounds(bounds, { padding: [56, 56], maxZoom: 15 });
    } else if (coords.length === 1) {
      mapRef.current.setView(coords[0], Math.max(14, deltaToZoom(initialRegion.latitudeDelta)));
    } else {
      mapRef.current.setView(
        [initialRegion.latitude, initialRegion.longitude],
        deltaToZoom(initialRegion.latitudeDelta)
      );
    }
  }, [ready, pins, pinColor, initialRegion]);

  if (failed) {
    return (
      <ScrollView
        contentContainerStyle={[styles.fallbackContainer, { backgroundColor: colors.background }]}
      >
        <Text style={[styles.fallbackHeading, { color: colors.text }]}>
          Pinned Locations ({pins.length})
        </Text>
        <View style={styles.fallbackList}>
          {pins.map((pin) => (
            <Pressable
              key={pin.id}
              onPress={() => onPressPin?.(pin.id)}
              style={[
                styles.fallbackRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <MapPinIcon size={18} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.fallbackTitle, { color: colors.text }]}>
                  {pin.title || 'Check-in'}
                </Text>
                <Text style={[styles.fallbackCoords, { color: colors.textMuted }]}>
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

  return (
    <View style={[styles.mapRoot, { backgroundColor: isDark ? '#111113' : '#F4F4F5' }]}>
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          minHeight: 160,
          zIndex: 0,
        }}
      />
      {!ready && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mapRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackContainer: {
    padding: 20,
    gap: 10,
  },
  fallbackHeading: {
    fontSize: 17,
    fontWeight: '700',
  },
  fallbackList: {
    gap: 10,
  },
  fallbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  fallbackTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  fallbackCoords: {
    fontSize: 12,
  },
});
