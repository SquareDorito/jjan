// Supabase Edge Function: notify-friends
// Deploy with: npx supabase functions deploy notify-friends --remote=fcartpnzwflvbnqxnrsa
//
// Notification rules:
// A) New check-in ({ checkinId } or { type: 'checkin', checkinId }):
//    1. Starred friends: notify recipient every time a starred friend posts
//       (throttled to 1 alert per starred friend every 10 minutes).
//    2. Crew 30-min window: if 1+ friends have posted in the last 30 minutes,
//       send a fun digest ("X friends are imbibing / cracking open cold ones...")
//       throttled to 1 crew digest per recipient every 30 minutes.
// B) New comment ({ type: 'comment', commentId } or { commentId }):
//    Notify the posting user AND anyone else who has commented on that check-in
//    (excluding the person who just wrote the comment).
// C) New reaction ({ type: 'reaction', checkinId, emoji }):
//    Notify the posting user (unless reacting to your own post).
// D) Friend request ({ type: 'friend_request', friendshipId }):
//    Notify the addressee that someone sent them a friend request.
// E) Friend accepted ({ type: 'friend_accepted', friendshipId }):
//    Notify the original requester that their friend request was accepted.
// F) Comment like ({ type: 'comment_like', checkinId, commentId }):
//    Notify the comment author when someone hearts their comment.

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface NotifyPayload {
  type?: 'checkin' | 'comment' | 'comment_like' | 'reaction' | 'friend_request' | 'friend_accepted';
  checkinId?: string;
  commentId?: string;
  emoji?: string;
  friendshipId?: string;
}

interface PushMessage {
  to: string;
  sound: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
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

function truncatePreview(text: string, maxLen = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function isValidExpoToken(token: unknown): token is string {
  return typeof token === 'string' && token.startsWith('ExponentPushToken');
}

async function sendExpoPushMessages(messages: PushMessage[]): Promise<unknown[]> {
  const results: unknown[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chunk),
    });
    results.push(await pushRes.json());
  }
  return results;
}

async function handleReactionNotify(
  admin: SupabaseClient,
  callerId: string,
  checkinId: string,
  emoji: string
): Promise<Response> {
  // Verify the caller actually has this reaction on the check-in
  const { data: reaction, error: reactionErr } = await admin
    .from('reactions')
    .select('id, checkin_id, user_id, emoji, profiles(display_name, username)')
    .eq('checkin_id', checkinId)
    .eq('user_id', callerId)
    .eq('emoji', emoji)
    .maybeSingle();

  if (reactionErr || !reaction) {
    return new Response('Reaction not found', { status: 404 });
  }

  const { data: checkin, error: checkinErr } = await admin
    .from('checkins')
    .select('id, user_id, drink_name')
    .eq('id', checkinId)
    .single();

  if (checkinErr || !checkin) {
    return new Response('Check-in not found', { status: 404 });
  }

  // Never notify yourself when reacting to your own post
  if (checkin.user_id === callerId) {
    return Response.json({ sent: 0 });
  }

  const { data: authorProfile } = await admin
    .from('profiles')
    .select('id, expo_push_token')
    .eq('id', checkin.user_id)
    .single();

  if (!authorProfile || !isValidExpoToken(authorProfile.expo_push_token)) {
    return Response.json({ sent: 0 });
  }

  const reactorProfile = reaction.profiles as {
    display_name?: string;
    username?: string;
  } | null;
  const reactorName =
    reactorProfile?.display_name ?? reactorProfile?.username ?? 'A friend';

  const expo = await sendExpoPushMessages([
    {
      to: authorProfile.expo_push_token,
      sound: 'default',
      title: `${emoji} ${reactorName} reacted to your ${checkin.drink_name}`,
      body: `${reactorName} sent a ${emoji} on your Jjan!`,
      data: {
        checkinId: checkin.id,
        kind: 'reaction',
        emoji,
      },
    },
  ]);

  return Response.json({ sent: 1, kind: 'reaction', expo });
}

