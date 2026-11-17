'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { handle, ini, timeAgo } from '@/lib/utils';

type Author = { name: string; verification?: string | null };
type Row = { id: string; body: string; created_at: string; author: Author | null };

export default function Comments({
  postId,
  onCountChange,
}: {
  postId: string;
  onCountChange: (count: number) => void;
}) {
  const supabase = createClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const countRef = useRef(onCountChange);

  useEffect(() => {
    countRef.current = onCountChange;
  }, [onCountChange]);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('post_comments')
      .select('id, body, created_at, author:profiles!author_id(name, verification)')
      .eq('post_id', postId)
      .order('created_at');

    if (loadError) {
      setError(loadError.message);
      setLoading(false);
      return;
    }

    // Supabase may widen the joined relation to an array in its TS types.
    // Normalize it back to the runtime shape we actually want.
    const raw = (data ?? []) as Array<{
      id: string;
      body: string;
      created_at: string;
      author: Author | Author[] | null;
    }>;
    const next: Row[] = raw.map(r => ({
      id: r.id,
      body: r.body,
      created_at: r.created_at,
      author: Array.isArray(r.author) ? (r.author[0] ?? null) : (r.author ?? null),
    }));

    setRows(next);
    countRef.current(next.length);
    setLoading(false);
  }, [postId, supabase]);

  useEffect(() => {
    // Loading comments is a data fetch; its setState calls are async.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const ch = supabase
      .channel(`comments:${postId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'post_comments', filter: `post_id=eq.${postId}` },
        () => load()
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [postId, load, supabase]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sign in to comment.');
      return;
    }

    setSending(true);
    setError('');
    const { error: insertError } = await supabase.from('post_comments').insert({
      post_id: postId,
      author_id: user.id,
      body: text,
    });
    setSending(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setBody('');
    load();
  }

  return (
    <div className="mt-3 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
      {loading ? (
        <p className="text-sm" style={{ color: 'var(--mute)' }}>Loading replies…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--mute)' }}>No replies yet. Start the conversation.</p>
      ) : (
        rows.map(c => {
          const name = c.author?.name ?? 'Advocate';
          const verified = c.author?.verification === 'verified';
          return (
            <div key={c.id} className="flex gap-2.5 py-2">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold"
                    style={{ background: 'var(--grn)', color: '#10281c' }}>
                {ini(name)}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-x-1.5 leading-5">
                  <b className="truncate">{name}</b>
                  {verified && (
                    <svg width="13" height="13" viewBox="0 0 24 24" aria-label="Verified" role="img" className="shrink-0">
                      <circle cx="12" cy="12" r="10" fill="var(--grn)" />
                      <path d="M7.5 12.4l3 3 6-6.4" fill="none" stroke="#10281c" strokeWidth="2.4"
                            strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  <span className="truncate text-xs" style={{ color: 'var(--mute)' }}>{handle(name)}</span>
                  <span aria-hidden="true" style={{ color: 'var(--mute)' }}>·</span>
                  <time suppressHydrationWarning dateTime={c.created_at}
                        className="text-xs" style={{ color: 'var(--mute)' }}>
                    {timeAgo(c.created_at)}
                  </time>
                </div>
                <p className="whitespace-pre-wrap text-[14px]">{c.body}</p>
              </div>
            </div>
          );
        })
      )}

      {error && (
        <p className="mt-2 text-xs" style={{ color: 'var(--acc)' }}>{error}</p>
      )}

      <form onSubmit={submit} className="mt-2 flex items-center gap-2">
        <input
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="Post your reply"
          maxLength={2000}
          aria-label="Post your reply"
          className="flex-1 rounded-full border px-3 py-2 text-sm outline-none"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />
        <button
          disabled={!body.trim() || sending}
          className="rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-50"
          style={{ background: 'var(--acc)', color: 'var(--on)' }}
        >
          {sending ? '…' : 'Reply'}
        </button>
      </form>
    </div>
  );
}
