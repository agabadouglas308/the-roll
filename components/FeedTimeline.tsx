'use client';
import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';
import FeedComposer from './FeedComposer';
import PostCard from './PostCard';

const TABS = [
  { id: 'all', label: 'For you' },
  { id: 'mine', label: 'Your posts' },
] as const;

type Tab = typeof TABS[number]['id'];

export default function FeedTimeline({
  initial,
  mineInitial,
  roomIds,
  name,
}: {
  initial: Post[];
  mineInitial: Post[];
  roomIds: string[];
  name: string;
}) {
  const supabase = createClient();
  const [tab, setTab] = useState<Tab>('all');
  const [all, setAll] = useState<Post[]>(initial);
  const [mine, setMine] = useState<Post[]>(mineInitial);

  const refetch = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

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

    const mineQuery = supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('author_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    const [{ data: allData }, { data: mineData }] = await Promise.all([allQuery, mineQuery]);
    if (allData) setAll(allData.map(row => mapPost(row, user.id)));
    if (mineData) setMine(mineData.map(row => mapPost(row, user.id)));
  }, [supabase, roomIds]);

  useEffect(() => {
    const ch = supabase
      .channel('feed:timeline')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        () => refetch()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'post_media' },
        () => refetch()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabase, refetch]);

  function handlePosted(post: Post) {
    const prepend = (prev: Post[]) => [post, ...prev.filter(p => p.id !== post.id)];
    setAll(prepend);
    setMine(prepend);
  }

  const posts = tab === 'all' ? all : mine;

  return (
    <>
      <div className="mt-4 flex border-b" style={{ borderColor: 'var(--line)' }} role="tablist" aria-label="Feed">
        {TABS.map(t => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              aria-selected={active}
              role="tab"
              className="relative flex-1 py-3 text-sm font-semibold transition"
              style={{ color: active ? 'var(--ink)' : 'var(--mute)' }}
            >
              {t.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px mx-auto h-0.5 w-14 rounded-full"
                      style={{ background: 'var(--acc)' }} />
              )}
            </button>
          );
        })}
      </div>

      <FeedComposer name={name} onPosted={handlePosted} />

      {posts.length === 0 ? (
        <div className="py-12 text-center">
          <p className="font-semibold">
            {tab === 'mine' ? 'You haven’t posted yet' : 'No posts yet'}
          </p>
          <p className="mx-auto mt-1 max-w-[280px] text-sm" style={{ color: 'var(--mute)' }}>
            {tab === 'mine'
              ? 'Your posts will show up here. Share your first update above.'
              : 'Be the first to start the conversation with your network.'}
          </p>
        </div>
      ) : (
        posts.map(p => <PostCard key={p.id} post={p} showRoom />)
      )}
    </>
  );
}