async function handleFriendRequestNotify(
  admin: SupabaseClient,
  callerId: string,
  friendshipId: string
): Promise<Response> {
  const { data: friendship, error: fsErr } = await admin
    .from('friendships')
    .select('id, requester_id, addressee_id, status')
    .eq('id', friendshipId)
    .eq('requester_id', callerId)
    .eq('status', 'pending')
    .maybeSingle();

  if (fsErr || !friendship) {
    return new Response('Friend request not found', { status: 404 });
  }

  const [{ data: requester }, { data: addressee }] = await Promise.all([
    admin
      .from('profiles')
      .select('display_name, username')
      .eq('id', callerId)
      .single(),
    admin
      .from('profiles')
      .select('id, expo_push_token')
      .eq('id', friendship.addressee_id)
      .single(),
  ]);

  if (!addressee || !isValidExpoToken(addressee.expo_push_token)) {
    return Response.json({ sent: 0 });
  }

  const requesterName = requester?.display_name ?? requester?.username ?? 'Someone';
  const requesterHandle = requester?.username ? `@${requester.username}` : requesterName;

  const expo = await sendExpoPushMessages([
    {
      to: addressee.expo_push_token,
      sound: 'default',
      title: `👋 ${requesterName} wants to be friends on Jjan!`,
      body: `${requesterHandle} sent you a friend request — tap to accept`,
      data: {
        kind: 'friend_request',
        userId: callerId,
        route: '/(tabs)/friends',
      },
    },
  ]);

  return Response.json({ sent: 1, kind: 'friend_request', expo });
}

async function handleFriendAcceptedNotify(
  admin: SupabaseClient,
  callerId: string,
  friendshipId: string
): Promise<Response> {
  const { data: friendship, error: fsErr } = await admin
    .from('friendships')
    .select('id, requester_id, addressee_id, status')
    .eq('id', friendshipId)
    .eq('addressee_id', callerId)
    .eq('status', 'accepted')
    .maybeSingle();

  if (fsErr || !friendship) {
    return new Response('Friendship not found', { status: 404 });
  }

  const [{ data: accepter }, { data: requester }] = await Promise.all([
    admin
      .from('profiles')
      .select('display_name, username')
      .eq('id', callerId)
      .single(),
    admin
      .from('profiles')
      .select('id, expo_push_token')
      .eq('id', friendship.requester_id)
      .single(),
  ]);

  if (!requester || !isValidExpoToken(requester.expo_push_token)) {
    return Response.json({ sent: 0 });
  }

  const accepterName = accepter?.display_name ?? accepter?.username ?? 'A friend';
  const accepterHandle = accepter?.username ? `@${accepter.username}` : accepterName;

  const expo = await sendExpoPushMessages([
    {
      to: requester.expo_push_token,
      sound: 'default',
      title: `🍻 ${accepterName} accepted your friend request!`,
      body: `You and ${accepterHandle} are now in each other's crew`,
      data: {
        kind: 'friend_accepted',
        userId: callerId,
      },
    },
  ]);

  return Response.json({ sent: 1, kind: 'friend_accepted', expo });
}

async function handleCommentLikeNotify(
  admin: SupabaseClient,
  callerId: string,
  commentId: string
): Promise<Response> {
  // Verify the caller actually liked this comment
  const { data: likeRow, error: likeErr } = await admin
    .from('comment_likes')
    .select('id, comment_id, user_id')
    .eq('comment_id', commentId)
    .eq('user_id', callerId)
    .maybeSingle();

  if (likeErr || !likeRow) {
    return new Response('Comment like not found', { status: 404 });
  }

  const { data: comment, error: commentErr } = await admin
    .from('comments')
    .select('id, checkin_id, user_id, body')
    .eq('id', commentId)
    .single();

  if (commentErr || !comment) {
    return new Response('Comment not found', { status: 404 });
  }

  // Never notify yourself
  if (comment.user_id === callerId) {
    return Response.json({ sent: 0 });
  }

  const [{ data: liker }, { data: author }] = await Promise.all([
    admin
      .from('profiles')
      .select('display_name, username')
      .eq('id', callerId)
      .single(),
    admin
      .from('profiles')
      .select('id, expo_push_token')
      .eq('id', comment.user_id)
      .single(),
  ]);

  if (!author || !isValidExpoToken(author.expo_push_token)) {
    return Response.json({ sent: 0 });
  }

  const likerName = liker?.display_name ?? liker?.username ?? 'A friend';
  const preview = truncatePreview(comment.body ?? '');

  const expo = await sendExpoPushMessages([
    {
      to: author.expo_push_token,
      sound: 'default',
      title: `❤️ ${likerName} liked your comment`,
      body: `"${preview}"`,
      data: {
        checkinId: comment.checkin_id,
        commentId: comment.id,
        kind: 'comment_like',
      },
    },
  ]);

  return Response.json({ sent: 1, kind: 'comment_like', expo });
}

