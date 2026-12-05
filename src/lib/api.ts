import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImageManipulator from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { DEMO_PROFILE } from '@/context/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  ActivityItem,
  Checkin,
  Comment,
  DrinkItem,
  Friendship,
  InviteCode,
  Profile,
} from '@/types/models';

// ---------------------------------------------------------------------------
// Demo Mode In-Memory Store (for instant preview before Supabase .env is set)
// ---------------------------------------------------------------------------
const DEMO_FRIENDS: Profile[] = [
  { id: 'demo-minji', username: 'minji', display_name: 'Minji', avatar_color: '#10B981' },
  { id: 'demo-alex', username: 'alexk', display_name: 'Alex', avatar_color: '#3B82F6' },
  { id: 'demo-sam', username: 'sammy', display_name: 'Sam', avatar_color: '#8B5CF6' },
];

let demoCheckins: Checkin[] = [
  {
    id: 'demo-c-1',
    user_id: 'demo-minji',
    drink_id: 'soju',
    drink_name: 'Soju',
    drink_category: 'soju_sake',
    note: 'Friday pocha night 짠!',
    back_photo_url: null,
    front_photo_url: null,
    latitude: 40.7478,
    longitude: -73.9868,
    location_name: 'Koreatown, NYC',
    created_at: new Date(Date.now() - 22 * 60 * 1000).toISOString(),
    profile: DEMO_FRIENDS[0],
    reactions: [
      {
        id: 'demo-r-1',
        checkin_id: 'demo-c-1',
        user_id: 'demo-alex',
        emoji: '🍻',
        created_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[1],
      },
      {
        id: 'demo-r-2',
        checkin_id: 'demo-c-1',
        user_id: 'demo-sam',
        emoji: '🍻',
        created_at: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[2],
      },
    ],
    tags: [
      {
        checkin_id: 'demo-c-1',
        tagged_user_id: 'demo-alex',
        profile: DEMO_FRIENDS[1],
      },
    ],
    comments: [
      {
        id: 'demo-cm-1',
        checkin_id: 'demo-c-1',
        user_id: 'demo-alex',
        body: 'Save me a seat by the grill!!',
        created_at: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[1],
        likes: [
          {
            id: 'demo-cl-1',
            comment_id: 'demo-cm-1',
            user_id: 'demo-minji',
            created_at: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
          },
        ],
      },
      {
        id: 'demo-cm-2',
        checkin_id: 'demo-c-1',
        user_id: 'demo-sam',
        body: 'Omw in 15, order a bottle of peach soju 🍑',
        created_at: new Date(Date.now() - 11 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[2],
      },
      {
        id: 'demo-cm-3',
        checkin_id: 'demo-c-1',
        user_id: 'demo-minji',
        body: 'Already on round 2 hurry up 😂',
        created_at: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[0],
      },
    ],
  },
  {
    id: 'demo-c-2',
    user_id: 'demo-alex',
    drink_id: 'highball',
    drink_name: 'Highball',
    drink_category: 'cocktails',
    note: 'Crisp Suntory highball after work',
    back_photo_url: null,
    front_photo_url: null,
    latitude: 40.7282,
    longitude: -73.9885,
    location_name: 'East Village, NYC',
    created_at: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    profile: DEMO_FRIENDS[1],
    reactions: [
      {
        id: 'demo-r-3',
        checkin_id: 'demo-c-2',
        user_id: 'demo-minji',
        emoji: '🍻',
        created_at: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[0],
      },
    ],
    tags: [],
    comments: [
      {
        id: 'demo-cm-4',
        checkin_id: 'demo-c-2',
        user_id: 'demo-minji',
        body: 'Need that crispness rn',
        created_at: new Date(Date.now() - 75 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[0],
      },
    ],
  },
  {
    id: 'demo-c-3',
    user_id: 'demo-sam',
    drink_id: 'ipa',
    drink_name: 'IPA',
    drink_category: 'beer',
    note: 'Patio pint',
    back_photo_url: null,
    front_photo_url: null,
    latitude: 40.7145,
    longitude: -73.9571,
    location_name: 'Williamsburg, Brooklyn',
    created_at: new Date(Date.now() - 3.5 * 60 * 60 * 1000).toISOString(),
    profile: DEMO_FRIENDS[2],
    reactions: [],
    tags: [],
    comments: [],
  },
  {
    id: 'demo-c-4',
    user_id: DEMO_PROFILE.id,
    drink_id: 'somaek',
    drink_name: 'Somaek',
    drink_category: 'soju_sake',
    note: 'Golden ratio pour ✨',
    back_photo_url: null,
    front_photo_url: null,
    latitude: 40.7478,
    longitude: -73.9868,
    location_name: 'Koreatown, NYC',
    created_at: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    profile: DEMO_PROFILE,
    reactions: [
      {
        id: 'demo-r-4',
        checkin_id: 'demo-c-4',
        user_id: 'demo-minji',
        emoji: '🍻',
        created_at: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
        profile: DEMO_FRIENDS[0],
      },
    ],
    tags: [
      {
        checkin_id: 'demo-c-4',
        tagged_user_id: 'demo-minji',
        profile: DEMO_FRIENDS[0],
      },
    ],
    comments: [],
  },
];

let demoInviteCodes: InviteCode[] = [
  {
    code: 'JJAN-7K2P',
    created_by: DEMO_PROFILE.id,
    max_uses: 1,
    use_count: 0,
    created_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  },
];

let demoFriendships: Friendship[] = [
  {
    id: 'demo-f-1',
    requester_id: DEMO_PROFILE.id,
    addressee_id: DEMO_FRIENDS[0].id,
    status: 'accepted',
    created_at: new Date().toISOString(),
    requester: DEMO_PROFILE,
    addressee: DEMO_FRIENDS[0],
  },
  {
    id: 'demo-f-2',
    requester_id: DEMO_FRIENDS[1].id,
    addressee_id: DEMO_PROFILE.id,
    status: 'accepted',
    created_at: new Date().toISOString(),
    requester: DEMO_FRIENDS[1],
    addressee: DEMO_PROFILE,
  },
];

let demoStarredFriendIds = new Set<string>([DEMO_FRIENDS[0].id]);

// ---------------------------------------------------------------------------
// Photo Compression & Upload
// ---------------------------------------------------------------------------
function extractStoragePath(
  publicUrl: string | null | undefined,
  bucket: string
): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  const raw = publicUrl.slice(idx + marker.length).split('?')[0];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function uploadCheckinPhoto(
  userId: string,
  localUri: string,
  suffix: 'back' | 'front'
): Promise<string | null> {
  let uploadUri = localUri;
  let contentType = 'image/jpeg';
  try {
    const manipulated = await ImageManipulator.manipulateAsync(
      localUri,
      [{ resize: { width: 1080 } }],
      { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
    );
    uploadUri = manipulated.uri;
  } catch {
    // Fallback to raw URI if browser cannot transcode a specific format via canvas
  }

  const response = await fetch(uploadUri);
  const blobType = response.headers.get('content-type');
  if (uploadUri === localUri && blobType && blobType.startsWith('image/')) {
    contentType = blobType;
  }
  const arrayBuffer = await response.arrayBuffer();
  const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
  const path = `${userId}/${Date.now()}_${suffix}.${ext}`;

  const { error } = await supabase.storage
    .from('checkin-photos')
    .upload(path, arrayBuffer, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from('checkin-photos').getPublicUrl(path);
  return data.publicUrl;
}

const CHECKIN_RICH_SELECT = `
  *,
  profile:profiles!checkins_user_id_fkey(*),
  reactions(*, profile:profiles(*)),
  tags:checkin_tags(checkin_id, tagged_user_id, created_at, profile:profiles(*)),
  comments(*, profile:profiles!comments_user_id_fkey(*), likes:comment_likes(*))
`;

const CHECKIN_NO_COMMENT_LIKES_SELECT = `
  *,
  profile:profiles!checkins_user_id_fkey(*),
  reactions(*, profile:profiles(*)),
  tags:checkin_tags(checkin_id, tagged_user_id, created_at, profile:profiles(*)),
  comments(*, profile:profiles!comments_user_id_fkey(*))
`;

const CHECKIN_FALLBACK_SELECT = `
  *,
  profile:profiles!checkins_user_id_fkey(*),
  reactions(*, profile:profiles(*))
`;

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST200' ||
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    /relationship|does not exist|schema cache/i.test(err.message ?? '')
  );
}

function normalizeCheckin(raw: Checkin): Checkin {
  const sortedComments = [...(raw.comments ?? [])]
    .map((cm) => ({
      ...cm,
      likes: cm.likes ?? [],
    }))
    .sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  return {
    ...raw,
    reactions: raw.reactions ?? [],
    tags: raw.tags ?? [],
    comments: sortedComments,
  };
}

// ---------------------------------------------------------------------------
// Check-ins API
// ---------------------------------------------------------------------------
export async function fetchFeedCheckins(demoMode: boolean): Promise<Checkin[]> {
  if (demoMode || !isSupabaseConfigured) {
    return [...demoCheckins]
      .map(normalizeCheckin)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  let { data, error } = await supabase
    .from('checkins')
    .select(CHECKIN_RICH_SELECT)
    .order('created_at', { ascending: false })
    .limit(60);

  if (isMissingRelationError(error)) {
    const mid = await supabase
      .from('checkins')
      .select(CHECKIN_NO_COMMENT_LIKES_SELECT)
      .order('created_at', { ascending: false })
      .limit(60);
    data = mid.data as typeof data;
    error = mid.error;
  }

  if (isMissingRelationError(error)) {
    const fallback = await supabase
      .from('checkins')
      .select(CHECKIN_FALLBACK_SELECT)
      .order('created_at', { ascending: false })
      .limit(60);
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error) throw error;
  return ((data ?? []) as unknown as Checkin[]).map(normalizeCheckin);
}

export async function fetchUserCheckins(
  userId: string,
  demoMode: boolean
): Promise<Checkin[]> {
  if (demoMode || !isSupabaseConfigured) {
    return demoCheckins
      .filter((c) => c.user_id === userId)
      .map(normalizeCheckin)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  let { data, error } = await supabase
    .from('checkins')
    .select(CHECKIN_RICH_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(200);

  if (isMissingRelationError(error)) {
    const mid = await supabase
      .from('checkins')
      .select(CHECKIN_NO_COMMENT_LIKES_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200);
    data = mid.data as typeof data;
    error = mid.error;
  }

  if (isMissingRelationError(error)) {
    const fallback = await supabase
      .from('checkins')
      .select(CHECKIN_FALLBACK_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(200);
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error) throw error;
  return ((data ?? []) as unknown as Checkin[]).map(normalizeCheckin);
}

export async function fetchCheckinById(
  checkinId: string,
  demoMode: boolean
): Promise<Checkin | null> {
  if (demoMode || !isSupabaseConfigured) {
    const found = demoCheckins.find((c) => c.id === checkinId);
    return found ? normalizeCheckin(found) : null;
  }

  let { data, error } = await supabase
    .from('checkins')
    .select(CHECKIN_RICH_SELECT)
    .eq('id', checkinId)
    .maybeSingle();

  if (isMissingRelationError(error)) {
    const mid = await supabase
      .from('checkins')
      .select(CHECKIN_NO_COMMENT_LIKES_SELECT)
      .eq('id', checkinId)
      .maybeSingle();
    data = mid.data as typeof data;
    error = mid.error;
  }

  if (isMissingRelationError(error)) {
    const fallback = await supabase
      .from('checkins')
      .select(CHECKIN_FALLBACK_SELECT)
      .eq('id', checkinId)
      .maybeSingle();
    data = fallback.data as typeof data;
    error = fallback.error;
  }

  if (error) throw error;
  return data ? normalizeCheckin(data as unknown as Checkin) : null;
}

export async function uploadProfileAvatar(
  userId: string,
  localUri: string,
  demoMode: boolean
): Promise<string> {
  const manipulated = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 400 } }],
    { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
  );

  if (demoMode || !isSupabaseConfigured) {
    DEMO_PROFILE.avatar_url = manipulated.uri;
    demoCheckins = demoCheckins.map((c) =>
      c.user_id === DEMO_PROFILE.id
        ? { ...c, profile: { ...DEMO_PROFILE, avatar_url: manipulated.uri } }
        : c
    );
    return manipulated.uri;
  }

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('avatar_url')
    .eq('id', userId)
    .maybeSingle();

  const response = await fetch(manipulated.uri);
  const arrayBuffer = await response.arrayBuffer();
  const path = `${userId}/avatar_${Date.now()}.jpg`;

  const { error: uploadError } = await supabase.storage
    .from('checkin-photos')
    .upload(path, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
    });

  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('checkin-photos').getPublicUrl(path);
  const publicUrl = data.publicUrl;

  await AsyncStorage.setItem(`jjan_avatar_url_${userId}`, publicUrl).catch(() => {});

  // Best-effort DB save (works once `avatar_url` column exists on `public.profiles`)
  await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', userId);

  // Clean up previous avatar file from storage so old uploads don't pile up
  const oldAvatarPath = extractStoragePath(existingProfile?.avatar_url, 'checkin-photos');
  if (oldAvatarPath && oldAvatarPath !== path) {
    await supabase.storage
      .from('checkin-photos')
      .remove([oldAvatarPath])
      .catch(() => {});
  }

  return publicUrl;
}

export const USERNAME_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const USERNAME_REGEX = /^[a-z0-9_]{2,24}$/;

export function getUsernameCooldownRemainingMs(
  usernameUpdatedAt?: string | null
): number {
  if (!usernameUpdatedAt) return 0;
  const lastMs = new Date(usernameUpdatedAt).getTime();
  if (Number.isNaN(lastMs)) return 0;
  return Math.max(0, lastMs + USERNAME_COOLDOWN_MS - Date.now());
}

export function formatCooldownRemaining(ms: number): string {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}

export async function updateUsername(
  userId: string,
  currentUsername: string,
  rawUsername: string,
  lastUpdatedAt: string | null | undefined,
  demoMode: boolean
): Promise<{ username: string; username_updated_at: string }> {
  const nextUsername = rawUsername.trim().toLowerCase().replace(/^@+/, '');

  if (!USERNAME_REGEX.test(nextUsername)) {
    throw new Error('Use 2–24 lowercase letters, numbers, or underscores.');
  }

  if (nextUsername === currentUsername.toLowerCase()) {
    throw new Error("That's already your username!");
  }

  const cachedUpdatedAt = await AsyncStorage.getItem(
    `jjan_username_updated_at_${userId}`
  ).catch(() => null);

  const effectiveLastMs = Math.max(
    lastUpdatedAt ? new Date(lastUpdatedAt).getTime() || 0 : 0,
    cachedUpdatedAt ? new Date(cachedUpdatedAt).getTime() || 0 : 0
  );
  if (effectiveLastMs > 0) {
    const remainingMs = effectiveLastMs + USERNAME_COOLDOWN_MS - Date.now();
    if (remainingMs > 0) {
      throw new Error(
        `You can switch your @username once a day. Try again in ${formatCooldownRemaining(
          remainingMs
        )}.`
      );
    }
  }

  const nowIso = new Date().toISOString();

  if (demoMode || !isSupabaseConfigured) {
    const taken = DEMO_FRIENDS.some(
      (f) => f.username.toLowerCase() === nextUsername
    );
    if (taken) {
      throw new Error(`@${nextUsername} is already taken — try another!`);
    }
    DEMO_PROFILE.username = nextUsername;
    DEMO_PROFILE.username_updated_at = nowIso;
    demoCheckins = demoCheckins.map((c) =>
      c.user_id === DEMO_PROFILE.id
        ? { ...c, profile: { ...DEMO_PROFILE } }
        : c
    );
    demoFriendships = demoFriendships.map((f) => ({
      ...f,
      requester: f.requester_id === DEMO_PROFILE.id ? { ...DEMO_PROFILE } : f.requester,
      addressee: f.addressee_id === DEMO_PROFILE.id ? { ...DEMO_PROFILE } : f.addressee,
    }));
    await AsyncStorage.setItem(`jjan_username_updated_at_${userId}`, nowIso).catch(
      () => {}
    );
    return { username: nextUsername, username_updated_at: nowIso };
  }

  // Pre-check uniqueness for a crisp, friendly error message
  const { data: existing, error: lookupError } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', nextUsername)
    .neq('id', userId)
    .maybeSingle();

  if (lookupError) {
    throw lookupError;
  }
  if (existing) {
    throw new Error(`@${nextUsername} is already taken — try another!`);
  }

  // Attempt update with username_updated_at; fall back cleanly if migration hasn't run yet
  let { error } = await supabase
    .from('profiles')
    .update({ username: nextUsername, username_updated_at: nowIso })
    .eq('id', userId);

  if (
    error &&
    (error.code === '42703' ||
      error.code === 'PGRST204' ||
      /username_updated_at/i.test(error.message ?? ''))
  ) {
    const fallback = await supabase
      .from('profiles')
      .update({ username: nextUsername })
      .eq('id', userId);
    error = fallback.error;
  }

  if (error) {
    if (
      error.code === '23505' ||
      /duplicate key|unique constraint/i.test(error.message ?? '')
    ) {
      throw new Error(`@${nextUsername} is already taken — try another!`);
    }
    if (/24 hours/i.test(error.message ?? '')) {
      throw new Error('You can only switch your @username once every 24 hours.');
    }
    throw new Error(error.message || 'Could not update username. Please try again.');
  }

  await AsyncStorage.setItem(`jjan_username_updated_at_${userId}`, nowIso).catch(
    () => {}
  );

  return { username: nextUsername, username_updated_at: nowIso };
}

export interface CreateCheckinInput {
  userId: string;
  drink: DrinkItem;
  note?: string;
  backPhotoUri?: string | null;
  frontPhotoUri?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locationName?: string | null;
  taggedFriendIds?: string[];
  demoMode: boolean;
}

export async function createCheckin(input: CreateCheckinInput): Promise<Checkin> {
  const uniqueTagIds = Array.from(new Set(input.taggedFriendIds ?? [])).filter(
    (id) => id && id !== input.userId
  );

  if (input.demoMode || !isSupabaseConfigured) {
    const newId = `demo-c-${Date.now()}`;
    const demoTags = uniqueTagIds
      .map((friendId) => {
        const friend = DEMO_FRIENDS.find((f) => f.id === friendId);
        return friend
          ? {
              checkin_id: newId,
              tagged_user_id: friend.id,
              created_at: new Date().toISOString(),
              profile: friend,
            }
          : null;
      })
      .filter((t): t is NonNullable<typeof t> => t !== null);

    const newItem: Checkin = {
      id: newId,
      user_id: DEMO_PROFILE.id,
      drink_id: input.drink.id,
      drink_name: input.drink.name,
      drink_category: input.drink.category,
      note: input.note?.trim() || null,
      back_photo_url: input.backPhotoUri ?? null,
      front_photo_url: input.frontPhotoUri ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      location_name: input.locationName?.trim() || null,
      created_at: new Date().toISOString(),
      profile: DEMO_PROFILE,
      reactions: [],
      tags: demoTags,
      comments: [],
    };
    demoCheckins = [newItem, ...demoCheckins];
    return newItem;
  }

  let backUrl: string | null = null;
  let frontUrl: string | null = null;

  if (input.backPhotoUri) {
    backUrl = await uploadCheckinPhoto(input.userId, input.backPhotoUri, 'back');
  }
  if (input.frontPhotoUri) {
    frontUrl = await uploadCheckinPhoto(input.userId, input.frontPhotoUri, 'front');
  }

  const { data, error } = await supabase
    .from('checkins')
    .insert({
      user_id: input.userId,
      drink_id: input.drink.id,
      drink_name: input.drink.name,
      drink_category: input.drink.category,
      note: input.note?.trim() || null,
      back_photo_url: backUrl,
      front_photo_url: frontUrl,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      location_name: input.locationName?.trim() || null,
    })
    .select(CHECKIN_FALLBACK_SELECT)
    .single();

  if (error) throw error;

  // Best-effort insert for "Drinking With" tagged friends
  if (uniqueTagIds.length > 0) {
    await supabase
      .from('checkin_tags')
      .insert(
        uniqueTagIds.map((taggedUserId) => ({
          checkin_id: data.id,
          tagged_user_id: taggedUserId,
        }))
      )
      .then(() => {});
  }

  // Fire-and-forget push notification to accepted friends
  supabase.functions
    .invoke('notify-friends', { body: { checkinId: data.id } })
    .catch(() => {});

  return normalizeCheckin(data as unknown as Checkin);
}

export async function deleteCheckin(checkinId: string, demoMode: boolean): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoCheckins = demoCheckins.filter((c) => c.id !== checkinId);
    return;
  }

  // Grab photo URLs before removing the row so we can delete the files from Storage too
  const { data: existing } = await supabase
    .from('checkins')
    .select('back_photo_url, front_photo_url')
    .eq('id', checkinId)
    .maybeSingle();

  const { error } = await supabase.from('checkins').delete().eq('id', checkinId);
  if (error) throw error;

  const photoPaths = [
    extractStoragePath(existing?.back_photo_url, 'checkin-photos'),
    extractStoragePath(existing?.front_photo_url, 'checkin-photos'),
  ].filter((p): p is string => Boolean(p));

  if (photoPaths.length > 0) {
    await supabase.storage
      .from('checkin-photos')
      .remove(photoPaths)
      .catch(() => {});
  }
}

