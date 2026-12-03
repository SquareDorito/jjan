import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-id');

// Use a safe placeholder URL when unconfigured so module import never throws
const effectiveUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const effectiveKey = isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key';

const isBrowser = Platform.OS === 'web' && typeof window !== 'undefined';

export const supabase = createClient(effectiveUrl, effectiveKey, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: isSupabaseConfigured && (Platform.OS !== 'web' || isBrowser),
    persistSession: isSupabaseConfigured && (Platform.OS !== 'web' || isBrowser),
    detectSessionInUrl: isBrowser,
  },
});
