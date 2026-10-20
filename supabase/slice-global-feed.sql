alter table posts alter column room_id drop not null;

-- Update Select Policy: Anyone can read global posts, or posts in rooms they joined
drop policy if exists "posts readable in joined rooms" on posts;
create policy "posts readable" on posts for select using (
  room_id is null
  or exists (
    select 1 from room_members 
    where user_id = auth.uid() and room_id = posts.room_id
  )
);

-- Update Insert Policy: Anyone signed in can post globally, or in rooms they joined
drop policy if exists "members can post" on posts;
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