async function handleCommentNotify(
  admin: SupabaseClient,
  callerId: string,
  commentId: string
): Promise<Response> {
  // Verify the caller actually authored this comment
  const { data: comment, error: commentErr } = await admin
    .from('comments')
    .select('id, checkin_id, user_id, body, profile:profiles!comments_user_id_fkey(display_name, username)')
    .eq('id', commentId)
    .eq('user_id', callerId)
    .single();

  if (commentErr || !comment) {
    return new Response('Comment not found', { status: 404 });
  }

  // Fetch the parent check-in
  const { data: checkin, error: checkinErr } = await admin
    .from('checkins')
    .select('id, user_id, drink_name, profile:profiles!checkins_user_id_fkey(display_name, username)')
    .eq('id', comment.checkin_id)
    .single();

  if (checkinErr || !checkin) {
    return new Response('Check-in not found', { status: 404 });
  }

  // Gather everyone who has commented on this post + the post author
  const { data: threadComments } = await admin
    .from('comments')
    .select('user_id')
    .eq('checkin_id', comment.checkin_id);

  const candidateRecipientIds = new Set<string>([checkin.user_id]);
  for (const row of threadComments ?? []) {
    if (row.user_id) {
      candidateRecipientIds.add(row.user_id);
    }
  }
  // Never notify the user who just commented
  candidateRecipientIds.delete(callerId);

  if (candidateRecipientIds.size === 0) {
    return Response.json({ sent: 0 });
  }

  // Confirm non-author recipients are still accepted friends of the post author
  const { data: authorFriendships } = await admin
    .from('friendships')
    .select('requester_id, addressee_id')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${checkin.user_id},addressee_id.eq.${checkin.user_id}`);

  const allowedUserIds = new Set<string>([checkin.user_id]);
  for (const f of authorFriendships ?? []) {
    allowedUserIds.add(f.requester_id === checkin.user_id ? f.addressee_id : f.requester_id);
  }

  const recipientIds = Array.from(candidateRecipientIds).filter((id) =>
    allowedUserIds.has(id)
  );

  if (recipientIds.length === 0) {
    return Response.json({ sent: 0 });
  }

  // Fetch Expo push tokens
  const { data: recipientProfiles } = await admin
    .from('profiles')
    .select('id, expo_push_token')
    .in('id', recipientIds)
    .not('expo_push_token', 'is', null);

  const validRecipients = (recipientProfiles ?? []).filter(
    (p): p is { id: string; expo_push_token: string } => isValidExpoToken(p.expo_push_token)
  );

  if (validRecipients.length === 0) {
    return Response.json({ sent: 0 });
  }

  const commenterProfile = comment.profile as {
    display_name?: string;
    username?: string;
  } | null;
  const commenterName =
    commenterProfile?.display_name ?? commenterProfile?.username ?? 'A friend';

  const postAuthorProfile = checkin.profile as {
    display_name?: string;
    username?: string;
  } | null;
  const postAuthorName =
    postAuthorProfile?.display_name ?? postAuthorProfile?.username ?? 'a friend';

  const preview = truncatePreview(comment.body ?? '');
  const commenterIsPostAuthor = callerId === checkin.user_id;

  const messages: PushMessage[] = validRecipients.map((recipient) => {
    const isPostAuthor = recipient.id === checkin.user_id;
    let title: string;
    if (isPostAuthor) {
      title = `💬 ${commenterName} commented on your ${checkin.drink_name}`;
    } else if (commenterIsPostAuthor) {
      title = `💬 ${commenterName} replied on their ${checkin.drink_name}`;
    } else {
      title = `💬 ${commenterName} also commented on ${postAuthorName}'s ${checkin.drink_name}`;
    }

    return {
      to: recipient.expo_push_token,
      sound: 'default',
      title,
      body: `"${preview}"`,
      data: {
        checkinId: checkin.id,
        commentId: comment.id,
        kind: 'comment',
      },
    };
  });

  const expo = await sendExpoPushMessages(messages);
  return Response.json({ sent: messages.length, kind: 'comment', expo });
}

