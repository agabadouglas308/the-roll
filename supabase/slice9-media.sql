-- Feed media: images and videos on posts and replies.
-- Safe to run more than once.

-- Storage bucket ----------------------------------------------------------
-- Public reads so posts can render media with a plain URL.
-- Uploads are namespaced per user: <user-id>/<uuid>.<ext>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  52428800, -- 50 MB, the larger of the two per-type limits
  array[
    'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'image/heic', 'image/heif',
    'video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "media owner insert" on storage.objects;
create policy "media owner insert" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "media owner update" on storage.objects;
create policy "media owner update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "media owner delete" on storage.objects;
create policy "media owner delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Post media --------------------------------------------------------------
create table if not exists post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  url text not null,
  kind text not null check (kind in ('image', 'video')),
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists post_media_post_idx on post_media (post_id, sort);

alter table post_media enable row level security;

-- Media follows the visibility of its post (global, or a room you joined).
drop policy if exists "post media readable" on post_media;
create policy "post media readable" on post_media for select using (
  exists (
    select 1 from posts p
    where p.id = post_media.post_id
      and (
        p.room_id is null
        or exists (
          select 1 from room_members rm
          where rm.room_id = p.room_id and rm.user_id = auth.uid()
        )
      )
  )
);

-- Only the post author can attach or remove media on it.
drop policy if exists "post media insert by author" on post_media;
create policy "post media insert by author" on post_media for insert with check (
  exists (
    select 1 from posts p
    where p.id = post_media.post_id and p.author_id = auth.uid()
  )
);

drop policy if exists "post media delete by author" on post_media;
create policy "post media delete by author" on post_media for delete using (
  exists (
    select 1 from posts p
    where p.id = post_media.post_id and p.author_id = auth.uid()
  )
);

-- Reply media -------------------------------------------------------------
alter table post_comments add column if not exists media_url text;
alter table post_comments add column if not exists media_kind text;

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'post_comments_media_kind_check'
  ) then
    alter table post_comments
      add constraint post_comments_media_kind_check
      check (media_kind in ('image', 'video'));
  end if;
end $$;

-- Realtime ----------------------------------------------------------------
-- The post row lands before its media rows, so listeners also watch
-- post_media to pick the attachments up in the same refresh.
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'post_media'
  ) then
    alter publication supabase_realtime add table post_media;
  end if;
end $$;

notify pgrst, 'reload schema';
