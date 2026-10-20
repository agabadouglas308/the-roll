import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import RealtimePosts from '@/components/RealtimePosts';
import SearchButton from '@/components/SearchButton';
import Bell from '@/components/notifications/Bell';
import FeedComposer from '@/components/FeedComposer';
import type { Post } from '@/components/PostCard';

export default async function Feed() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles').select('name').eq('id', user!.id).single();

  const { data: memberships } = await supabase
    .from('room_members').select('room_id').eq('user_id', user!.id);
  const roomIds = (memberships ?? []).map(m => m.room_id);

  // Fetch Global posts (room_id is null) OR posts in joined rooms
  let query = supabase
    .from('posts')
    .select(`
      id, body, created_at, room_id, save_count, comment_count,
      author:profiles(name), rooms(name), post_saves(user_id)
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  if (roomIds.length > 0) {
    const roomFilter = roomIds.map(id => `"${id}"`).join(',');
    query = query.or(`room_id.is.null,room_id.in.(${roomFilter})`);
  } else {
    query = query.is('room_id', null);
  }

  const { data } = await query;

  const initial: Post[] = (data ?? []).map((p: any) => ({
    ...p,
    saved_by_me: (p.post_saves ?? []).some((s: any) => s.user_id === user!.id),
  }));

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[34px] leading-tight">
            The Roll{' '}
            <span className="align-top text-[11px] font-semibold"
                  style={{ color: 'var(--grn)' }}>VERIFIED</span>
          </h1>
        </div>
        <div className="flex items-center gap-1">
          <SearchButton />
          <Bell />
        </div>
      </header>

      <div className="my-5 flex items-center gap-3 text-[15px]" style={{ color: 'var(--acc)' }}>
        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
        Your network
        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
      </div>

      <FeedComposer name={profile?.name ?? 'Advocate'} />

      <RealtimePosts initial={initial} roomIds={roomIds} showRoom emptyText="No posts yet." />
    </>
  );
}
