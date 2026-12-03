// Supabase Edge Function: notify-friends
// Deploy with: supabase functions deploy notify-friends
//
// Notification rules:
// 1. Starred friends: notify recipient every time a starred friend posts
//    (throttled to 1 alert per starred friend every 10 minutes).
// 2. Crew 30-min window: if 1+ friends have posted in the last 30 minutes,
//    send a fun digest ("X friends are imbibing / cracking open cold ones...")
//    throttled to 1 crew digest per recipient every 30 minutes.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface NotifyPayload {
  checkinId: string;
}

const CREW_WINDOW_MINUTES = 30;
const STARRED_THROTTLE_MINUTES = 10;

const CREW_PLURAL_PHRASES = [
  (n: number) => `${n} friends are imbibing right now 🍻`,
  (n: number) => `${n} friends are cracking open cold ones 🧊`,
  (n: number) => `${n} friends are raising a glass — Jjan! 🥂`,
  (n: number) => `${n} friends are pouring up 🥃`,
  (n: number) => `${n} friends are getting into the spirit ✨`,
  (n: number) => `${n} friends are kicking off happy hour 🍹`,
  (n: number) => `${n} friends are wetting their whistles 🍺`,
  (n: number) => `${n} friends are clinking glasses right now 🍷`,
  (n: number) => `${n} friends are already on their round 🍸`,
  (n: number) => `${n} friends are sipping & thriving 🍻`,
];

const CREW_SINGULAR_PHRASES = [
  () => `1 friend is imbibing right now 🍻`,
  () => `1 friend is cracking open a cold one 🧊`,
  () => `1 friend is raising a glass — Jjan! 🥂`,
  () => `1 friend is pouring up — don't leave 'em hanging 🥃`,
  () => `1 friend just kicked off happy hour 🍹`,
  () => `1 friend is wetting their whistle 🍺`,
  () => `1 friend is sipping solo — join the round 🍸`,
  () => `1 friend is getting into the spirit ✨`,
];

