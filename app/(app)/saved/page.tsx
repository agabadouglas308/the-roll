import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PostCard from '@/components/PostCard';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';

export default async function Saved() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data } = await supabase
    .from('post_saves')
    .select(`
      created_at,
      post:posts (${POST_SELECT})
    `)
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false });

  const posts: Post[] = ((data ?? []) as unknown as Array<{ post: unknown | null }>)
    .map(r => (r.post ? mapPost(r.post, user!.id) : null))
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
