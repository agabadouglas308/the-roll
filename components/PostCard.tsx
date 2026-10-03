'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ini } from '@/lib/utils';
import Comments from './Comments';
export type Post = {
  id: string; body: string; created_at: string; room_id: string;
  save_count: number; comment_count: number; saved_by_me?: boolean;
  author: { name: string } | null; rooms?: { name: string } | null;
};
export default function PostCard({ post, showRoom }: { post: Post; showRoom?: boolean }) {
  const supabase = createClient();
  const [saved, setSaved] = useState(!!post.saved_by_me);
  const [saveCount, setSaveCount] = useState(post.save_count);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [open, setOpen] = useState(false);
  async function toggleSave() {
    const { data: { user } } = await supabase.auth.getUser(); if (!user) return;
    if (saved) { await supabase.from('post_saves').delete().eq('user_id', user.id).eq('post_id', post.id);
      setSaved(false); setSaveCount(c => Math.max(0, c - 1)); }
    else { await supabase.from('post_saves').insert({ user_id: user.id, post_id: post.id });
      setSaved(true); setSaveCount(c => c + 1); }
  }
  const name = post.author?.name ?? 'Advocate';
  return (<article className="mb-3 rounded-lg border p-4" style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full font-semibold"
          style={{ background: 'var(--grn)', color: '#10281c' }}>{ini(name)}</span>
        <div><b>{name}</b><div className="text-xs" style={{ color: 'var(--mute)' }}>On the Roll</div></div>
      </div>
      {showRoom && post.rooms && (<span className="text-sm" style={{ color: 'var(--mute)' }}>{post.rooms.name}</span>)}
    </div>
    <p className="mt-3 whitespace-pre-wrap">{post.body}</p>
    <div className="mt-3 flex gap-5 text-sm">
      <button onClick={toggleSave} className="flex items-center gap-1" style={{ color: saved ? 'var(--acc)' : 'var(--mute)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
          <path d="M6 3h12v18l-6-4-6 4z" /></svg>{saveCount}
      </button>
      <button onClick={() => setOpen(o => !o)} className="flex items-center gap-1" style={{ color: 'var(--mute)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 5h16v11H9l-5 4z" /></svg>{commentCount}
      </button>
    </div>
    {open && <Comments postId={post.id} onDelta={(d) => setCommentCount(c => Math.max(0, c + d))} />}
  </article>);
}
