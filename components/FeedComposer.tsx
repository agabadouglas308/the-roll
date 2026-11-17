'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { ini } from '@/lib/utils';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';

const MAX_LENGTH = 2000;

export default function FeedComposer({
  name,
  onPosted,
}: {
  name: string;
  onPosted?: (post: Post) => void;
}) {
  const supabase = createClient();
  const router = useRouter();
  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const busy = posting || pending;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || busy) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sign in to post.');
      return;
    }

    setPosting(true);
    setError('');
    const { data: inserted, error: insertError } = await supabase
      .from('posts')
      .insert({
        author_id: user.id,
        room_id: null, // Global post
        body: text,
      })
      .select(POST_SELECT)
      .single();
    setPosting(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setBody('');
    if (inserted && onPosted) {
      onPosted(mapPost(inserted, user.id));
    } else {
      start(() => router.refresh());
    }
  }

  return (
    <form onSubmit={submit} className="border-b py-3" style={{ borderColor: 'var(--line)' }}>
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-semibold"
              style={{ background: 'var(--grn)', color: '#10281c' }}>
          {ini(name)}
        </span>
        <div className="min-w-0 flex-1">
          <textarea
            rows={2}
            value={body}
            onChange={e => setBody(e.target.value.slice(0, MAX_LENGTH))}
            placeholder="What's happening in the legal world?"
            maxLength={MAX_LENGTH}
            aria-label="Write a post"
            className="w-full resize-none bg-transparent px-0 py-1 text-[17px] outline-none placeholder:text-[var(--mute)]"
            style={{ color: 'var(--ink)' }}
          />
          <div className="mt-1 flex items-center justify-between gap-3 border-t pt-2"
               style={{ borderColor: 'var(--line)' }}>
            <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--blu)' }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
              </svg>
              Everyone can reply
            </span>
            <span className="flex items-center gap-3">
              <span className="text-xs" style={{ color: 'var(--mute)' }}>
                {body.length > MAX_LENGTH - 200 ? `${body.length}/${MAX_LENGTH}` : ''}
              </span>
              <button
                type="submit"
                disabled={!body.trim() || busy}
                className="rounded-full px-5 py-1.5 text-sm font-semibold disabled:opacity-50"
                style={{ background: 'var(--acc)', color: 'var(--on)' }}
              >
                {busy ? 'Posting…' : 'Post'}
              </button>
            </span>
          </div>
        </div>
      </div>
      {error && (
        <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{error}</p>
      )}
    </form>
  );
}
