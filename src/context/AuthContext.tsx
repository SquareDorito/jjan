import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session } from '@supabase/supabase-js';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { registerForPushNotificationsAsync } from '@/lib/notifications';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { Profile } from '@/types/models';

WebBrowser.maybeCompleteAuthSession();

export const DEMO_PROFILE: Profile = {
  id: 'demo-user-me',
  username: 'you',
  display_name: 'You',
  avatar_color: '#F59E0B',
  invite_verified: true,
};

export type OAuthProvider = 'apple' | 'google';

interface AuthContextValue {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  demoMode: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    username: string,
    displayName: string
  ) => Promise<{ error: string | null }>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  enterDemoMode: () => void;
  refreshProfile: () => Promise<void>;
  updateAvatarUrl: (avatarUrl: string | null) => void;
  updateUsernameLocal: (username: string, usernameUpdatedAt: string) => void;
  markInviteVerifiedLocal: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseParamsFromUrl(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const queryPart = url.split('?')[1]?.split('#')[0] ?? '';
  const hashPart = url.split('#')[1] ?? '';

  for (const part of [queryPart, hashPart]) {
    if (!part) continue;
    for (const pair of part.split('&')) {
      const [rawKey, rawVal] = pair.split('=');
      if (rawKey) {
        params[decodeURIComponent(rawKey)] = decodeURIComponent(rawVal ?? '');
      }
    }
  }
  return params;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);

  const loadProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (data) {
      const nextProfile = data as Profile;
      if (!nextProfile.avatar_url) {
        const cachedAvatar = await AsyncStorage.getItem(`jjan_avatar_url_${userId}`).catch(
          () => null
        );
        if (cachedAvatar) {
          nextProfile.avatar_url = cachedAvatar;
        }
      }
      if (!nextProfile.username_updated_at) {
        const cachedUpdatedAt = await AsyncStorage.getItem(
          `jjan_username_updated_at_${userId}`
        ).catch(() => null);
        if (cachedUpdatedAt) {
          nextProfile.username_updated_at = cachedUpdatedAt;
        }
      }
      setProfile(nextProfile);
      registerForPushNotificationsAsync(userId);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        loadProfile(data.session.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        setDemoMode(false);
        loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env first.',
      };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error?.message ?? null };
  };

  const signUp = async (
    email: string,
    password: string,
    username: string,
    displayName: string
  ) => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env first.',
      };
    }
    const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (cleanUser.length < 2) {
      return { error: 'Username must be at least 2 letters/numbers.' };
    }
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          username: cleanUser,
          display_name: displayName.trim() || cleanUser,
        },
      },
    });
    return { error: error?.message ?? null };
  };

  const signInWithOAuth = async (
    provider: OAuthProvider
  ): Promise<{ error: string | null }> => {
    if (!isSupabaseConfigured) {
      return {
        error:
          'Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to .env first.',
      };
    }

    try {
      if (Platform.OS === 'web') {
        const redirectTo =
          typeof window !== 'undefined' ? window.location.origin : undefined;
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo },
        });
        return { error: error?.message ?? null };
      }

      const rawRedirect = AuthSession.makeRedirectUri({
        scheme: 'jjan',
        path: 'auth/callback',
      });
      // Supabase rejects private LAN IPs (e.g. exp://192.168.x.x:8081/...) and falls back to Site URL.
      // Rewriting LAN hosts to loopback 127.0.0.1 lets Supabase accept the redirect while Expo Go's
      // ASWebAuthenticationSession still intercepts the exp:// scheme in-memory.
      const redirectTo = rawRedirect.replace(
        /^exp:\/\/(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)[0-9.]+/,
        'exp://127.0.0.1'
      );

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error || !data?.url) {
        return { error: error?.message ?? `Could not start ${provider} sign-in.` };
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success' || !result.url) {
        return { error: null };
      }

      const params = parseParamsFromUrl(result.url);
      if (params.error_description || params.error) {
        return { error: params.error_description || params.error };
      }

      if (params.code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(
          params.code
        );
        return { error: exchangeErr?.message ?? null };
      }

      if (params.access_token && params.refresh_token) {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
        return { error: sessionErr?.message ?? null };
      }

      return { error: 'Sign-in did not return a session. Check Supabase redirect URLs.' };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'OAuth sign-in failed.' };
    }
  };

  const signOut = async () => {
    if (demoMode) {
      setDemoMode(false);
      setProfile(null);
      return;
    }
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const enterDemoMode = () => {
    setDemoMode(true);
    setProfile(DEMO_PROFILE);
  };

  const refreshProfile = async () => {
    if (session?.user) {
      await loadProfile(session.user.id);
    }
  };

  const updateAvatarUrl = (avatarUrl: string | null) => {
    setProfile((prev) => (prev ? { ...prev, avatar_url: avatarUrl } : prev));
  };

  const updateUsernameLocal = (username: string, usernameUpdatedAt: string) => {
    setProfile((prev) =>
      prev ? { ...prev, username, username_updated_at: usernameUpdatedAt } : prev
    );
  };

  const markInviteVerifiedLocal = () => {
    setProfile((prev) => (prev ? { ...prev, invite_verified: true } : prev));
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        demoMode,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        signInWithOAuth,
        signOut,
        enterDemoMode,
        refreshProfile,
        updateAvatarUrl,
        updateUsernameLocal,
        markInviteVerifiedLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
