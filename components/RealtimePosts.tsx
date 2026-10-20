'use client';
import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import PostCard, { type Post } from './PostCard';

export default function RealtimePosts({
  initial,
  roomIds,
  showRoom,
  emptyText,
}: {
  initial: Post[];
  roomIds: string[];
  showRoom?: boolean;
  emptyText: string;
}) {
  const supabase = createClient();
  const [posts, setPosts] = useState<Post[]>(initial);

  const refetch = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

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

    const mapped = (data ?? []).map((p: any) => ({
      ...p,
      saved_by_me: (p.post_saves ?? []).some((s: any) => s.user_id === user.id),
    }));
    setPosts(mapped);
  }, [supabase, roomIds]);

  useEffect(() => {
    setPosts(initial);
  }, [initial]);

  useEffect(() => {
    const ch = supabase
      .channel(`feed:${roomIds.join(',') || 'global'}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        () => refetch()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabase, roomIds, refetch]);

  if (posts.length === 0) {
    return <p style={{ color: 'var(--mute)' }}>{emptyText}</p>;
  }
  return (
    <>
      {posts.map(p => (
        <PostCard key={p.id} post={p} showRoom={showRoom} />
      ))}
    </>
  );
}
