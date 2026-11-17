import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PostComposer from '@/components/PostComposer';
import RealtimePosts from '@/components/RealtimePosts';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';

export default async function Room({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: room } = await supabase.from('rooms').select('*').eq('id', id).single();
  if (!room) notFound();
  const { data } = await supabase.from('posts')
    .select(POST_SELECT)
    .eq('room_id', id)
    .order('created_at', { ascending: false })
    .limit(50);

  const initial: Post[] = (data ?? []).map(row => mapPost(row, user!.id));

  return (<><h1 className="text-[26px]">{room.name}</h1>
    <p style={{ color: 'var(--mute)' }}>{room.description}</p>
    <PostComposer roomId={id} />
    <div className="mt-5"><RealtimePosts initial={initial} roomIds={[id]} emptyText="No posts yet. Start the thread." /></div></>);
}
