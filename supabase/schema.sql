-- ============================================================================
-- jjan (짠) — Supabase Database Schema
-- Run this entire script in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  avatar_color text not null default '#F59E0B',
  avatar_url text,
  username_updated_at timestamptz,
  expo_push_token text,
  invite_verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{2,24}$')
);

-- Enforce max 1 username switch per 24 hours on the server
create or replace function public.enforce_username_change_cooldown()
returns trigger
language plpgsql
as $$
begin
  new.username := lower(trim(new.username));
  if new.username is distinct from old.username then
    if old.username_updated_at is not null
       and (now() - old.username_updated_at) < interval '24 hours' then
      raise exception 'Username can only be changed once every 24 hours.'
        using errcode = 'P0001';
    end if;
    new.username_updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists on_profile_username_update on public.profiles;
create trigger on_profile_username_update
  before update on public.profiles
  for each row execute procedure public.enforce_username_change_cooldown();

alter table public.profiles enable row level security;

create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Auto-create a profile row when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  raw_username text;
  clean_username text;
  display text;
  palette text[] := array['#F59E0B', '#EF4444', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6'];
  picked_color text;
begin
  raw_username := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(new.email, '@', 1)
  );
  clean_username := lower(regexp_replace(raw_username, '[^a-zA-Z0-9_]', '', 'g'));
  if length(clean_username) < 2 then
    clean_username := 'user_' || substr(new.id::text, 1, 6);
  end if;

  display := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    clean_username
  );
  picked_color := palette[1 + (abs(hashtext(new.id::text)) % array_length(palette, 1))];

  if exists (select 1 from public.profiles where username = substr(clean_username, 1, 24)) then
    clean_username := substr(clean_username, 1, 18) || '_' || substr(new.id::text, 1, 4);
  else
    clean_username := substr(clean_username, 1, 24);
  end if;

  insert into public.profiles (id, username, display_name, avatar_color)
  values (new.id, clean_username, display, picked_color)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. FRIENDSHIPS
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  constraint no_self_friendship check (requester_id <> addressee_id)
);

-- Prevent duplicate friendship rows regardless of direction
create unique index if not exists friendships_pair_unique
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

alter table public.friendships enable row level security;

create policy "Users can view their own friendships"
  on public.friendships for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

create policy "Users can send friend requests"
  on public.friendships for insert
  to authenticated
  with check (auth.uid() = requester_id);

create policy "Addressee can accept friend requests"
  on public.friendships for update
  to authenticated
  using (auth.uid() = addressee_id)
  with check (auth.uid() = addressee_id);

create policy "Either user can remove a friendship"
  on public.friendships for delete
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- Helper: check if two users are accepted friends
create or replace function public.are_friends(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester_id = user_a and addressee_id = user_b)
        or (requester_id = user_b and addressee_id = user_a))
  );
$$;

-- 3. CHECKINS
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  drink_id text not null,
  drink_name text not null,
  drink_category text not null,
  note text,
  back_photo_url text,
  front_photo_url text,
  latitude double precision,
  longitude double precision,
  location_name text,
  created_at timestamptz not null default now()
);

create index if not exists checkins_created_at_idx on public.checkins (created_at desc);
create index if not exists checkins_user_id_idx on public.checkins (user_id);

alter table public.checkins enable row level security;

create policy "Users can view own and accepted friends checkins"
  on public.checkins for select
  to authenticated
  using (
    auth.uid() = user_id
    or public.are_friends(auth.uid(), user_id)
  );

create policy "Users can create their own checkins"
  on public.checkins for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can delete their own checkins"
  on public.checkins for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. REACTIONS (Cheers / Emoji)
create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.checkins(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null default '🍻',
  created_at timestamptz not null default now(),
  unique (checkin_id, user_id, emoji)
);

alter table public.reactions enable row level security;

create policy "Users can view reactions on visible checkins"
  on public.reactions for select
  to authenticated
  using (
    exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

create policy "Users can add reactions"
  on public.reactions for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and c.user_id <> auth.uid()
        and public.are_friends(auth.uid(), c.user_id)
    )
  );

create policy "Users can remove their own reactions"
  on public.reactions for delete
  to authenticated
  using (auth.uid() = user_id);

-- 5. STORAGE BUCKET FOR DUAL PHOTOS
insert into storage.buckets (id, name, public)
values ('checkin-photos', 'checkin-photos', true)
on conflict (id) do nothing;

create policy "Authenticated users can upload their own checkin photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'checkin-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Anyone can view checkin photos"
  on storage.objects for select
  to public
  using (bucket_id = 'checkin-photos');

create policy "Users can delete their own checkin photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'checkin-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 6. STARRED FRIENDS (VIP push alerts)
create table if not exists public.starred_friends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint no_self_star check (user_id <> friend_id)
);

alter table public.starred_friends enable row level security;

create policy "Users can view their own starred friends"
  on public.starred_friends for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can star friends"
  on public.starred_friends for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Users can unstar friends"
  on public.starred_friends for delete
  to authenticated
  using (auth.uid() = user_id);

-- 7. NOTIFICATION LOG (server-side 30-min crew window & starred throttle)
create table if not exists public.notification_log (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('crew_window', 'starred_friend')),
  source_user_id uuid references public.profiles(id) on delete cascade,
  sent_at timestamptz not null default now()
);

create index if not exists notification_log_lookup_idx
  on public.notification_log (recipient_id, kind, sent_at desc);

alter table public.notification_log enable row level security;

