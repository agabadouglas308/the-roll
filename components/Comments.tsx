'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Row = { id: string; body: string; created_at: string; author: { name: string } | null };

export default function Comments({
  postId,
  onDelta,
}: {
  postId: string;
  onDelta: (d: number) => void;
}) {
  const supabase = createClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('post_comments')
      .select('id, body, created_at, author:profiles(name)')
      .eq('post_id', postId)
      .order('created_at');

    // Supabase may widen the joined relation to an array in its TS types.
    // Normalize it back to the runtime shape we actually want.
    const next: Row[] = (data ?? []).map((r: any) => ({
      id: r.id,
      body: r.body,
      created_at: r.created_at,
      author: Array.isArray(r.author) ? (r.author[0] ?? null) : (r.author ?? null),
    }));

    onDelta(next.length - lastCount.current);
    lastCount.current = next.length;
    setRows(next);
    setLoading(false);
  }, [postId, supabase, onDelta]);

  useEffect(() => {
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
    if (!body.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const text = body.trim();
    setBody('');
    await supabase.from('post_comments').insert({
      post_id: postId, author_id: user.id, body: text,
    });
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
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="Add a comment"
          className="flex-1 rounded-md border p-2 text-sm"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />
        <button className="rounded-md px-3 text-sm font-semibold"
                style={{ background: 'var(--acc)', color: 'var(--on)' }}>
          Send
        </button>
      </form>
    </div>
  );
}
