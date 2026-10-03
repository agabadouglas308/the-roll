import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PostComposer from '@/components/PostComposer';
import RealtimePosts from '@/components/RealtimePosts';
import type { Post } from '@/components/PostCard';
export default async function Room({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: room } = await supabase.from('rooms').select('*').eq('id', id).single();
  if (!room) notFound();
  const { data } = await supabase.from('posts')
    .select(`id, body, created_at, room_id, save_count, comment_count, author:profiles(name), post_saves(user_id)`)
    .eq('room_id', id).order('created_at', { ascending: false }).limit(50);
  const initial: Post[] = (data ?? []).map((p: any) => ({ ...p, saved_by_me: (p.post_saves ?? []).some((s: any) => s.user_id === user!.id) }));
  return (<><h1 className="text-[26px]">{room.name}</h1>
    <p style={{ color: 'var(--mute)' }}>{room.description}</p>
    <PostComposer roomId={id} />
    <div className="mt-5"><RealtimePosts initial={initial} roomIds={[id]} emptyText="No posts yet. Start the thread." /></div></>);
}
