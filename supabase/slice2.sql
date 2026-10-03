alter table posts add column if not exists save_count int not null default 0;
alter table posts add column if not exists comment_count int not null default 0;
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
create or replace function public.bump_save_count() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update posts set save_count = save_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then update posts set save_count = greatest(save_count - 1, 0) where id = old.post_id; end if;
  return null;
end $$;
create or replace function public.bump_comment_count() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update posts set comment_count = comment_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then update posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id; end if;
  return null;
end $$;
drop trigger if exists trg_save_count on post_saves;
create trigger trg_save_count after insert or delete on post_saves for each row execute function public.bump_save_count();
drop trigger if exists trg_comment_count on post_comments;
create trigger trg_comment_count after insert or delete on post_comments for each row execute function public.bump_comment_count();
alter table post_saves enable row level security;
alter table post_comments enable row level security;
create policy "own saves read" on post_saves for select using (auth.uid() = user_id);
create policy "own saves write" on post_saves for insert with check (auth.uid() = user_id);
create policy "own saves delete" on post_saves for delete using (auth.uid() = user_id);
create policy "comments readable" on post_comments for select using (
  exists (select 1 from posts p join room_members rm on rm.room_id = p.room_id
    where p.id = post_comments.post_id and rm.user_id = auth.uid()));
create policy "comments writable" on post_comments for insert with check (
  auth.uid() = author_id
  and exists (select 1 from posts p join room_members rm on rm.room_id = p.room_id
    where p.id = post_comments.post_id and rm.user_id = auth.uid()));
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='posts')
  then alter publication supabase_realtime add table posts; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='post_comments')
  then alter publication supabase_realtime add table post_comments; end if;
end $$;
