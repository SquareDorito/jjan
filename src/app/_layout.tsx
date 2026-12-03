import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthScreen } from '@/components/AuthScreen';
import { InviteCodeGate } from '@/components/InviteCodeGate';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SettingsProvider } from '@/context/SettingsContext';
import { AppThemeProvider, useAppTheme } from '@/context/ThemeContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { isDark, colors } = useAppTheme();
  const { session, profile, demoMode, loading } = useAuth();
  const router = useRouter();
  const needsInviteCode = Boolean(
    session && !demoMode && profile && profile.invite_verified === false
  );
  const canNavigateToApp = !loading && Boolean(session || demoMode) && !needsInviteCode;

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
        <InviteCodeGate />
      ) : (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="user/[id]" />
        </Stack>
      )}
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