export async function toggleReaction(
  checkinId: string,
  userId: string,
  emoji: string,
  demoMode: boolean
): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoCheckins = demoCheckins.map((c) => {
      if (c.id !== checkinId) return c;
      // Cannot react to your own post
      if (c.user_id === userId) return c;
      const existing = (c.reactions ?? []).find(
        (r) => r.user_id === userId && r.emoji === emoji
      );
      if (existing) {
        return {
          ...c,
          reactions: (c.reactions ?? []).filter((r) => r.id !== existing.id),
        };
      }
      return {
        ...c,
        reactions: [
          ...(c.reactions ?? []),
          {
            id: `demo-r-${Date.now()}`,
            checkin_id: checkinId,
            user_id: userId,
            emoji,
            created_at: new Date().toISOString(),
            profile: userId === DEMO_PROFILE.id ? { ...DEMO_PROFILE } : undefined,
          },
        ],
      };
    });
    return;
  }

  // Guard: never allow reacting to your own check-in
  const { data: post } = await supabase
    .from('checkins')
    .select('user_id')
    .eq('id', checkinId)
    .maybeSingle();

  if (!post || post.user_id === userId) {
    return;
  }

  const { data: existing } = await supabase
    .from('reactions')
    .select('id')
    .eq('checkin_id', checkinId)
    .eq('user_id', userId)
    .eq('emoji', emoji)
    .maybeSingle();

  if (existing) {
    await supabase.from('reactions').delete().eq('id', existing.id);
  } else {
    const { error } = await supabase.from('reactions').insert({
      checkin_id: checkinId,
      user_id: userId,
      emoji,
    });
    if (!error) {
      // Fire-and-forget push notification to post author
      supabase.functions
        .invoke('notify-friends', {
          body: { type: 'reaction', checkinId, emoji },
        })
        .catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
// Comments API
// ---------------------------------------------------------------------------
export async function addComment(
  checkinId: string,
  userId: string,
  rawBody: string,
  demoMode: boolean,
  authorProfile?: Profile
): Promise<Comment> {
  const body = rawBody.trim();
  if (!body) {
    throw new Error('Write a comment first!');
  }
  if (body.length > 280) {
    throw new Error('Keep comments under 280 characters.');
  }

  if (demoMode || !isSupabaseConfigured) {
    const newComment: Comment = {
      id: `demo-cm-${Date.now()}`,
      checkin_id: checkinId,
      user_id: userId,
      body,
      created_at: new Date().toISOString(),
      profile: authorProfile ?? DEMO_PROFILE,
      likes: [],
    };
    demoCheckins = demoCheckins.map((c) =>
      c.id === checkinId ? { ...c, comments: [...(c.comments ?? []), newComment] } : c
    );
    return newComment;
  }

  const { data, error } = await supabase
    .from('comments')
    .insert({
      checkin_id: checkinId,
      user_id: userId,
      body,
    })
    .select('*, profile:profiles!comments_user_id_fkey(*)')
    .single();

  if (error) {
    if (isMissingRelationError(error)) {
      throw new Error('Comments table not set up yet — run the latest SQL migration in Supabase.');
    }
    throw error;
  }

  // Fire-and-forget push notification to the post author & other commenters
  supabase.functions
    .invoke('notify-friends', { body: { type: 'comment', commentId: data.id } })
    .catch(() => {});

  return { ...(data as unknown as Comment), likes: [] };
}

export async function toggleCommentLike(
  checkinId: string,
  commentId: string,
  userId: string,
  demoMode: boolean
): Promise<boolean> {
  if (demoMode || !isSupabaseConfigured) {
    let nowLiked = false;
    demoCheckins = demoCheckins.map((c) => {
      if (c.id !== checkinId) return c;
      return {
        ...c,
        comments: (c.comments ?? []).map((cm) => {
          if (cm.id !== commentId) return cm;
          // Cannot like your own comment
          if (cm.user_id === userId) return cm;
          const existing = (cm.likes ?? []).find((l) => l.user_id === userId);
          if (existing) {
            nowLiked = false;
            return {
              ...cm,
              likes: (cm.likes ?? []).filter((l) => l.id !== existing.id),
            };
          }
          nowLiked = true;
          return {
            ...cm,
            likes: [
              ...(cm.likes ?? []),
              {
                id: `demo-cl-${Date.now()}`,
                comment_id: commentId,
                user_id: userId,
                created_at: new Date().toISOString(),
              },
            ],
          };
        }),
      };
    });
    return nowLiked;
  }

  // Guard: never allow liking your own comment
  const { data: commentRow } = await supabase
    .from('comments')
    .select('user_id')
    .eq('id', commentId)
    .maybeSingle();

  if (!commentRow || commentRow.user_id === userId) {
    return false;
  }

  const { data: existing } = await supabase
    .from('comment_likes')
    .select('id')
    .eq('comment_id', commentId)
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) {
    await supabase.from('comment_likes').delete().eq('id', existing.id);
    return false;
  }

  const { error } = await supabase.from('comment_likes').insert({
    comment_id: commentId,
    user_id: userId,
  });

  if (!error) {
    // Fire-and-forget push notification to the comment author
    supabase.functions
      .invoke('notify-friends', {
        body: { type: 'comment_like', checkinId, commentId },
      })
      .catch(() => {});
    return true;
  }

  return false;
}

export async function deleteComment(
  commentId: string,
  checkinId: string,
  demoMode: boolean
): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoCheckins = demoCheckins.map((c) =>
      c.id === checkinId
        ? { ...c, comments: (c.comments ?? []).filter((cm) => cm.id !== commentId) }
        : c
    );
    return;
  }

  const { error } = await supabase.from('comments').delete().eq('id', commentId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Public Profiles & Friends API
// ---------------------------------------------------------------------------
export async function fetchPublicProfile(
  targetUserId: string,
  demoMode: boolean
): Promise<Profile | null> {
  if (demoMode || !isSupabaseConfigured) {
    if (targetUserId === DEMO_PROFILE.id) return { ...DEMO_PROFILE };
    const found = DEMO_FRIENDS.find((f) => f.id === targetUserId);
    return found ? { ...found } : null;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', targetUserId)
    .maybeSingle();

  if (error) throw error;
  return (data as Profile | null) ?? null;
}

export async function fetchFriendshipWithUser(
  currentUserId: string,
  targetUserId: string,
  demoMode: boolean
): Promise<Friendship | null> {
  if (currentUserId === targetUserId) return null;

  if (demoMode || !isSupabaseConfigured) {
    return (
      demoFriendships.find(
        (f) =>
          (f.requester_id === currentUserId && f.addressee_id === targetUserId) ||
          (f.requester_id === targetUserId && f.addressee_id === currentUserId)
      ) ?? null
    );
  }

  const { data, error } = await supabase
    .from('friendships')
    .select(
      `
      *,
      requester:profiles!friendships_requester_id_fkey(*),
      addressee:profiles!friendships_addressee_id_fkey(*)
    `
    )
    .or(
      `and(requester_id.eq.${currentUserId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${currentUserId})`
    )
    .maybeSingle();

  if (error) throw error;
  return (data as Friendship | null) ?? null;
}

export async function fetchFriendships(
  userId: string,
  demoMode: boolean
): Promise<Friendship[]> {
  if (demoMode || !isSupabaseConfigured) {
    return [...demoFriendships];
  }

  const { data, error } = await supabase
    .from('friendships')
    .select(
      `
      *,
      requester:profiles!friendships_requester_id_fkey(*),
      addressee:profiles!friendships_addressee_id_fkey(*)
    `
    )
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Friendship[];
}

export async function searchProfiles(
  query: string,
  currentUserId: string,
  demoMode: boolean
): Promise<Profile[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  if (demoMode || !isSupabaseConfigured) {
    return DEMO_FRIENDS.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        p.display_name.toLowerCase().includes(q)
    );
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .neq('id', currentUserId)
    .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
    .limit(15);

  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function sendFriendRequest(
  requesterId: string,
  addresseeId: string,
  demoMode: boolean
): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    const target = DEMO_FRIENDS.find((f) => f.id === addresseeId);
    if (!target) return;
    const exists = demoFriendships.some(
      (f) => f.requester_id === addresseeId || f.addressee_id === addresseeId
    );
    if (!exists) {
      demoFriendships = [
        ...demoFriendships,
        {
          id: `demo-f-${Date.now()}`,
          requester_id: requesterId,
          addressee_id: addresseeId,
          status: 'accepted',
          created_at: new Date().toISOString(),
          requester: DEMO_PROFILE,
          addressee: target,
        },
      ];
    }
    return;
  }

  const { data, error } = await supabase
    .from('friendships')
    .insert({
      requester_id: requesterId,
      addressee_id: addresseeId,
      status: 'pending',
    })
    .select('id')
    .single();
  if (error) throw error;

  if (data?.id) {
    // Fire-and-forget push notification to the recipient
    supabase.functions
      .invoke('notify-friends', {
        body: { type: 'friend_request', friendshipId: data.id },
      })
      .catch(() => {});
  }
}

export async function acceptFriendRequest(
  friendshipId: string,
  demoMode: boolean
): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoFriendships = demoFriendships.map((f) =>
      f.id === friendshipId ? { ...f, status: 'accepted' } : f
    );
    return;
  }

  const { error } = await supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId);
  if (error) throw error;

  // Fire-and-forget push notification to the requester
  supabase.functions
    .invoke('notify-friends', {
      body: { type: 'friend_accepted', friendshipId },
    })
    .catch(() => {});
}

