import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import RealtimePosts from '@/components/RealtimePosts';
import SearchButton from '@/components/SearchButton';
import Bell from '@/components/notifications/Bell';
import type { Post } from '@/components/PostCard';

export default async function Feed() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: memberships } = await supabase
    .from('room_members').select('room_id').eq('user_id', user!.id);
  const roomIds = (memberships ?? []).map(m => m.room_id);

  const { data } = await supabase
    .from('posts')
    .select(`
      id, body, created_at, room_id, save_count, comment_count,
      author:profiles(name), rooms(name), post_saves(user_id)
    `)
    .in('room_id', roomIds.length ? roomIds : ['__none__'])
    .order('created_at', { ascending: false })
    .limit(50);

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
          <p className="mt-1 max-w-[30ch]" style={{ color: 'var(--mute)' }}>
            For everyone on the Roll of Advocates, and everyone about to be.
          </p>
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

      <RealtimePosts initial={initial} roomIds={roomIds} showRoom emptyText="No posts yet." />

      {roomIds.length === 0 && (
        <p className="mt-3 text-sm" style={{ color: 'var(--mute)' }}>
          <Link href="/rooms" className="underline">Join a room</Link> to see updates here.
        </p>
      )}
    </>
  );
}
