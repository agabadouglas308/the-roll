import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PostCard from '@/components/PostCard';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';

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
    .select(POST_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (!data) notFound();

  const post: Post = mapPost(data, user!.id);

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
