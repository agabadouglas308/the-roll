-- Fix: host couldn't insert themselves as 'host'.
drop policy if exists "self join as listener" on chamber_participants;

create policy "self insert"
on chamber_participants for insert with check (
  auth.uid() = user_id
  and (
    role = 'listener'
    or (role = 'host' and exists (
      select 1 from chambers c
      where c.id = chamber_participants.chamber_id
        and c.host_id = auth.uid()
    ))
  )
);

-- Backfill: any host missing from chamber_participants gets added.
insert into chamber_participants (chamber_id, user_id, role)
select c.id, c.host_id, 'host'
from chambers c
where not exists (
  select 1 from chamber_participants cp
  where cp.chamber_id = c.id and cp.user_id = c.host_id
);

-- Realtime on participant hand + role changes (already enabled, kept idempotent).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='chamber_participants'
  ) then
    alter publication supabase_realtime add table chamber_participants;
  end if;
end $$;
