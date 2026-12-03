import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImageManipulator from 'expo-image-manipulator';

import { DEMO_PROFILE } from '@/context/AuthContext';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { Checkin, DrinkItem, Friendship, Profile } from '@/types/models';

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
        created_at: new Date().toISOString(),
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
    reactions: [],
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
async function uploadCheckinPhoto(
  userId: string,
  localUri: string,
  suffix: 'back' | 'front'
): Promise<string | null> {
  const manipulated = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 1080 } }],
    { compress: 0.78, format: ImageManipulator.SaveFormat.JPEG }
  );

  const response = await fetch(manipulated.uri);
  const arrayBuffer = await response.arrayBuffer();
  const path = `${userId}/${Date.now()}_${suffix}.jpg`;

  const { error } = await supabase.storage
    .from('checkin-photos')
    .upload(path, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from('checkin-photos').getPublicUrl(path);
  return data.publicUrl;
}

// ---------------------------------------------------------------------------
// Check-ins API
// ---------------------------------------------------------------------------
export async function fetchFeedCheckins(demoMode: boolean): Promise<Checkin[]> {
  if (demoMode || !isSupabaseConfigured) {
    return [...demoCheckins].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  const { data, error } = await supabase
    .from('checkins')
    .select(
      `
      *,
      profile:profiles(*),
      reactions(*)
    `
    )
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) throw error;
  return (data ?? []) as Checkin[];
}

export async function fetchUserCheckins(
  userId: string,
  demoMode: boolean
): Promise<Checkin[]> {
  if (demoMode || !isSupabaseConfigured) {
    return demoCheckins
      .filter((c) => c.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  const { data, error } = await supabase
    .from('checkins')
    .select(
      `
      *,
      profile:profiles(*),
      reactions(*)
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []) as Checkin[];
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
  demoMode: boolean;
}

export async function createCheckin(input: CreateCheckinInput): Promise<Checkin> {
  if (input.demoMode || !isSupabaseConfigured) {
    const newItem: Checkin = {
      id: `demo-c-${Date.now()}`,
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
    .select(`*, profile:profiles(*), reactions(*)`)
    .single();

  if (error) throw error;

  // Fire-and-forget push notification to accepted friends
  supabase.functions
    .invoke('notify-friends', { body: { checkinId: data.id } })
    .catch(() => {});

  return data as Checkin;
}

export async function deleteCheckin(checkinId: string, demoMode: boolean): Promise<void> {
  if (demoMode || !isSupabaseConfigured) {
    demoCheckins = demoCheckins.filter((c) => c.id !== checkinId);
    return;
  }
  const { error } = await supabase.from('checkins').delete().eq('id', checkinId);
  if (error) throw error;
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
          },
        ],
      };
    });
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
    await supabase.from('reactions').insert({
      checkin_id: checkinId,
      user_id: userId,
      emoji,
    });
  }
}

// ---------------------------------------------------------------------------
// Friends API
// ---------------------------------------------------------------------------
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

  const { error } = await supabase.from('friendships').insert({
    requester_id: requesterId,
    addressee_id: addresseeId,
    status: 'pending',
  });
  if (error) throw error;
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
