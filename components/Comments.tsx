'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { handle, ini, timeAgo } from '@/lib/utils';
import {
  mediaFileError,
  mediaKind,
  removeMedia,
  uploadMedia,
  type MediaKind,
  type UploadedMedia,
} from '@/lib/media';

type Author = { name: string; verification?: string | null };
type Row = {
  id: string;
  body: string;
  created_at: string;
  author: Author | null;
  media_url: string | null;
  media_kind: MediaKind | null;
};

type Attachment = { file: File; url: string; kind: MediaKind };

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
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'sending'>('idle');
  const [error, setError] = useState('');
  const countRef = useRef(onCountChange);
  const fileRef = useRef<HTMLInputElement>(null);
  const sending = phase !== 'idle';

  useEffect(() => {
    countRef.current = onCountChange;
  }, [onCountChange]);

  // Release the preview URL if the reply is discarded or the thread unmounts.
  useEffect(() => () => {
    if (attachment) URL.revokeObjectURL(attachment.url);
  }, [attachment]);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('post_comments')
      .select('id, body, created_at, media_url, media_kind, author:profiles!author_id(name, verification)')
      .eq('post_id', postId)
      .order('created_at');

    if (loadError) {
      setError(loadError.message);
      setLoading(false);
      return;
    }

    // Supabase may widen the joined relation to an array in its TS types.
    // Normalize it back to the runtime shape we actually want.
    const raw = (data ?? []) as unknown as Array<{
      id: string;
      body: string;
      created_at: string;
      media_url: string | null;
      media_kind: string | null;
      author: Author | Author[] | null;
    }>;
    const next: Row[] = raw.map(r => ({
      id: r.id,
      body: r.body,
      created_at: r.created_at,
      author: Array.isArray(r.author) ? (r.author[0] ?? null) : (r.author ?? null),
      media_url: r.media_url ?? null,
      media_kind: r.media_kind === 'video' ? 'video' : r.media_kind === 'image' ? 'image' : null,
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

  function pickFile(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;

    const kind = mediaKind(file);
    if (!kind) {
      setError('Only images and videos can be attached.');
      return;
    }

    const reason = mediaFileError(file, kind);
    if (reason) {
      setError(reason);
      return;
    }

    if (attachment) URL.revokeObjectURL(attachment.url);
    setAttachment({ file, url: URL.createObjectURL(file), kind });
    setError('');
  }

  function clearAttachment() {
    if (attachment) URL.revokeObjectURL(attachment.url);
    setAttachment(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if ((!text && !attachment) || sending) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sign in to comment.');
      return;
    }

    setError('');
    let uploaded: UploadedMedia | null = null;

    if (attachment) {
      setPhase('uploading');
      try {
        uploaded = await uploadMedia(attachment.file, user.id);
      } catch (uploadError) {
        setPhase('idle');
        setError(uploadError instanceof Error ? uploadError.message : 'Could not upload media.');
        return;
      }
    }

    setPhase('sending');
    const { error: insertError } = await supabase.from('post_comments').insert({
      post_id: postId,
      author_id: user.id,
      body: text,
      media_url: uploaded?.url ?? null,
      media_kind: uploaded?.kind ?? null,
    });
    setPhase('idle');

    if (insertError) {
      // Don't leave an orphaned file behind in storage.
      if (uploaded) await removeMedia([uploaded.path]);
      setError(insertError.message);
      return;
    }

    setBody('');
    clearAttachment();
    load();
  }

  const label = phase === 'uploading' ? 'Uploading…' : phase === 'sending' ? '…' : 'Reply';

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
                {c.body.trim().length > 0 && (
                  <p className="whitespace-pre-wrap text-[14px]">{c.body}</p>
                )}
                {c.media_url && c.media_kind === 'video' && (
                  <video src={c.media_url} controls playsInline preload="metadata"
                         className="mt-2 max-h-[320px] w-full rounded-xl border bg-black object-contain"
                         style={{ borderColor: 'var(--line)' }} />
                )}
                {c.media_url && c.media_kind !== 'video' && (
                  <a href={c.media_url} target="_blank" rel="noreferrer"
                     className="mt-2 block overflow-hidden rounded-xl border"
                     style={{ borderColor: 'var(--line)' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.media_url} alt="Reply attachment" loading="lazy"
                         className="max-h-[320px] w-full object-cover" />
                  </a>
                )}
              </div>
            </div>
          );
        })
      )}

      {error && (
        <p className="mt-2 text-xs" style={{ color: 'var(--acc)' }}>{error}</p>
      )}

      {attachment && (
        <div className="relative mt-2 w-40 overflow-hidden rounded-lg border"
             style={{ borderColor: 'var(--line)' }}>
          {attachment.kind === 'image' ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attachment.url} alt="Attachment preview" className="aspect-video w-full object-cover" />
          ) : (
            <video src={attachment.url} muted playsInline preload="metadata"
                   className="aspect-video w-full bg-black object-cover" />
          )}
          <button
            type="button"
            onClick={clearAttachment}
            aria-label="Remove attachment"
            className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full text-sm font-semibold"
            style={{ background: 'rgba(0,0,0,0.7)', color: '#fff' }}
          >
            ×
          </button>
        </div>
      )}

      <form onSubmit={submit} className="mt-2 flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={e => { pickFile(e.target.files); e.target.value = ''; }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach a photo or video"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition hover:bg-[var(--line)]"
          style={{ color: 'var(--blu)' }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9" r="1.5" />
            <path d="M21 15l-5-5L6 20" />
          </svg>
        </button>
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
          disabled={(!body.trim() && !attachment) || sending}
          className="rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-50"
          style={{ background: 'var(--acc)', color: 'var(--on)' }}
        >
          {label}
        </button>
      </form>
    </div>
  );
}
