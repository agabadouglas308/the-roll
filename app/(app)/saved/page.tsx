import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PostCard, { type Post } from '@/components/PostCard';

export default async function Saved() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data } = await supabase
    .from('post_saves')
    .select(`
      created_at,
      post:posts (
        id, body, created_at, room_id, save_count, comment_count,
        author:profiles(name), rooms(name)
      )
    `)
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false });

  const posts: Post[] = ((data ?? []) as unknown as Array<{ post: Post | null }>)
    .map(r => r.post)
    .filter((p): p is Post => Boolean(p))
    .map(p => ({ ...p, saved_by_me: true }));

  return (
    <>
      <h1 className="mb-4 text-[28px]">Saved</h1>
      {posts.length === 0 && (
        <p style={{ color: 'var(--mute)' }}>
          Nothing saved yet. Tap the heart on any post to like and save it.
        </p>
      )}
      {posts.map(p => <PostCard key={p.id} post={p} showRoom />)}
      <p className="mt-6 text-sm" style={{ color: 'var(--mute)' }}>
        <Link href="/profile" className="underline">Back to profile</Link>
      </p>
    </>
  );
}
