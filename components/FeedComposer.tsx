'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { ini } from '@/lib/utils';

const MAX_LENGTH = 2000;

export default function FeedComposer({ name }: { name: string }) {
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
    const { error: insertError } = await supabase.from('posts').insert({
      author_id: user.id,
      room_id: null, // Global post
      body: text,
    });
    setPosting(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setBody('');
    start(() => router.refresh());
  }

  return (
    <form onSubmit={submit} className="mb-6 border-b pb-6"
          style={{ borderColor: 'var(--line)' }}>
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-semibold"
              style={{ background: 'var(--grn)', color: '#10281c' }}>
          {ini(name)}
        </span>
        <div className="flex-1">
          <textarea
            rows={2}
            value={body}
            onChange={e => setBody(e.target.value.slice(0, MAX_LENGTH))}
            placeholder="What's happening in the legal world?"
            maxLength={MAX_LENGTH}
            className="w-full resize-none bg-transparent p-2 text-lg outline-none placeholder:text-[var(--mute)]"
            style={{ color: 'var(--ink)' }}
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-xs" style={{ color: 'var(--mute)' }}>
              {body.length > MAX_LENGTH - 200 ? `${body.length}/${MAX_LENGTH}` : ''}
            </span>
            <button
              type="submit"
              disabled={!body.trim() || busy}
              className="rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50"
              style={{ background: 'var(--acc)', color: 'var(--on)' }}
            >
              {busy ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>
      </div>
      {error && (
        <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{error}</p>
      )}
    </form>
  );
}
