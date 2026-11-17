import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PostCard from '@/components/PostCard';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';

export default async function Search({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: memberships } = await supabase
    .from('room_members').select('room_id').eq('user_id', user!.id);
  const roomIds = (memberships ?? []).map(m => m.room_id);

  let results: Post[] = [];
  if (q && q.trim()) {
    const { data } = await supabase
      .from('posts')
      .select(POST_SELECT)
      .in('room_id', roomIds.length ? roomIds : ['__none__'])
      .ilike('body', `%${q.trim()}%`)
      .order('created_at', { ascending: false })
      .limit(50);

    results = (data ?? []).map(row => mapPost(row, user!.id));
  }

  return (
    <>
      <h1 className="mb-4 text-[28px]">Search</h1>

      <form action="/search" method="get">
        <input
          type="search"
          name="q"
          defaultValue={q ?? ''}
          placeholder="Search posts in your rooms"
          autoFocus
          className="w-full rounded-md border p-3"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />
      </form>

      <div className="mt-5">
        {!q ? (
          <p style={{ color: 'var(--mute)' }}>
            Only searches posts in rooms you&apos;ve joined.
          </p>
        ) : results.length === 0 ? (
          <p style={{ color: 'var(--mute)' }}>No matches for &ldquo;{q}&rdquo;.</p>
        ) : (
          results.map(p => <PostCard key={p.id} post={p} showRoom />)
        )}
      </div>

      <p className="mt-6 text-sm" style={{ color: 'var(--mute)' }}>
        <Link href="/feed" className="underline">Back to feed</Link>
      </p>
    </>
  );
}
