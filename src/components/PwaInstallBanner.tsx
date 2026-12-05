import AsyncStorage from '@react-native-async-storage/async-storage';
import { Download, Share, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

const DISMISSED_KEY = 'jjan_pwa_install_banner_dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  ) {
    return true;
  }
  return false;
}

function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
}

function isIosChrome(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /CriOS/i.test(navigator.userAgent || '');
}

export function PwaInstallBanner() {
  const { colors } = useAppTheme();
  const [dismissed, setDismissed] = useState(true);
  const [iosGuide, setIosGuide] = useState(false);
  const [iosChrome, setIosChrome] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (isStandalonePwa()) return;

    let mounted = true;
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((val) => {
        if (!mounted || val === '1') return;
        setDismissed(false);
        if (isIosBrowser()) {
          setIosGuide(true);
          setIosChrome(isIosChrome());
        }
      })
      .catch(() => {});

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (!mounted) return;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      if (!mounted) return;
      setDismissed(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      mounted = false;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (Platform.OS !== 'web' || dismissed) return null;
  if (!iosGuide && !deferredPrompt) return null;

  const handleDismiss = () => {
    setDismissed(true);
    AsyncStorage.setItem(DISMISSED_KEY, '1').catch(() => {});
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDismissed(true);
      }
    } catch {
      // ignore cancelled prompt
    } finally {
      setDeferredPrompt(null);
    }
  };

  const handleIosTap = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Jjan!',
          url: typeof window !== 'undefined' ? window.location.origin : 'https://jjan-seven.vercel.app',
        });
      } catch {
        // user dismissed share sheet
      }
    }
  };

  return (
    <Pressable
      onPress={deferredPrompt ? handleInstallClick : handleIosTap}
      style={({ pressed }) => [
        styles.banner,
        { backgroundColor: colors.accentSoft, borderColor: colors.accent },
        pressed && { opacity: 0.88 },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: colors.accent }]}>
        {deferredPrompt ? (
          <Download size={15} color={colors.accentText} />
        ) : (
          <Share size={15} color={colors.accentText} />
        )}
      </View>

      <View style={styles.textCol}>
        <Text style={[styles.title, { color: colors.text }]}>
          Add Jjan! to your Home Screen
        </Text>
        {deferredPrompt ? (
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            Install for full-screen access right from your home screen.
          </Text>
        ) : (
          <View style={styles.inlineSubRow}>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>Tap</Text>
            <View style={[styles.inlineShareBadge, { backgroundColor: colors.surface }]}>
              <Share size={11} color={colors.accent} />
            </View>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              {iosChrome
                ? 'in the top right → “Add to Home Screen”'
                : '→ “Add to Home Screen”'}
            </Text>
          </View>
        )}
      </View>

      {deferredPrompt && (
        <View style={[styles.installBtn, { backgroundColor: colors.accent }]}>
          <Text style={[styles.installBtnText, { color: colors.accentText }]}>
            Install
          </Text>
        </View>
      )}

      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          handleDismiss();
        }}
        hitSlop={8}
        accessibilityLabel="Dismiss install tip"
      >
        <X size={16} color={colors.textSecondary} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  sub: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  inlineSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  inlineShareBadge: {
    width: 18,
    height: 18,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  installBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  installBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