export async function removeFriendship(
  friendshipId: string,
  demoMode: boolean
): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoFriendships = demoFriendships.filter((f) => f.id !== friendshipId);
    return;
  }

  const { error } = await supabase
    .from('friendships')
    .delete()
    .eq('id', friendshipId);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Starred Friends API (VIP push notifications)
// ---------------------------------------------------------------------------
const STARRED_STORAGE_PREFIX = 'jjan_starred_friends_';

export async function fetchStarredFriendIds(
  userId: string,
  demoMode: boolean
): Promise<string[]> {
  if (demoMode || !isSupabaseConfigured) {
    return Array.from(demoStarredFriendIds);
  }

  const { data, error } = await supabase
    .from('starred_friends')
    .select('friend_id')
    .eq('user_id', userId);

  if (error) {
    // Graceful fallback if `starred_friends` table hasn't been created yet
    const cached = await AsyncStorage.getItem(`${STARRED_STORAGE_PREFIX}${userId}`).catch(
      () => null
    );
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // ignore parse error
      }
    }
    return [];
  }

  const ids = (data ?? []).map((row) => row.friend_id as string);
  await AsyncStorage.setItem(`${STARRED_STORAGE_PREFIX}${userId}`, JSON.stringify(ids)).catch(
    () => {}
  );
  return ids;
}

