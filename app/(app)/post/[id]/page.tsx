import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PostCard, { type Post } from '@/components/PostCard';

type PostRow = {
  id: string;
  body: string;
  created_at: string;
  room_id: string | null;
  save_count: number;
  comment_count: number;
  author: { name: string } | null;
  rooms: { name: string } | null;
  post_saves: { user_id: string }[] | null;
};

export default async function PostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data } = await supabase
    .from('posts')
    .select(`
      id, body, created_at, room_id, save_count, comment_count,
      author:profiles(name), rooms(name), post_saves(user_id)
    `)
    .eq('id', id)
    .maybeSingle();

  if (!data) notFound();

  const row = data as unknown as PostRow;
  const post: Post = {
    id: row.id,
    body: row.body,
    created_at: row.created_at,
    room_id: row.room_id,
    save_count: row.save_count,
    comment_count: row.comment_count,
    author: row.author,
    rooms: row.rooms,
    saved_by_me: (row.post_saves ?? []).some(s => s.user_id === user!.id),
  };

  return (
    <>
      <div className="mb-4">
        <Link href="/feed" className="text-sm underline" style={{ color: 'var(--mute)' }}>
          ← Back to feed
        </Link>
      </div>
      <PostCard post={post} showRoom defaultOpen />
    </>
  );
}
