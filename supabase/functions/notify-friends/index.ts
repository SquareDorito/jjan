// Supabase Edge Function: notify-friends
// Deploy with: supabase functions deploy notify-friends
// Sends Expo push notifications to accepted friends when a user logs a drink.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface NotifyPayload {
  checkinId: string;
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
      .select('id, user_id, drink_name, location_name, profiles(display_name)')
      .eq('id', checkinId)
      .eq('user_id', user.id)
      .single();

    if (checkinErr || !checkin) {
      return new Response('Check-in not found', { status: 404 });
    }

    // Find accepted friend IDs
    const { data: friendships } = await admin
      .from('friendships')
      .select('requester_id, addressee_id')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

    const friendIds = (friendships ?? []).map((f) =>
      f.requester_id === user.id ? f.addressee_id : f.requester_id
    );

    if (friendIds.length === 0) {
      return Response.json({ sent: 0 });
    }

    const { data: friends } = await admin
      .from('profiles')
      .select('expo_push_token')
      .in('id', friendIds)
      .not('expo_push_token', 'is', null);

    const tokens = (friends ?? [])
      .map((f) => f.expo_push_token)
      .filter((t): t is string => typeof t === 'string' && t.startsWith('ExponentPushToken'));

    if (tokens.length === 0) {
      return Response.json({ sent: 0 });
    }

    const authorName =
      (checkin.profiles as { display_name?: string } | null)?.display_name ?? 'A friend';
    const locationSuffix = checkin.location_name ? ` at ${checkin.location_name}` : '';

    const messages = tokens.map((to) => ({
      to,
      sound: 'default',
      title: 'Jjan! 🍻',
      body: `${authorName} is having a ${checkin.drink_name}${locationSuffix}`,
      data: { checkinId: checkin.id },
    }));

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
    return Response.json({ sent: tokens.length, expo: pushData });
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
});