export async function toggleStarredFriend(
  userId: string,
  friendId: string,
  currentlyStarred: boolean,
  demoMode: boolean
): Promise<boolean> {
  const nextStarred = !currentlyStarred;

  if (demoMode || !isSupabaseConfigured) {
    if (nextStarred) {
      demoStarredFriendIds.add(friendId);
    } else {
      demoStarredFriendIds.delete(friendId);
    }
    return nextStarred;
  }

  // Update local cache optimistically
  const cached = await AsyncStorage.getItem(`${STARRED_STORAGE_PREFIX}${userId}`).catch(
    () => null
  );
  const currentSet = new Set<string>(cached ? JSON.parse(cached) : []);
  if (nextStarred) {
    currentSet.add(friendId);
  } else {
    currentSet.delete(friendId);
  }
  await AsyncStorage.setItem(
    `${STARRED_STORAGE_PREFIX}${userId}`,
    JSON.stringify(Array.from(currentSet))
  ).catch(() => {});

  if (nextStarred) {
    const { error } = await supabase
      .from('starred_friends')
      .upsert({ user_id: userId, friend_id: friendId }, { onConflict: 'user_id,friend_id' });
    if (error && !/starred_friends|relation.*does not exist/i.test(error.message ?? '')) {
      throw error;
    }
  } else {
    const { error } = await supabase
      .from('starred_friends')
      .delete()
      .eq('user_id', userId)
      .eq('friend_id', friendId);
    if (error && !/starred_friends|relation.*does not exist/i.test(error.message ?? '')) {
      throw error;
    }
  }

  return nextStarred;
}

