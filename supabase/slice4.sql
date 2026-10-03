create table if not exists chambers (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  host_id uuid not null references profiles(id) on delete cascade,
  room_id text references rooms(id),
  type text not null default 'open',
  status text not null default 'live',
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists chambers_status_idx on chambers(status, started_at desc);
create table if not exists chamber_participants (
  chamber_id uuid references chambers(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text not null default 'listener',
  hand_raised boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (chamber_id, user_id)
);
alter table chambers enable row level security;
alter table chamber_participants enable row level security;
create policy "chambers readable" on chambers for select using (true);
create policy "verified can host" on chambers for insert with check (
  auth.uid() = host_id
  and exists (select 1 from profiles where id = auth.uid() and verification = 'verified'));
create policy "host can end chamber" on chambers for update using (auth.uid() = host_id);
create policy "participants readable" on chamber_participants for select using (true);
create policy "self join as listener" on chamber_participants for insert with check (auth.uid() = user_id and role = 'listener');
create policy "self update hand" on chamber_participants for update using (auth.uid() = user_id)
with check (auth.uid() = user_id and role = (select role from chamber_participants cp where cp.chamber_id = chamber_participants.chamber_id and cp.user_id = auth.uid()));
create policy "host manages roles" on chamber_participants for update using (
  exists (select 1 from chambers c where c.id = chamber_participants.chamber_id and c.host_id = auth.uid()))
with check (exists (select 1 from chambers c where c.id = chamber_participants.chamber_id and c.host_id = auth.uid()));
create policy "self leave" on chamber_participants for delete using (
  auth.uid() = user_id or exists (select 1 from chambers c where c.id = chamber_participants.chamber_id and c.host_id = auth.uid()));
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chamber_participants')
  then alter publication supabase_realtime add table chamber_participants; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chambers')
  then alter publication supabase_realtime add table chambers; end if;
end $$;
