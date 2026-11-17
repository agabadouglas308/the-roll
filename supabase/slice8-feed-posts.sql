-- Feed posts: create, comment and like.
-- Safe to run more than once.

-- Posts can be global (room_id is null) or belong to a room.
alter table posts alter column room_id drop not null;

-- Counters kept in sync by triggers below.
alter table posts add column if not exists save_count int not null default 0;
alter table posts add column if not exists comment_count int not null default 0;

create index if not exists posts_created_at_idx on posts (created_at desc);

create table if not exists post_saves (
  user_id uuid references profiles(id) on delete cascade,
  post_id uuid references posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references posts(id) on delete cascade,
  author_id uuid references profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists post_comments_post_idx
  on post_comments (post_id, created_at);

create or replace function public.bump_save_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update posts set save_count = save_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update posts set save_count = greatest(save_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

create or replace function public.bump_comment_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update posts set comment_count = comment_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end $$;

drop trigger if exists trg_save_count on post_saves;
create trigger trg_save_count
  after insert or delete on post_saves
  for each row execute function public.bump_save_count();

drop trigger if exists trg_comment_count on post_comments;
create trigger trg_comment_count
  after insert or delete on post_comments
  for each row execute function public.bump_comment_count();

-- Posts ------------------------------------------------------------------
alter table posts enable row level security;

-- Global posts are readable by everyone signed in; room posts only by members.
drop policy if exists "posts readable in joined rooms" on posts;
drop policy if exists "posts readable" on posts;
create policy "posts readable" on posts for select using (
  room_id is null
  or exists (
    select 1 from room_members
    where user_id = auth.uid() and room_id = posts.room_id
  )
);

-- Anyone signed in can post globally or in a room they have joined.
drop policy if exists "members can post" on posts;
drop policy if exists "anyone can post" on posts;
create policy "anyone can post" on posts for insert with check (
  auth.uid() = author_id
  and (
    room_id is null
    or exists (
      select 1 from room_members
      where user_id = auth.uid() and room_id = posts.room_id
    )
  )
);

drop policy if exists "own posts update" on posts;
create policy "own posts update" on posts for update using (auth.uid() = author_id);

drop policy if exists "own posts delete" on posts;
create policy "own posts delete" on posts for delete using (auth.uid() = author_id);

-- Comments ---------------------------------------------------------------
alter table post_comments enable row level security;

-- Comments are readable on global posts and on posts in rooms you have joined.
drop policy if exists "comments readable" on post_comments;
create policy "comments readable" on post_comments for select using (
  exists (
    select 1 from posts p
    where p.id = post_comments.post_id
      and (
        p.room_id is null
        or exists (
          select 1 from room_members rm
          where rm.room_id = p.room_id and rm.user_id = auth.uid()
        )
      )
  )
);

drop policy if exists "comments writable" on post_comments;
create policy "comments writable" on post_comments for insert with check (
  auth.uid() = author_id
  and exists (
    select 1 from posts p
    where p.id = post_comments.post_id
      and (
        p.room_id is null
        or exists (
          select 1 from room_members rm
          where rm.room_id = p.room_id and rm.user_id = auth.uid()
        )
      )
  )
);

drop policy if exists "own comments delete" on post_comments;
create policy "own comments delete" on post_comments for delete using (auth.uid() = author_id);

-- Likes (stored in post_saves) -------------------------------------------
alter table post_saves enable row level security;

drop policy if exists "own saves read" on post_saves;
create policy "own saves read" on post_saves for select using (auth.uid() = user_id);

drop policy if exists "own saves write" on post_saves;
create policy "own saves write" on post_saves for insert with check (auth.uid() = user_id);

drop policy if exists "own saves delete" on post_saves;
create policy "own saves delete" on post_saves for delete using (auth.uid() = user_id);

-- Backfill counters for likes/comments created before the triggers existed.
update posts p
set save_count = (
  select count(*) from post_saves s where s.post_id = p.id
);

update posts p
set comment_count = (
  select count(*) from post_comments c where c.post_id = p.id
);

-- Realtime ---------------------------------------------------------------
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'posts'
  ) then
    alter publication supabase_realtime add table posts;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'post_comments'
  ) then
    alter publication supabase_realtime add table post_comments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'post_saves'
  ) then
    alter publication supabase_realtime add table post_saves;
  end if;
end $$;