const STARRED_PHRASES = [
  (name: string, drink: string, loc: string) =>
    `${name} is cracking open a ${drink}${loc} 🧊`,
  (name: string, drink: string, loc: string) =>
    `${name} is imbibing a ${drink}${loc} 🍻`,
  (name: string, drink: string, loc: string) =>
    `${name} just poured a ${drink}${loc} — Jjan! 🥂`,
  (name: string, drink: string, loc: string) =>
    `${name} is sipping on a ${drink}${loc} ✨`,
  (name: string, drink: string, loc: string) =>
    `${name} kicked off a round with ${drink}${loc} 🍸`,
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response('Unauthorized', { status: 401 });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Verify caller identity
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { checkinId }: NotifyPayload = await req.json();
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: checkin, error: checkinErr } = await admin
      .from('checkins')
      .select('id, user_id, drink_name, location_name, profiles(display_name, username)')
      .eq('id', checkinId)
      .eq('user_id', user.id)
      .single();

    if (checkinErr || !checkin) {
      return new Response('Check-in not found', { status: 404 });
    }

    // 1. Find all accepted friends of the poster
    const { data: posterFriendships } = await admin
      .from('friendships')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    const recipientIds = (posterFriendships ?? []).map((f) =>
      f.requester_id === user.id ? f.addressee_id : f.requester_id
    );

    if (recipientIds.length === 0) {
      return Response.json({ sent: 0 });
    }

    // 2. Fetch recipients who have valid Expo push tokens
    const { data: recipientProfiles } = await admin
      .from('profiles')
      .select('id, expo_push_token')
      .in('id', recipientIds)
      .not('expo_push_token', 'is', null);

    const validRecipients = (recipientProfiles ?? []).filter(
      (p): p is { id: string; expo_push_token: string } =>
        typeof p.expo_push_token === 'string' &&
        p.expo_push_token.startsWith('ExponentPushToken')
    );

    if (validRecipients.length === 0) {
      return Response.json({ sent: 0 });
    }

    const validRecipientIds = validRecipients.map((r) => r.id);
    const now = Date.now();
    const crewWindowCutoff = new Date(now - CREW_WINDOW_MINUTES * 60 * 1000).toISOString();
    const starredCutoff = new Date(now - STARRED_THROTTLE_MINUTES * 60 * 1000).toISOString();

    // 3. Find which recipients have starred the poster
    const { data: starRows } = await admin
      .from('starred_friends')
      .select('user_id')
      .eq('friend_id', user.id)
      .in('user_id', validRecipientIds);

    const starredBySet = new Set((starRows ?? []).map((r) => r.user_id));

    // 4. Fetch recent notification logs for throttling
    const { data: recentLogs } = await admin
      .from('notification_log')
      .select('recipient_id, kind, source_user_id, sent_at')
      .in('recipient_id', validRecipientIds)
      .gte('sent_at', crewWindowCutoff);

    const recentCrewNotified = new Set<string>();
    const recentStarredNotified = new Set<string>();

    for (const log of recentLogs ?? []) {
      if (log.kind === 'crew_window') {
        recentCrewNotified.add(log.recipient_id);
      } else if (
        log.kind === 'starred_friend' &&
        log.source_user_id === user.id &&
        log.sent_at >= starredCutoff
      ) {
        recentStarredNotified.add(log.recipient_id);
      }
    }

    // 5. For non-starred recipients not recently notified, count how many of THEIR
    //    accepted friends posted in the last 30 minutes
    const crewCandidates = validRecipients.filter(
      (r) => !starredBySet.has(r.id) && !recentCrewNotified.has(r.id)
    );

    const crewActiveCountByRecipient = new Map<string, number>();

    if (crewCandidates.length > 0) {
      const candidateIds = crewCandidates.map((r) => r.id);

      // Fetch all accepted friendships involving any candidate
      const { data: candidateFriendships } = await admin
        .from('friendships')
        .select('requester_id, addressee_id')
        .eq('status', 'accepted')
        .or(
          `requester_id.in.(${candidateIds.join(',')}),addressee_id.in.(${candidateIds.join(',')})`
        );

      // Build recipient -> Set of their friend IDs
      const friendsOfCandidate = new Map<string, Set<string>>();
      const allRelevantFriendIds = new Set<string>([user.id]);

      for (const cid of candidateIds) {
        friendsOfCandidate.set(cid, new Set([user.id]));
      }

      for (const f of candidateFriendships ?? []) {
        if (friendsOfCandidate.has(f.requester_id)) {
          friendsOfCandidate.get(f.requester_id)!.add(f.addressee_id);
          allRelevantFriendIds.add(f.addressee_id);
        }
        if (friendsOfCandidate.has(f.addressee_id)) {
          friendsOfCandidate.get(f.addressee_id)!.add(f.requester_id);
          allRelevantFriendIds.add(f.requester_id);
        }
      }

      // Fetch all check-ins in the last 30 min from those friends
      const { data: recentCheckins } = await admin
        .from('checkins')
        .select('user_id')
        .in('user_id', Array.from(allRelevantFriendIds))
        .gte('created_at', crewWindowCutoff);

      const recentlyActiveUsers = new Set<string>([
        user.id,
        ...(recentCheckins ?? []).map((c) => c.user_id),
      ]);

      for (const cid of candidateIds) {
        const friendSet = friendsOfCandidate.get(cid) ?? new Set<string>();
        let count = 0;
        for (const fid of friendSet) {
          if (recentlyActiveUsers.has(fid)) count += 1;
        }
        crewActiveCountByRecipient.set(cid, Math.max(1, count));
      }
    }

    const authorProfile = checkin.profiles as {
      display_name?: string;
      username?: string;
    } | null;
    const authorName = authorProfile?.display_name ?? authorProfile?.username ?? 'A friend';
    const locationSuffix = checkin.location_name ? ` at ${checkin.location_name}` : '';

    const messages: Array<{
      to: string;
      sound: string;
      title: string;
      body: string;
      data: Record<string, unknown>;
    }> = [];

    const logsToInsert: Array<{
      recipient_id: string;
      kind: 'crew_window' | 'starred_friend';
      source_user_id: string | null;
    }> = [];

    for (const recipient of validRecipients) {
      if (starredBySet.has(recipient.id)) {
        if (recentStarredNotified.has(recipient.id)) {
          continue; // throttled
        }
        const phraseFn = pickRandom(STARRED_PHRASES);
        messages.push({
          to: recipient.expo_push_token,
          sound: 'default',
          title: `⭐ ${authorName} on Jjan!`,
          body: phraseFn(authorName, checkin.drink_name, locationSuffix),
          data: { checkinId: checkin.id, kind: 'starred_friend' },
        });
        logsToInsert.push({
          recipient_id: recipient.id,
          kind: 'starred_friend',
          source_user_id: user.id,
        });
      } else {
        if (recentCrewNotified.has(recipient.id)) {
          continue; // already got a 30-min crew digest
        }
        const activeCount = crewActiveCountByRecipient.get(recipient.id) ?? 1;
        const body =
          activeCount === 1
            ? pickRandom(CREW_SINGULAR_PHRASES)()
            : pickRandom(CREW_PLURAL_PHRASES)(activeCount);

        messages.push({
          to: recipient.expo_push_token,
          sound: 'default',
          title: 'Jjan! 🍻',
          body,
          data: { checkinId: checkin.id, kind: 'crew_window', count: activeCount },
        });
        logsToInsert.push({
          recipient_id: recipient.id,
          kind: 'crew_window',
          source_user_id: null,
        });
      }
    }

    if (messages.length === 0) {
      return Response.json({ sent: 0, throttled: validRecipients.length });
    }

    const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    const pushData = await pushRes.json();

    // Record sent notifications for throttling
    if (logsToInsert.length > 0) {
      await admin.from('notification_log').insert(logsToInsert);
    }

    return Response.json({ sent: messages.length, expo: pushData });
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
});
