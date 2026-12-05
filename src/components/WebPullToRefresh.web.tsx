import { ArrowDown } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

export interface WebPullToRefreshProps {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}

const TRIGGER_PX = 54;
const MAX_PULL_PX = 78;

function hasScrolledAncestor(target: EventTarget | null, boundary: HTMLElement | null): boolean {
  let node = target as HTMLElement | null;
  while (node && node !== boundary) {
    if (node.scrollTop > 1) return true;
    node = node.parentElement;
  }
  if (boundary && boundary.scrollTop > 1) return true;
  // Also inspect the primary vertical scroll container inside the wrapper
  if (boundary) {
    const scrollables = boundary.querySelectorAll<HTMLElement>('*');
    for (let i = 0; i < scrollables.length; i++) {
      const el = scrollables[i];
      if (el.scrollTop > 1 && el.scrollHeight > el.clientHeight + 2) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Custom touch pull-to-refresh for mobile Web & standalone iOS/Android PWAs.
 */
export function WebPullToRefresh({
  refreshing,
  onRefresh,
  children,
}: WebPullToRefreshProps) {
  const { colors } = useAppTheme();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(refreshing);
  const onRefreshRef = useRef(onRefresh);

  refreshingRef.current = refreshing;
  onRefreshRef.current = onRefresh;

  const [pullDistance, setPullDistance] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (hasScrolledAncestor(e.target, el)) {
        startYRef.current = null;
        return;
      }
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
      pullDistanceRef.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startYRef.current === null || startXRef.current === null || refreshingRef.current) {
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;

      const dy = touch.clientY - startYRef.current;
      const dx = Math.abs(touch.clientX - startXRef.current);

      if (!pullingRef.current) {
        // Cancel if user scrolled up or is swiping horizontally
        if (dy <= 6 || dx > dy) {
          if (dy < -4 || dx > 16) {
            startYRef.current = null;
          }
          return;
        }
        if (hasScrolledAncestor(e.target, el)) {
          startYRef.current = null;
          return;
        }
        pullingRef.current = true;
        setDragging(true);
      }

      if (dy <= 0) {
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      // Prevent browser overscroll bounce while actively pulling down
      if (e.cancelable) {
        e.preventDefault();
      }

      const damped = Math.min(MAX_PULL_PX, Math.pow(dy, 0.85) * 0.9);
      pullDistanceRef.current = damped;
      setPullDistance(damped);
    };

    const finishTouch = () => {
      if (!pullingRef.current) {
        startYRef.current = null;
        startXRef.current = null;
        return;
      }
      const shouldRefresh = pullDistanceRef.current >= TRIGGER_PX && !refreshingRef.current;
      pullingRef.current = false;
      startYRef.current = null;
      startXRef.current = null;
      pullDistanceRef.current = 0;
      setDragging(false);
      setPullDistance(0);

      if (shouldRefresh) {
        onRefreshRef.current();
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', finishTouch, { passive: true });
    el.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', finishTouch);
      el.removeEventListener('touchcancel', finishTouch);
    };
  }, []);

  const visibleOffset = refreshing ? 48 : pullDistance;
  const readyToTrigger = pullDistance >= TRIGGER_PX;
  const progress = Math.min(1, pullDistance / TRIGGER_PX);

  return (
    <div
      ref={wrapperRef}
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        minHeight: 0,
      }}
    >
      {/* Pull-to-refresh indicator behind the list */}
      <View
        pointerEvents="none"
        style={[
          styles.indicatorWrap,
          {
            opacity: refreshing ? 1 : progress,
            height: 48,
          },
        ]}
      >
        {refreshing ? (
          <View style={styles.indicatorRow}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[styles.indicatorText, { color: colors.textMuted }]}>
              Refreshing...
            </Text>
          </View>
        ) : (
          <View style={styles.indicatorRow}>
            <View
              style={{
                transform: [{ rotate: readyToTrigger ? '180deg' : '0deg' }],
              }}
            >
              <ArrowDown
                size={15}
                color={readyToTrigger ? colors.accent : colors.textMuted}
              />
            </View>
            <Text
              style={[
                styles.indicatorText,
                { color: readyToTrigger ? colors.accent : colors.textMuted },
              ]}
            >
              {readyToTrigger ? 'Release to refresh' : 'Pull to refresh'}
            </Text>
          </View>
        )}
      </View>

      {/* Content shifts down smoothly during pull / refresh */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          transform: `translate3d(0, ${visibleOffset}px, 0)`,
          transition: dragging ? 'none' : 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

const styles = StyleSheet.create({
  indicatorWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  indicatorText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
