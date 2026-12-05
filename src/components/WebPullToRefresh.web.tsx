import { ArrowDown } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

export interface WebPullToRefreshProps {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}

const TRIGGER_PX = 56;
const MAX_PULL_PX = 88;
const REFRESH_HOLD_PX = 48;

function isScrolledDown(target: EventTarget | null, boundary: HTMLElement | null): boolean {
  let node = target as HTMLElement | null;
  while (node && node !== boundary) {
    if (node.scrollTop > 1) return true;
    node = node.parentElement;
  }
  return Boolean(boundary && boundary.scrollTop > 1);
}

/**
 * 60/120fps GPU-composited touch pull-to-refresh for mobile Web & standalone PWAs.
 * Updates DOM transforms directly via refs so dragging causes zero React re-renders.
 */
export function WebPullToRefresh({
  refreshing,
  onRefresh,
  children,
}: WebPullToRefreshProps) {
  const { colors } = useAppTheme();

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const arrowRef = useRef<HTMLDivElement | null>(null);

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const readyRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const refreshingRef = useRef(refreshing);
  const onRefreshRef = useRef(onRefresh);

  refreshingRef.current = refreshing;
  onRefreshRef.current = onRefresh;

  const [readyToTrigger, setReadyToTrigger] = useState(false);

  const applyTransform = (px: number, animate: boolean) => {
    const content = contentRef.current;
    const indicator = indicatorRef.current;
    const arrow = arrowRef.current;

    if (content) {
      content.style.transition = animate
        ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      content.style.transform = px > 0 ? `translate3d(0, ${px.toFixed(1)}px, 0)` : 'translate3d(0, 0, 0)';
    }

    if (indicator) {
      const progress = Math.min(1, px / TRIGGER_PX);
      indicator.style.transition = animate ? 'opacity 200ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
      indicator.style.opacity = refreshingRef.current ? '1' : String(progress);
      indicator.style.transform = `translate3d(0, ${Math.min(0, px - REFRESH_HOLD_PX).toFixed(1)}px, 0)`;
    }

    if (arrow) {
      arrow.style.transform = readyRef.current ? 'rotate(180deg)' : 'rotate(0deg)';
    }
  };

  // Sync hold/collapse animation when `refreshing` prop toggles
  useEffect(() => {
    if (refreshing) {
      applyTransform(REFRESH_HOLD_PX, true);
    } else if (!pullingRef.current) {
      readyRef.current = false;
      setReadyToTrigger(false);
      applyTransform(0, true);
    }
  }, [refreshing]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const scheduleFrame = (px: number) => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        applyTransform(px, false);
      });
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (isScrolledDown(e.target, el)) {
        startYRef.current = null;
        return;
      }
      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
      pullDistanceRef.current = 0;
      readyRef.current = false;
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
        if (dy <= 6 || dx > dy) {
          if (dy < -4 || dx > 14) {
            startYRef.current = null;
          }
          return;
        }
        if (isScrolledDown(e.target, el)) {
          startYRef.current = null;
          return;
        }
        pullingRef.current = true;
      }

      if (dy <= 0) {
        pullDistanceRef.current = 0;
        scheduleFrame(0);
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      // Smooth iOS-style asymptotic rubber-band resistance
      const damped = MAX_PULL_PX * (1 - Math.exp(-(dy - 6) / 135));
      pullDistanceRef.current = damped;

      const nextReady = damped >= TRIGGER_PX;
      if (nextReady !== readyRef.current) {
        readyRef.current = nextReady;
        setReadyToTrigger(nextReady);
      }

      scheduleFrame(damped);
    };

    const finishTouch = () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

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
      readyRef.current = false;
      setReadyToTrigger(false);

      if (shouldRefresh) {
        applyTransform(REFRESH_HOLD_PX, true);
        onRefreshRef.current();
      } else {
        applyTransform(0, true);
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', finishTouch, { passive: true });
    el.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', finishTouch);
      el.removeEventListener('touchcancel', finishTouch);
    };
  }, []);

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
      <div
        ref={indicatorRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: REFRESH_HOLD_PX,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          opacity: refreshing ? 1 : 0,
          willChange: 'transform, opacity',
        }}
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
            <div
              ref={arrowRef}
              style={{
                display: 'flex',
                transition: 'transform 160ms ease',
              }}
            >
              <ArrowDown
                size={15}
                color={readyToTrigger ? colors.accent : colors.textMuted}
              />
            </div>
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
      </div>

      <div
        ref={contentRef}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          willChange: 'transform',
        }}
      >
        {children}
      </div>
    </div>
  );
}

const styles = StyleSheet.create({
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