async function handleCheckinNotify(
  admin: SupabaseClient,
  callerId: string,
  checkinId: string
): Promise<Response> {
  const { data: checkin, error: checkinErr } = await admin
    .from('checkins')
    .select('id, user_id, drink_name, location_name, profile:profiles!checkins_user_id_fkey(display_name, username)')
    .eq('id', checkinId)
    .eq('user_id', callerId)
    .single();

  if (checkinErr || !checkin) {
    return new Response('Check-in not found', { status: 404 });
  }

  // 1. Find all accepted friends of the poster
  const { data: posterFriendships } = await admin
    .from('friendships')
    .select('requester_id, addressee_id')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${callerId},addressee_id.eq.${callerId}`);

  const recipientIds = (posterFriendships ?? []).map((f) =>
    f.requester_id === callerId ? f.addressee_id : f.requester_id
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
    (p): p is { id: string; expo_push_token: string } => isValidExpoToken(p.expo_push_token)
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
    .eq('friend_id', callerId)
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
      log.source_user_id === callerId &&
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

    const { data: candidateFriendships } = await admin
      .from('friendships')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(
        `requester_id.in.(${candidateIds.join(',')}),addressee_id.in.(${candidateIds.join(',')})`
      );

    const friendsOfCandidate = new Map<string, Set<string>>();
    const allRelevantFriendIds = new Set<string>([callerId]);

    for (const cid of candidateIds) {
      friendsOfCandidate.set(cid, new Set([callerId]));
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

    const { data: recentCheckins } = await admin
      .from('checkins')
      .select('user_id')
      .in('user_id', Array.from(allRelevantFriendIds))
      .gte('created_at', crewWindowCutoff);

    const recentlyActiveUsers = new Set<string>([
      callerId,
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

  const authorProfile = checkin.profile as {
    display_name?: string;
    username?: string;
  } | null;
  const authorName = authorProfile?.display_name ?? authorProfile?.username ?? 'A friend';
  const locationSuffix = checkin.location_name ? ` at ${checkin.location_name}` : '';

  const messages: PushMessage[] = [];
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
        source_user_id: callerId,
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

  const expo = await sendExpoPushMessages(messages);

  // Record sent notifications for throttling
  if (logsToInsert.length > 0) {
    await admin.from('notification_log').insert(logsToInsert);
  }

  return Response.json({ sent: messages.length, kind: 'checkin', expo });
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

    const payload: NotifyPayload = await req.json();
    const admin = createClient(supabaseUrl, serviceRoleKey);

    if (payload.type === 'reaction') {
      if (!payload.checkinId || !payload.emoji) {
        return new Response('Missing checkinId or emoji', { status: 400 });
      }
      return await handleReactionNotify(admin, user.id, payload.checkinId, payload.emoji);
    }

    if (payload.type === 'friend_request') {
      if (!payload.friendshipId) {
        return new Response('Missing friendshipId', { status: 400 });
      }
      return await handleFriendRequestNotify(admin, user.id, payload.friendshipId);
    }

    if (payload.type === 'friend_accepted') {
      if (!payload.friendshipId) {
        return new Response('Missing friendshipId', { status: 400 });
      }
      return await handleFriendAcceptedNotify(admin, user.id, payload.friendshipId);
    }

    if (payload.type === 'comment_like') {
      if (!payload.commentId) {
        return new Response('Missing commentId', { status: 400 });
      }
      return await handleCommentLikeNotify(admin, user.id, payload.commentId);
    }

    if (payload.type === 'comment' || payload.commentId) {
      if (!payload.commentId) {
        return new Response('Missing commentId', { status: 400 });
      }
      return await handleCommentNotify(admin, user.id, payload.commentId);
    }

    if (!payload.checkinId) {
      return new Response('Missing checkinId', { status: 400 });
    }
    return await handleCheckinNotify(admin, user.id, payload.checkinId);
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
});
