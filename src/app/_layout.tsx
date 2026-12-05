import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthScreen } from '@/components/AuthScreen';
import { InviteCodeGate } from '@/components/InviteCodeGate';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { AppThemeProvider, useAppTheme } from '@/context/ThemeContext';
import {
  clearPendingInviteCode,
  extractInviteCodeFromUrl,
  savePendingInviteCode,
} from '@/lib/invites';

SplashScreen.preventAutoHideAsync().catch(() => {});

function measureIosStandaloneTopInset(): number {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof document === 'undefined') {
    return 0;
  }
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    nav.standalone === true ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches);
  const isIos = /iPhone|iPad|iPod/i.test(nav.userAgent || '');
  if (!isStandalone || !isIos) return 0;

  try {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;top:0;left:0;height:env(safe-area-inset-top, 0px);visibility:hidden;pointer-events:none;';
    document.body.appendChild(probe);
    const measured = Math.round(probe.getBoundingClientRect().height);
    document.body.removeChild(probe);
    // Guarantee clearance even on iOS versions where env(safe-area-inset-top) reports 0px under Liquid Glass blur
    return Math.max(measured, 24);
  } catch {
    return 24;
  }
}

function RootNavigator() {
  const { isDark, colors } = useAppTheme();
  const { session, profile, demoMode, loading } = useAuth();
  const router = useRouter();
  const linkingUrl = Linking.useLinkingURL();
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);
  const [iosPwaTopInset, setIosPwaTopInset] = useState(0);
  const lastHandledInviteUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const updateInset = () => setIosPwaTopInset(measureIosStandaloneTopInset());
    updateInset();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('resize', updateInset);
      return () => window.removeEventListener('resize', updateInset);
    }
  }, []);
  const needsInviteCode = Boolean(
    session && !demoMode && profile && profile.invite_verified === false
  );
  const canNavigateToApp = !loading && Boolean(session || demoMode) && !needsInviteCode;

  // Capture invite codes from jjan://invite/JJAN-XXXX (or ?invite=...) deep links
  useEffect(() => {
    const candidateUrl =
      linkingUrl ||
      (Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.href
        : null);
    if (!candidateUrl) return;
    const code = extractInviteCodeFromUrl(candidateUrl);
    if (!code) return;

    if (canNavigateToApp) {
      if (lastHandledInviteUrlRef.current === candidateUrl) return;
      lastHandledInviteUrlRef.current = candidateUrl;
      setPendingInviteCode(null);
      clearPendingInviteCode();
      router.push({ pathname: '/(tabs)/friends', params: { inviteCode: code } });
      return;
    }

    setPendingInviteCode(code);
    savePendingInviteCode(code);
  }, [linkingUrl, canNavigateToApp, router]);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'Jjan!';
    }
  }, []);

  useEffect(() => {
    if (!loading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loading]);

  // Open the target screen when the user taps a push notification
  useEffect(() => {
    if (Platform.OS === 'web' || !canNavigateToApp) return;

    const handleNotificationResponse = (
      response: Notifications.NotificationResponse | null | undefined
    ) => {
      const data = response?.notification?.request?.content?.data as
        | { checkinId?: unknown; userId?: unknown; route?: unknown }
        | undefined;
      let navigated = false;
      if (typeof data?.checkinId === 'string' && data.checkinId.length > 0) {
        router.push(`/post/${data.checkinId}`);
        navigated = true;
      } else if (typeof data?.route === 'string' && data.route.length > 0) {
        router.push(data.route as '/(tabs)/friends');
        navigated = true;
      } else if (typeof data?.userId === 'string' && data.userId.length > 0) {
        router.push(`/user/${data.userId}`);
        navigated = true;
      }

      if (navigated) {
        try {
          Notifications.clearLastNotificationResponse();
        } catch {
          // ignore if unavailable
        }
      }
    };

    try {
      handleNotificationResponse(Notifications.getLastNotificationResponse());
    } catch {
      // ignore if unavailable
    }

    const sub = Notifications.addNotificationResponseReceivedListener(
      handleNotificationResponse
    );
    return () => sub.remove();
  }, [canNavigateToApp, router]);

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          background: colors.background,
          card: colors.tabBarBg,
          text: colors.text,
          border: colors.border,
          primary: colors.accent,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: colors.background,
          card: colors.tabBarBg,
          text: colors.text,
          border: colors.border,
          primary: colors.accent,
        },
      };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {iosPwaTopInset > 0 && (
          <View style={{ height: iosPwaTopInset, backgroundColor: colors.background }} />
        )}
        <View style={{ flex: 1 }}>
          {loading ? (
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.background,
              }}
            >
              <ActivityIndicator color={colors.accent} />
            </View>
          ) : !session && !demoMode ? (
            <AuthScreen />
          ) : needsInviteCode ? (
            <InviteCodeGate
              initialCode={pendingInviteCode}
              onRedeemed={() => setPendingInviteCode(null)}
            />
          ) : (
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="activity" />
              <Stack.Screen name="post/[id]" />
              <Stack.Screen name="user/[id]" />
            </Stack>
          )}
        </View>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <SettingsProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
        </SettingsProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
