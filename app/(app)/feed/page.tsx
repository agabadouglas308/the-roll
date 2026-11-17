import { createClient } from '@/lib/supabase/server';
import FeedTimeline from '@/components/FeedTimeline';
import SearchButton from '@/components/SearchButton';
import Bell from '@/components/notifications/Bell';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';

export default async function Feed() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles').select('name').eq('id', user!.id).single();

  const { data: memberships } = await supabase
    .from('room_members').select('room_id').eq('user_id', user!.id);
  const roomIds = (memberships ?? []).map(m => m.room_id);

  // "For you": global posts plus posts in rooms the user has joined.
  let allQuery = supabase
    .from('posts')
    .select(POST_SELECT)
    .order('created_at', { ascending: false })
    .limit(50);

  if (roomIds.length > 0) {
    const roomFilter = roomIds.map(id => `"${id}"`).join(',');
    allQuery = allQuery.or(`room_id.is.null,room_id.in.(${roomFilter})`);
  } else {
    allQuery = allQuery.is('room_id', null);
  }

  // "Your posts": everything this user has posted, anywhere.
  const mineQuery = supabase
    .from('posts')
    .select(POST_SELECT)
    .eq('author_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(50);

  const [{ data: allData }, { data: mineData }] = await Promise.all([allQuery, mineQuery]);

  const initial: Post[] = (allData ?? []).map(row => mapPost(row, user!.id));
  const mineInitial: Post[] = (mineData ?? []).map(row => mapPost(row, user!.id));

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

      <FeedTimeline
        initial={initial}
        mineInitial={mineInitial}
        roomIds={roomIds}
        name={profile?.name ?? 'Advocate'}
      />
    </>
  );
}
