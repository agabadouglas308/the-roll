alter table profiles add column if not exists is_admin boolean not null default false;
create or replace function public.is_admin(uid uuid) returns boolean language sql security definer stable set search_path = public as $$
  select coalesce((select is_admin from profiles where id = uid), false)
$$;
create table if not exists verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  roll_number text not null,
  year_admitted int not null,
  document_path text not null,
  status text not null default 'pending',
  notes text,
  reviewer_id uuid references profiles(id),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index if not exists vr_status_idx on verification_requests(status, submitted_at desc);
create index if not exists vr_user_idx on verification_requests(user_id, submitted_at desc);
alter table verification_requests enable row level security;
create policy "own requests read" on verification_requests for select using (auth.uid() = user_id);
create policy "own requests insert" on verification_requests for insert with check (auth.uid() = user_id and status = 'pending');
create policy "admins read all" on verification_requests for select using (public.is_admin(auth.uid()));
create policy "admins update all" on verification_requests for update using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
insert into storage.buckets (id, name, public) values ('verification-docs', 'verification-docs', false) on conflict (id) do nothing;
create policy "own docs read" on storage.objects for select using (
  bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own docs write" on storage.objects for insert with check (
  bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own docs update" on storage.objects for update using (
  bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own docs delete" on storage.objects for delete using (
  bucket_id = 'verification-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "admins read docs" on storage.objects for select using (
  bucket_id = 'verification-docs' and public.is_admin(auth.uid()));
