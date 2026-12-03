-- ============================================================================
-- Jjan! Production Features Migration (Idempotent — safe to run anytime)
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- Covers: username cooldown, starred friends + notification log,
--         "Drinking With" tags, comments, and invite codes (+ backfill existing users)
-- ============================================================================

-- 1. Profile columns (avatar, daily username cooldown, invite gate)
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists username_updated_at timestamptz;
alter table public.profiles add column if not exists invite_verified boolean not null default false;

-- Backfill all existing users so current accounts are never locked out!
update public.profiles set invite_verified = true where invite_verified = false;

-- Daily @username cooldown trigger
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

-- 2. Starred friends + Notification log
create table if not exists public.starred_friends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint no_self_star check (user_id <> friend_id)
);

alter table public.starred_friends enable row level security;

drop policy if exists "Users can view their own starred friends" on public.starred_friends;
create policy "Users can view their own starred friends"
  on public.starred_friends for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can star friends" on public.starred_friends;
create policy "Users can star friends"
  on public.starred_friends for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can unstar friends" on public.starred_friends;
create policy "Users can unstar friends"
  on public.starred_friends for delete to authenticated
  using (auth.uid() = user_id);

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

-- 3. Check-in Tags ("Drinking With" friend tagging)
create table if not exists public.checkin_tags (
  checkin_id uuid not null references public.checkins(id) on delete cascade,
  tagged_user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (checkin_id, tagged_user_id)
);

create index if not exists checkin_tags_user_idx on public.checkin_tags (tagged_user_id);
alter table public.checkin_tags enable row level security;

drop policy if exists "Users can view tags on visible checkins" on public.checkin_tags;
create policy "Users can view tags on visible checkins"
  on public.checkin_tags for select to authenticated
  using (
    tagged_user_id = auth.uid()
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

drop policy if exists "Checkin author can tag friends" on public.checkin_tags;
create policy "Checkin author can tag friends"
  on public.checkin_tags for insert to authenticated
  with check (
    exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "Author or tagged user can remove tag" on public.checkin_tags;
create policy "Author or tagged user can remove tag"
  on public.checkin_tags for delete to authenticated
  using (
    tagged_user_id = auth.uid()
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = auth.uid()
    )
  );

-- 4. Comments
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

drop policy if exists "Users can view comments on visible checkins" on public.comments;
create policy "Users can view comments on visible checkins"
  on public.comments for select to authenticated
  using (
    exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

drop policy if exists "Users can comment on visible checkins" on public.comments;
create policy "Users can comment on visible checkins"
  on public.comments for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.checkins c
      where c.id = checkin_id
        and (c.user_id = auth.uid() or public.are_friends(auth.uid(), c.user_id))
    )
  );

drop policy if exists "Author or checkin owner can delete comments" on public.comments;
create policy "Author or checkin owner can delete comments"
  on public.comments for delete to authenticated
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.checkins c
      where c.id = checkin_id and c.user_id = auth.uid()
    )
  );

-- 5. Invite Codes + Auto-Friend Redemption RPC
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

drop policy if exists "Users can view their own invite codes" on public.invite_codes;
create policy "Users can view their own invite codes"
  on public.invite_codes for select to authenticated
  using (auth.uid() = created_by);

drop policy if exists "Verified users can create invite codes" on public.invite_codes;
create policy "Verified users can create invite codes"
  on public.invite_codes for insert to authenticated
  with check (
    auth.uid() = created_by
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.invite_verified = true
    )
  );

drop policy if exists "Users can delete their own invite codes" on public.invite_codes;
create policy "Users can delete their own invite codes"
  on public.invite_codes for delete to authenticated
  using (auth.uid() = created_by);

drop policy if exists "Users can view redemptions of their codes or own redemptions" on public.invite_redemptions;
create policy "Users can view redemptions of their codes or own redemptions"
  on public.invite_redemptions for select to authenticated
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
