create table if not exists clerkships (
  id uuid primary key default gen_random_uuid(),
  org text not null,
  title text not null,
  body text not null,
  area text not null,
  posted_by uuid references profiles(id) on delete set null,
  status text not null default 'open',   -- open | closed
  created_at timestamptz not null default now()
);
create index if not exists clerkships_status_idx on clerkships(status, created_at desc);
create index if not exists clerkships_area_idx   on clerkships(area);

create table if not exists clerkship_applications (
  id uuid primary key default gen_random_uuid(),
  clerkship_id uuid references clerkships(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  note text,
  created_at timestamptz not null default now(),
  unique (clerkship_id, user_id)
);

alter table clerkships enable row level security;
alter table clerkship_applications enable row level security;

drop policy if exists "clerkships readable" on clerkships;
drop policy if exists "verified can post clerkships" on clerkships;
drop policy if exists "poster can close clerkship" on clerkships;

create policy "clerkships readable"
on clerkships for select using (true);

create policy "verified can post clerkships"
on clerkships for insert with check (
  auth.uid() = posted_by
  and exists (select 1 from profiles where id = auth.uid() and verification = 'verified')
);

create policy "poster can close clerkship"
on clerkships for update using (auth.uid() = posted_by);

drop policy if exists "own apps read" on clerkship_applications;
drop policy if exists "own apps insert" on clerkship_applications;
drop policy if exists "own apps delete" on clerkship_applications;
drop policy if exists "poster reads apps" on clerkship_applications;

create policy "own apps read"
on clerkship_applications for select using (auth.uid() = user_id);

create policy "own apps insert"
on clerkship_applications for insert with check (auth.uid() = user_id);

create policy "own apps delete"
on clerkship_applications for delete using (auth.uid() = user_id);

create policy "poster reads apps"
on clerkship_applications for select using (
  exists (select 1 from clerkships c
    where c.id = clerkship_applications.clerkship_id and c.posted_by = auth.uid())
);

-- seed a few sample clerkships so the tab isn't empty
insert into clerkships (org, title, body, area)
select * from (values
  ('A.A & Partners', 'Two law clerks — litigation',
   'Drafting, court filings and file management in Kampala. LDC graduates preferred.', 'Litigation'),
  ('Sample Chambers', 'Clerkship in land and conveyancing',
   'Title searches, transfers and registry follow-ups. Six months, possible retention.', 'Land Law'),
  ('Sample Fintech Counsel', 'Legal intern — payments compliance',
   'Licensing research and policy drafting for a mobile money client.', 'Commercial')
) v(org, title, body, area)
where not exists (select 1 from clerkships);
