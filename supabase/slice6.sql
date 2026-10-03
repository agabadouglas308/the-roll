create table if not exists scheduled_chambers (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  host_id uuid not null references profiles(id) on delete cascade,
  room_id text references rooms(id),
  type text not null default 'open',
  starts_at timestamptz not null,
  status text not null default 'scheduled', -- scheduled | live | cancelled
  live_chamber_id uuid references chambers(id),
  created_at timestamptz not null default now()
);
create index if not exists sched_starts_idx on scheduled_chambers(status, starts_at);

create table if not exists reminders (
  user_id uuid references profiles(id) on delete cascade,
  scheduled_id uuid references scheduled_chambers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, scheduled_id)
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  href text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notif_user_idx on notifications(user_id, created_at desc);

alter table scheduled_chambers enable row level security;
alter table reminders enable row level security;
alter table notifications enable row level security;

drop policy if exists "sched readable"     on scheduled_chambers;
drop policy if exists "verified can schedule" on scheduled_chambers;
drop policy if exists "host updates sched"  on scheduled_chambers;

create policy "sched readable"
on scheduled_chambers for select using (true);

create policy "verified can schedule"
on scheduled_chambers for insert with check (
  auth.uid() = host_id
  and exists (select 1 from profiles where id = auth.uid() and verification = 'verified')
);

create policy "host updates sched"
on scheduled_chambers for update using (auth.uid() = host_id);

drop policy if exists "own reminders read"   on reminders;
drop policy if exists "own reminders write"  on reminders;
drop policy if exists "own reminders delete" on reminders;

create policy "own reminders read"   on reminders for select using (auth.uid() = user_id);
create policy "own reminders write"  on reminders for insert with check (auth.uid() = user_id);
create policy "own reminders delete" on reminders for delete using (auth.uid() = user_id);

drop policy if exists "own notif read"   on notifications;
drop policy if exists "own notif update" on notifications;

create policy "own notif read"   on notifications for select using (auth.uid() = user_id);
create policy "own notif update" on notifications for update using (auth.uid() = user_id);

-- realtime
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications')
  then alter publication supabase_realtime add table notifications; end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='scheduled_chambers')
  then alter publication supabase_realtime add table scheduled_chambers; end if;
end $$;

-- seed two upcoming
insert into scheduled_chambers (topic, host_id, starts_at)
select 'The EACJ and regional integration: where next?', p.id, now() + interval '2 days'
from profiles p where p.verification = 'verified' limit 1
on conflict do nothing;