// ---------------------------------------------------------------------------
// Invite Codes API (Gated beta + auto-friend on redeem)
// ---------------------------------------------------------------------------
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateInviteCodeString(): string {
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * INVITE_ALPHABET.length);
    suffix += INVITE_ALPHABET[idx];
  }
  return `JJAN-${suffix}`;
}

export async function fetchMyInviteCodes(
  userId: string,
  demoMode: boolean
): Promise<InviteCode[]> {
  if (demoMode || !isSupabaseConfigured) {
    return [...demoInviteCodes];
  }

  const { data, error } = await supabase
    .from('invite_codes')
    .select('*')
    .eq('created_by', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }
  return (data ?? []) as InviteCode[];
}

export async function createInviteCode(
  userId: string,
  maxUses: number,
  demoMode: boolean
): Promise<InviteCode> {
  const safeMaxUses = Math.max(1, Math.min(25, Math.round(maxUses)));

  if (demoMode || !isSupabaseConfigured) {
    const created: InviteCode = {
      code: generateInviteCodeString(),
      created_by: userId,
      max_uses: safeMaxUses,
      use_count: 0,
      created_at: new Date().toISOString(),
    };
    demoInviteCodes = [created, ...demoInviteCodes];
    return created;
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateInviteCodeString();
    const { data, error } = await supabase
      .from('invite_codes')
      .insert({
        code,
        created_by: userId,
        max_uses: safeMaxUses,
      })
      .select('*')
      .single();

    if (!error && data) {
      return data as InviteCode;
    }
    if (error?.code === '23505') {
      continue;
    }
    if (isMissingRelationError(error)) {
      throw new Error('Invite codes table not set up yet — run the latest SQL migration in Supabase.');
    }
    throw new Error(error?.message || 'Could not create invite code.');
  }
  throw new Error('Could not generate a unique code. Please try again.');
}

