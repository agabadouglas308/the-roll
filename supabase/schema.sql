create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'Advocate',
  roll_number text,
  year_admitted int,
  practice_area text,
  verification text not null default 'none',
  created_at timestamptz not null default now()
);
create table if not exists rooms (id text primary key, name text not null, description text);
create table if not exists room_members (
  user_id uuid references profiles(id) on delete cascade,
  room_id text references rooms(id) on delete cascade,
  last_read_at timestamptz default now(),
  primary key (user_id, room_id)
);
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  room_id text references rooms(id) on delete cascade,
  author_id uuid references profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
alter table profiles enable row level security;
alter table rooms enable row level security;
alter table room_members enable row level security;
alter table posts enable row level security;
create policy "profiles are readable" on profiles for select using (true);
create policy "own profile update" on profiles for update using (auth.uid() = id);
create policy "rooms readable" on rooms for select using (true);
create policy "own memberships read" on room_members for select using (auth.uid() = user_id);
create policy "own memberships write" on room_members for insert with check (auth.uid() = user_id);
create policy "own memberships delete" on room_members for delete using (auth.uid() = user_id);
create policy "posts readable in joined rooms" on posts for select using (
  exists (select 1 from room_members where user_id = auth.uid() and room_id = posts.room_id));
create policy "members can post" on posts for insert with check (
  auth.uid() = author_id
  and exists (select 1 from room_members where user_id = auth.uid() and room_id = posts.room_id));
insert into rooms (id, name, description) values
  ('land','Land Law','Titles, caveats, registries and land disputes'),
  ('lit','Litigation','Procedure, practice directions and cause lists'),
  ('com','Commercial and Fintech','Companies, payments and mobile money regulation'),
  ('dp','Data Protection and AI','Compliance, tech and AI law'),
  ('yng','Young Advocates','Pupillage, the LDC and your first years at the Bar'),
  ('sch','Legal Scholarship','Doctrine, reform and academic debate')
on conflict (id) do update set name = excluded.name, description = excluded.description;
