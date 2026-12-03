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

export function buildInviteMessage(
  code: string,
  inviterUsername?: string | null
): string {
  const handle = inviterUsername ? `@${inviterUsername}` : 'me';
  if (INVITE_DOWNLOAD_URL) {
    return (
      `Join me on Jjan! 🍻\n` +
      `Download: ${INVITE_DOWNLOAD_URL}\n` +
      `Use code ${code} to unlock the app and auto-add ${handle}!`
    );
  }
  return `Join me on Jjan! 🍻 Use my invite code ${code} to unlock the app and auto-add me (${handle})!`;
}

export async function shareInviteCode(
  code: string,
  inviterUsername?: string | null
): Promise<'share' | 'copied'> {
  const message = buildInviteMessage(code, inviterUsername);
  if (Platform.OS === 'web') {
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