export async function deleteInviteCode(code: string, demoMode: boolean): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoInviteCodes = demoInviteCodes.filter((ic) => ic.code !== code);
    return;
  }

  const { error } = await supabase.from('invite_codes').delete().eq('code', code);
  if (error) throw error;
}

export interface RedeemInviteResult {
  ok: boolean;
  inviter_username: string | null;
  inviter_display_name: string | null;
}

export async function redeemInviteCode(
  rawCode: string,
  demoMode: boolean
): Promise<RedeemInviteResult> {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    throw new Error('Enter an invite code first.');
  }

  if (demoMode || !isSupabaseConfigured) {
    return {
      ok: true,
      inviter_username: 'minji',
      inviter_display_name: 'Minji',
    };
  }

  const { data, error } = await supabase.rpc('redeem_invite_code', {
    p_code: normalized,
  });

  if (error) {
    throw new Error(error.message || 'Invalid invite code.');
  }

  return (data ?? {
    ok: true,
    inviter_username: null,
    inviter_display_name: null,
  }) as RedeemInviteResult;
}

// ---------------------------------------------------------------------------
// Activity / Notifications Inbox API (zero extra SQL tables needed)
// ---------------------------------------------------------------------------
function activitySeenKey(userId: string): string {
  return `jjan_activity_last_seen_${userId}`;
}