-- 8. CHECKIN TAGS ("Drinking With" friend tagging)
create table if not exists public.checkin_tags (
  checkin_id uuid not null references public.checkins(id) on delete cascade,
  tagged_user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (checkin_id, tagged_user_id)
);

create index if not exists checkin_tags_user_idx on public.checkin_tags (tagged_user_id);

alter table public.checkin_tags enable row level security;

create policy "Users can view tags on visible checkins"
  on public.checkin_tags for select
  to authenticated
  using (
    tagged_user_id = auth.uid()
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

create policy "Checkin author can tag friends"
  on public.checkin_tags for insert
  to authenticated
  with check (
    exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = auth.uid()
    )
  );

create policy "Author or tagged user can remove tag"
  on public.checkin_tags for delete
  to authenticated
  using (
    tagged_user_id = auth.uid()
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = auth.uid()
    )
  );

-- 9. COMMENTS (Strava-style feed preview + full post thread)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.checkins(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 280),
  created_at timestamptz not null default now()
);

create index if not exists comments_checkin_created_idx
  on public.comments (checkin_id, created_at asc);

alter table public.comments enable row level security;

create policy "Users can view comments on visible checkins"
  on public.comments for select
  to authenticated
  using (
    exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

create policy "Users can comment on visible checkins"
  on public.comments for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

create policy "Author or checkin owner can delete comments"
  on public.comments for delete
  to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = auth.uid()
    )
  );

-- 9b. COMMENT LIKES (Heart someone else's comment)
create table if not exists public.comment_likes (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (comment_id, user_id)
);

create index if not exists comment_likes_comment_id_idx
  on public.comment_likes (comment_id);

alter table public.comment_likes enable row level security;

create policy "Users can view comment likes on visible checkins"
  on public.comment_likes for select
  to authenticated
  using (
    exists (
      select 1
      from public.comments cm
      join public.checkins c on c.id = cm.checkin_id
      where cm.id = comment_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

create policy "Users can like others comments on visible checkins"
  on public.comment_likes for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.comments cm
      join public.checkins c on c.id = cm.checkin_id
      where cm.id = comment_id
        and cm.user_id <> auth.uid()
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

create policy "Users can unlike their own comment likes"
  on public.comment_likes for delete
  to authenticated
  using (auth.uid() = user_id);

-- 10. INVITE CODES (Gated beta + auto-friend on redeem)
create table if not exists public.invite_codes (
  code text primary key,
  created_by uuid references public.profiles(id) on delete set null,
  max_uses int not null default 1 check (max_uses >= 1 and max_uses <= 100),
  use_count int not null default 0 check (use_count >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.invite_redemptions (
  code text not null references public.invite_codes(code) on delete cascade,
  redeemed_by uuid not null references public.profiles(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, redeemed_by)
);

alter table public.invite_codes enable row level security;
alter table public.invite_redemptions enable row level security;

create policy "Users can view their own invite codes"
  on public.invite_codes for select
  to authenticated
  using (auth.uid() = created_by);

create policy "Verified users can create invite codes"
  on public.invite_codes for insert
  to authenticated
  with check (
    auth.uid() = created_by
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.invite_verified = true
    )
  );

create policy "Users can delete their own invite codes"
  on public.invite_codes for delete
  to authenticated
  using (auth.uid() = created_by);

create policy "Users can view redemptions of their codes or own redemptions"
  on public.invite_redemptions for select
  to authenticated
  using (
    redeemed_by = auth.uid()
    or exists (
      select 1 from public.invite_codes ic
      where ic.code = code and ic.created_by = auth.uid()
    )
  );

create or replace function public.redeem_invite_code(p_code text)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  normalized text := upper(trim(coalesce(p_code, '')));
  uid uuid := auth.uid();
  inv record;
  inviter_row record;
  already_used boolean;
begin
  if uid is null then
    raise exception 'You must be signed in to redeem an invite code.' using errcode = 'P0001';
  end if;

  if normalized = '' then
    raise exception 'Enter an invite code first.' using errcode = 'P0001';
  end if;

  select * into inv
  from public.invite_codes
  where code = normalized
  for update;

  if not found then
    raise exception 'Invalid invite code. Double-check with your friend!' using errcode = 'P0001';
  end if;

  select exists (
    select 1 from public.invite_redemptions
    where code = normalized and redeemed_by = uid
  ) into already_used;

  if not already_used then
    if inv.use_count >= inv.max_uses then
      raise exception 'This invite code has already been used.' using errcode = 'P0001';
    end if;

    insert into public.invite_redemptions (code, redeemed_by)
    values (normalized, uid);

    update public.invite_codes
    set use_count = use_count + 1
    where code = normalized;
  end if;

  update public.profiles
  set invite_verified = true
  where id = uid;

  if inv.created_by is not null and inv.created_by <> uid then
    -- Upgrade any pending friendship or insert a new accepted friendship
    update public.friendships
    set status = 'accepted'
    where (requester_id = inv.created_by and addressee_id = uid)
       or (requester_id = uid and addressee_id = inv.created_by);

    if not found then
      insert into public.friendships (requester_id, addressee_id, status)
      values (inv.created_by, uid, 'accepted')
      on conflict do nothing;
    end if;

    select username, display_name into inviter_row
    from public.profiles
    where id = inv.created_by;
  end if;

  return jsonb_build_object(
    'ok', true,
    'inviter_username', coalesce(inviter_row.username, null),
    'inviter_display_name', coalesce(inviter_row.display_name, null)
  );
end;
$$;
