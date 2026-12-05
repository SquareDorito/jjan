import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';

export const PENDING_INVITE_STORAGE_KEY = 'jjan_pending_invite_code';

export const INVITE_DOWNLOAD_URL =
  process.env.EXPO_PUBLIC_INVITE_URL?.trim() || '';

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function extractInviteCodeFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = Linking.parse(url);

    const queryCode =
      (typeof parsed.queryParams?.invite === 'string' && parsed.queryParams.invite) ||
      (typeof parsed.queryParams?.code === 'string' && parsed.queryParams.code) ||
      null;
    if (queryCode) {
      const cleaned = normalizeInviteCode(queryCode);
      if (cleaned.length >= 4) return cleaned;
    }

    const segments = [parsed.hostname, ...(parsed.path ? parsed.path.split('/') : [])]
      .filter((s): s is string => Boolean(s))
      .map((s) => s.trim());

    const inviteIdx = segments.findIndex((s) => s.toLowerCase() === 'invite');
    if (inviteIdx !== -1 && segments[inviteIdx + 1]) {
      const cleaned = normalizeInviteCode(segments[inviteIdx + 1]);
      if (cleaned.length >= 4) return cleaned;
    }
  } catch {
    // ignore malformed URLs
  }
  return null;
}

export async function savePendingInviteCode(code: string): Promise<void> {
  const cleaned = normalizeInviteCode(code);
  if (!cleaned) return;
  await AsyncStorage.setItem(PENDING_INVITE_STORAGE_KEY, cleaned).catch(() => {});
}

export async function getPendingInviteCode(): Promise<string | null> {
  return AsyncStorage.getItem(PENDING_INVITE_STORAGE_KEY).catch(() => null);
}

export async function clearPendingInviteCode(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_INVITE_STORAGE_KEY).catch(() => {});
}

function getInviteLink(code: string): string {
  if (INVITE_DOWNLOAD_URL) {
    // Append ?invite=CODE for web/PWA links, but leave app-store/TestFlight links intact
    if (
      /^https?:\/\//i.test(INVITE_DOWNLOAD_URL) &&
      !/testflight\.apple\.com|apps\.apple\.com|play\.google\.com/i.test(INVITE_DOWNLOAD_URL)
    ) {
      const sep = INVITE_DOWNLOAD_URL.includes('?') ? '&' : '?';
      return `${INVITE_DOWNLOAD_URL}${sep}invite=${encodeURIComponent(code)}`;
    }
    return INVITE_DOWNLOAD_URL;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/?invite=${encodeURIComponent(code)}`;
  }

  return '';
}

export function buildInviteMessage(
  code: string,
  inviterUsername?: string | null
): string {
  const handle = inviterUsername ? `@${inviterUsername}` : 'me';
  const link = getInviteLink(code);
  if (link) {
    return (
      `Join me on Jjan! 🍻\n` +
      `${link}\n` +
      `Use code ${code} to unlock and auto-add ${handle}!`
    );
  }
  return `Join me on Jjan! 🍻 Use my invite code ${code} to unlock the app and auto-add me (${handle})!`;
}

function getWebMobilePlatform(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export async function shareInviteCode(
  code: string,
  inviterUsername?: string | null
): Promise<'share' | 'copied'> {
  const message = buildInviteMessage(code, inviterUsername);
  if (Platform.OS === 'web') {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Join me on Jjan!', text: message });
        return 'share';
      } catch {
        // User cancelled or browser rejected share — fall back to clipboard on desktop
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message).catch(() => {});
    }
    return 'copied';
  }
  await Share.share({ message }).catch(() => {});
  return 'share';
}

export async function sendInviteViaText(
  code: string,
  inviterUsername?: string | null
): Promise<'sms' | 'share' | 'copied'> {
  const message = buildInviteMessage(code, inviterUsername);
  if (Platform.OS === 'web') {
    const mobilePlatform = getWebMobilePlatform();
    if (mobilePlatform !== 'desktop' && typeof window !== 'undefined') {
      const sep = mobilePlatform === 'ios' ? '&' : '?';
      window.location.href = `sms:${sep}body=${encodeURIComponent(message)}`;
      return 'sms';
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(message).catch(() => {});
    }
    return 'copied';
  }

  const separator = Platform.OS === 'ios' ? '&' : '?';
  const smsUrl = `sms:${separator}body=${encodeURIComponent(message)}`;

  try {
    await Linking.openURL(smsUrl);
    return 'sms';
  } catch {
    // Fallback (e.g., iOS Simulator or devices without an SMS client)
    await Share.share({ message }).catch(() => {});
    return 'share';
  }
}