export async function getActivityLastSeenAt(userId: string): Promise<number> {
  const raw = await AsyncStorage.getItem(activitySeenKey(userId)).catch(() => null);
  if (!raw) return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function markActivitySeen(userId: string): Promise<number> {
  const now = Date.now();
  await AsyncStorage.setItem(activitySeenKey(userId), String(now)).catch(() => {});
  return now;
}

export async function fetchActivityFeed(
  userId: string,
  demoMode: boolean
): Promise<ActivityItem[]> {
  if (demoMode || !isSupabaseConfigured) {
    const items: ActivityItem[] = [];
    for (const c of demoCheckins) {
      if (c.user_id === userId) {
        for (const r of c.reactions ?? []) {
          if (r.user_id !== userId) {
            items.push({
              id: `rx-${r.id}`,
              type: 'reaction',
              created_at: r.created_at,
              actor: r.profile ?? null,
              actor_id: r.user_id,
              checkin_id: c.id,
              drink_name: c.drink_name,
              photo_url: c.back_photo_url,
              emoji: r.emoji,
            });
          }
        }
        for (const cm of c.comments ?? []) {
          if (cm.user_id !== userId) {
            items.push({
              id: `cm-${cm.id}`,
              type: 'comment',
              created_at: cm.created_at,
              actor: cm.profile ?? null,
              actor_id: cm.user_id,
              checkin_id: c.id,
              drink_name: c.drink_name,
              photo_url: c.back_photo_url,
              snippet: cm.body,
            });
          }
        }
      }
      for (const t of c.tags ?? []) {
        if (t.tagged_user_id === userId && c.user_id !== userId) {
          items.push({
            id: `tag-${c.id}-${t.tagged_user_id}`,
            type: 'tag',
            created_at: t.created_at ?? c.created_at,
            actor: c.profile ?? null,
            actor_id: c.user_id,
            checkin_id: c.id,
            drink_name: c.drink_name,
            photo_url: c.back_photo_url,
          });
        }
      }
    }
    if (items.length === 0) {
      items.push({
        id: 'demo-act-1',
        type: 'reaction',
        created_at: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
        actor: DEMO_FRIENDS[0],
        actor_id: DEMO_FRIENDS[0].id,
        checkin_id: 'demo-c-4',
        drink_name: 'Somaek',
        emoji: '🍻',
      });
    }
    return items.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  const [reactionsRes, commentsRes, commentLikesRes, tagsRes, requestsRes] =
    await Promise.all([
      supabase
        .from('reactions')
        .select(
          'id, user_id, emoji, created_at, checkin:checkins!inner(id, user_id, drink_name, back_photo_url), actor:profiles!reactions_user_id_fkey(*)'
        )
        .eq('checkin.user_id', userId)
        .neq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(25),
      supabase
        .from('comments')
        .select(
          'id, user_id, body, created_at, checkin:checkins!inner(id, user_id, drink_name, back_photo_url), actor:profiles!comments_user_id_fkey(*)'
        )
        .eq('checkin.user_id', userId)
        .neq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(25),
      supabase
        .from('comment_likes')
        .select(
          'id, user_id, created_at, comment:comments!inner(id, checkin_id, user_id, body), actor:profiles!comment_likes_user_id_fkey(*)'
        )
        .eq('comment.user_id', userId)
        .neq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(25),
      supabase
        .from('checkin_tags')
        .select(
          'checkin_id, tagged_user_id, created_at, checkin:checkins!inner(id, user_id, drink_name, back_photo_url, profile:profiles!checkins_user_id_fkey(*))'
        )
        .eq('tagged_user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('friendships')
        .select(
          'id, requester_id, created_at, actor:profiles!friendships_requester_id_fkey(*)'
        )
        .eq('addressee_id', userId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

  const items: ActivityItem[] = [];

  if (!reactionsRes.error && reactionsRes.data) {
    for (const row of reactionsRes.data as any[]) {
      const checkin = Array.isArray(row.checkin) ? row.checkin[0] : row.checkin;
      const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
      if (!checkin) continue;
      items.push({
        id: `rx-${row.id}`,
        type: 'reaction',
        created_at: row.created_at,
        actor: (actor as Profile) ?? null,
        actor_id: row.user_id,
        checkin_id: checkin.id,
        drink_name: checkin.drink_name,
        photo_url: checkin.back_photo_url ?? null,
        emoji: row.emoji ?? '🍻',
      });
    }
  }

  if (!commentsRes.error && commentsRes.data) {
    for (const row of commentsRes.data as any[]) {
      const checkin = Array.isArray(row.checkin) ? row.checkin[0] : row.checkin;
      const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
      if (!checkin) continue;
      items.push({
        id: `cm-${row.id}`,
        type: 'comment',
        created_at: row.created_at,
        actor: (actor as Profile) ?? null,
        actor_id: row.user_id,
        checkin_id: checkin.id,
        drink_name: checkin.drink_name,
        photo_url: checkin.back_photo_url ?? null,
        snippet: row.body,
      });
    }
  }

  if (!commentLikesRes.error && commentLikesRes.data) {
    for (const row of commentLikesRes.data as any[]) {
      const cm = Array.isArray(row.comment) ? row.comment[0] : row.comment;
      const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
      if (!cm) continue;
      items.push({
        id: `cl-${row.id}`,
        type: 'comment_like',
        created_at: row.created_at,
        actor: (actor as Profile) ?? null,
        actor_id: row.user_id,
        checkin_id: cm.checkin_id,
        snippet: cm.body,
      });
    }
  }

  if (!tagsRes.error && tagsRes.data) {
    for (const row of tagsRes.data as any[]) {
      const checkin = Array.isArray(row.checkin) ? row.checkin[0] : row.checkin;
      if (!checkin || checkin.user_id === userId) continue;
      const actor = Array.isArray(checkin.profile) ? checkin.profile[0] : checkin.profile;
      items.push({
        id: `tag-${row.checkin_id}-${row.tagged_user_id}`,
        type: 'tag',
        created_at: row.created_at,
        actor: (actor as Profile) ?? null,
        actor_id: checkin.user_id,
        checkin_id: checkin.id,
        drink_name: checkin.drink_name,
        photo_url: checkin.back_photo_url ?? null,
      });
    }
  }

  if (!requestsRes.error && requestsRes.data) {
    for (const row of requestsRes.data as any[]) {
      const actor = Array.isArray(row.actor) ? row.actor[0] : row.actor;
      items.push({
        id: `fr-${row.id}`,
        type: 'friend_request',
        created_at: row.created_at,
        actor: (actor as Profile) ?? null,
        actor_id: row.requester_id,
      });
    }
  }

  return items
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 40);
}
