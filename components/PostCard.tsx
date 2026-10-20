'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ini } from '@/lib/utils';
import Comments from './Comments';

export type Post = {
  id: string;
  body: string;
  created_at: string;
  room_id: string | null;
  save_count: number;
  comment_count: number;
  saved_by_me?: boolean;
  author: { name: string } | null;
  rooms?: { name: string } | null;
};

export default function PostCard({ post, showRoom }: { post: Post; showRoom?: boolean }) {
  const supabase = createClient();
  const [liked, setLiked] = useState(!!post.saved_by_me);
  const [likeCount, setLikeCount] = useState(post.save_count);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [open, setOpen] = useState(false);

  async function toggleLike() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    
    if (liked) {
      await supabase.from('post_saves').delete().eq('user_id', user.id).eq('post_id', post.id);
      setLiked(false); setLikeCount(c => Math.max(0, c - 1));
    } else {
      await supabase.from('post_saves').insert({ user_id: user.id, post_id: post.id });
      setLiked(true); setLikeCount(c => c + 1);
    }
  }

  async function sharePost() {
    const url = `${window.location.origin}/post/${post.id}`;
    const text = `"${post.body}" — ${post.author?.name ?? 'Advocate'} on The Roll`;
    
    if (navigator.share) {
      try {
        await navigator.share({ title: 'The Roll', text, url });
      } catch {}
    } else {
      navigator.clipboard.writeText(`${text}\n\n${url}`);
      alert('Link copied to clipboard');
    }
  }

  const name = post.author?.name ?? 'Advocate';

  return (
    <article className="mb-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full font-semibold"
                style={{ background: 'var(--grn)', color: '#10281c' }}>
            {ini(name)}
          </span>
          <div>
            <b>{name}</b>
            <div className="text-xs" style={{ color: 'var(--mute)' }}>
              {post.room_id && post.rooms ? `in ${post.rooms.name}` : 'Global Feed'}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-3 whitespace-pre-wrap text-[15px]">{post.body}</p>

      <div className="mt-4 flex gap-8 text-sm" style={{ color: 'var(--mute)' }}>
        {/* Comment */}
        <button onClick={() => setOpen(o => !o)} className="flex items-center gap-1.5 hover:text-[var(--acc)] transition">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 5h16v11H9l-5 4z" />
          </svg>
          {commentCount}
        </button>

        {/* Like (Heart) */}
        <button onClick={toggleLike} className="flex items-center gap-1.5 hover:text-[var(--acc)] transition"
                style={{ color: liked ? 'var(--acc)' : 'inherit' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
          {likeCount}
        </button>

        {/* Share */}
        <button onClick={sharePost} className="flex items-center gap-1.5 hover:text-[var(--acc)] transition">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" />
          </svg>
        </button>
      </div>

      {open && (
        <Comments postId={post.id} onDelta={(d) => setCommentCount(c => Math.max(0, c + d))} />
      )}
    </article>
  );
}
