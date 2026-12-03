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
  with check (auth.uid() = user_id);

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
