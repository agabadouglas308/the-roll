'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Row = { id: string; body: string; created_at: string; author: { name: string } | null };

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
      .select('id, body, created_at, author:profiles(name)')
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
      author: { name: string } | { name: string }[] | null;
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
        <p className="text-sm" style={{ color: 'var(--mute)' }}>Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--mute)' }}>No comments yet.</p>
      ) : (
        rows.map(c => (
          <div key={c.id} className="mb-2 text-sm">
            <b>{c.author?.name ?? 'Advocate'}</b>{' '}
            <span className="whitespace-pre-wrap">{c.body}</span>
          </div>
        ))
      )}

      {error && (
        <p className="mt-2 text-xs" style={{ color: 'var(--acc)' }}>{error}</p>
      )}

      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="Add a comment"
          maxLength={2000}
          className="flex-1 rounded-md border p-2 text-sm"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />
        <button
          disabled={!body.trim() || sending}
          className="rounded-md px-3 text-sm font-semibold disabled:opacity-50"
          style={{ background: 'var(--acc)', color: 'var(--on)' }}
        >
          {sending ? '…' : 'Send'}
        </button>
      </form>
    </div>
  );
}
