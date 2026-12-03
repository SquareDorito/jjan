-- ============================================================================
-- Jjan! Comment Likes + No Self-React Migration (Idempotent)
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Disallow reacting to your own check-in (friends only)
drop policy if exists "Users can add reactions" on public.reactions;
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

-- 2. Comment Likes (heart someone else's comment)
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

drop policy if exists "Users can view comment likes on visible checkins" on public.comment_likes;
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

drop policy if exists "Users can like others comments on visible checkins" on public.comment_likes;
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

drop policy if exists "Users can unlike their own comment likes" on public.comment_likes;
create policy "Users can unlike their own comment likes"
  on public.comment_likes for delete
  to authenticated
  using (auth.uid() = user_id);
