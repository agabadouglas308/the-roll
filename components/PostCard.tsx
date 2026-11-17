'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { fmtCount, handle, ini, timeAgo } from '@/lib/utils';
import type { Post } from '@/lib/posts';
import Comments from './Comments';
import MediaGrid from './MediaGrid';

export type { Post } from '@/lib/posts';

export default function PostCard({
  post,
  showRoom,
  defaultOpen = false,
}: {
  post: Post;
  showRoom?: boolean;
  defaultOpen?: boolean;
}) {
  const supabase = createClient();
  const [liked, setLiked] = useState(!!post.saved_by_me);
  const [likeCount, setLikeCount] = useState(post.save_count);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [open, setOpen] = useState(defaultOpen);
  const [liking, setLiking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState('');

  // Keep counters in sync when the realtime feed refreshes the post.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLikeCount(post.save_count);
  }, [post.save_count]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCommentCount(post.comment_count);
  }, [post.comment_count]);

  async function toggleLike() {
    if (liking) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setLiking(true);
    setActionError('');
    const nextLiked = !liked;

    // Optimistic update so the heart reacts immediately.
    setLiked(nextLiked);
    setLikeCount(c => Math.max(0, c + (nextLiked ? 1 : -1)));

    const { error } = nextLiked
      ? await supabase.from('post_saves').insert({ user_id: user.id, post_id: post.id })
      : await supabase.from('post_saves').delete().eq('user_id', user.id).eq('post_id', post.id);

    if (error) {
      setLiked(!nextLiked);
      setLikeCount(c => Math.max(0, c + (nextLiked ? -1 : 1)));
      setActionError('Could not update like. Try again.');
    }
    setLiking(false);
  }

  async function sharePost() {
    const url = `${window.location.origin}/post/${post.id}`;
    const text = `"${post.body}" — ${post.author?.name ?? 'Advocate'} on The Roll`;
    setActionError('');

    if (navigator.share) {
      try {
        await navigator.share({ title: 'The Roll', text, url });
        return;
      } catch (e) {
        // The user dismissed the share sheet; don't fall back to copying.
        if ((e as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${text}\n\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError('Could not copy the link.');
    }
  }

  const name = post.author?.name ?? 'Advocate';
  const verified = post.author?.verification === 'verified';
  const postHref = `/post/${post.id}`;

  return (
    <article className="border-b py-3" style={{ borderColor: 'var(--line)' }}>
      <div className="flex gap-3">
        <Link href={postHref} className="shrink-0" aria-label={`Open post by ${name}`}>
          <span className="grid h-10 w-10 place-items-center rounded-full text-sm font-semibold"
                style={{ background: 'var(--grn)', color: '#10281c' }}>
            {ini(name)}
          </span>
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 text-[15px] leading-5">
            <Link href={postHref} className="truncate font-semibold hover:underline">{name}</Link>
            {verified && <VerifiedBadge />}
            <span className="truncate text-sm" style={{ color: 'var(--mute)' }}>{handle(name)}</span>
            <span aria-hidden="true" style={{ color: 'var(--mute)' }}>·</span>
            <time suppressHydrationWarning dateTime={post.created_at}
                  className="text-sm" style={{ color: 'var(--mute)' }}>
              {timeAgo(post.created_at)}
            </time>
          </div>

          {showRoom && post.room_id && post.rooms && (
            <Link href={`/rooms/${post.room_id}`}
                  className="mt-1 inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                  style={{ borderColor: 'var(--line)', color: 'var(--grn)' }}>
              in {post.rooms.name}
            </Link>
          )}

          {post.body.trim().length > 0 && (
            <Link href={postHref} className="mt-1 block">
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{post.body}</p>
            </Link>
          )}

          <MediaGrid media={post.media ?? []} />

          <div className="mt-2 flex max-w-[340px] items-center justify-between text-sm"
               style={{ color: 'var(--mute)' }}>
            {/* Comment */}
            <button
              onClick={() => setOpen(o => !o)}
              aria-expanded={open}
              aria-label={`Comments (${commentCount})`}
              className="-ml-2 flex items-center gap-1.5 rounded-full px-2 py-1.5 transition hover:text-[var(--acc)]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 5h16v11H9l-5 4z" />
              </svg>
              {commentCount > 0 && <span>{fmtCount(commentCount)}</span>}
            </button>

            {/* Like (Heart) */}
            <button
              onClick={toggleLike}
              disabled={liking}
              aria-pressed={liked}
              aria-label={`${liked ? 'Unlike' : 'Like'} (${likeCount})`}
              className="flex items-center gap-1.5 rounded-full px-2 py-1.5 transition hover:text-[var(--acc)] disabled:opacity-60"
              style={{ color: liked ? 'var(--acc)' : 'inherit' }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24"
                   fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8"
                   className="transition-transform active:scale-90">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              {likeCount > 0 && <span>{fmtCount(likeCount)}</span>}
            </button>

            {/* Share */}
            <button
              onClick={sharePost}
              aria-label="Share post"
              className="flex items-center gap-1.5 rounded-full px-2 py-1.5 transition hover:text-[var(--acc)]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" />
              </svg>
              {copied && <span className="text-xs">Copied</span>}
            </button>
          </div>

          {actionError && (
            <p className="mt-1 text-xs" style={{ color: 'var(--acc)' }}>{actionError}</p>
          )}

          {open && (
            <Comments postId={post.id} onCountChange={setCommentCount} />
          )}
        </div>
      </div>
    </article>
  );
}

function VerifiedBadge() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-label="Verified" role="img" className="shrink-0">
      <circle cx="12" cy="12" r="10" fill="var(--grn)" />
      <path d="M7.5 12.4l3 3 6-6.4" fill="none" stroke="#10281c" strokeWidth="2.4"
            strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
