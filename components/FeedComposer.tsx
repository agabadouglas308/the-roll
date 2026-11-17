'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { ini } from '@/lib/utils';
import { POST_SELECT, mapPost, type Post } from '@/lib/posts';
import {
  MAX_MEDIA,
  mediaFileError,
  mediaKind,
  removeMedia,
  uploadMedia,
  type MediaKind,
  type UploadedMedia,
} from '@/lib/media';

const MAX_LENGTH = 2000;

type Attachment = { file: File; url: string; kind: MediaKind };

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
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'posting'>('idle');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const urlsRef = useRef<string[]>([]);
  const busy = phase !== 'idle' || pending;

  useEffect(() => () => {
    urlsRef.current.forEach(url => URL.revokeObjectURL(url));
  }, []);

  function addFiles(list: FileList | null) {
    if (!list?.length) return;

    const current = attachments;
    const hasVideo = current.some(a => a.kind === 'video');
    const next: Attachment[] = [];
    let warning = '';

    for (const file of Array.from(list)) {
      const kind = mediaKind(file);
      if (!kind) {
        warning = 'Only images and videos can be attached.';
        continue;
      }

      if (current.length + next.length >= MAX_MEDIA) {
        warning = `You can attach up to ${MAX_MEDIA} files.`;
        break;
      }

      if (kind === 'video') {
        if (current.length + next.length > 0) {
          warning = 'Post one video on its own, or up to four images.';
          break;
        }
      } else if (hasVideo || next.some(a => a.kind === 'video')) {
        warning = 'Post one video on its own, or up to four images.';
        break;
      }

      const reason = mediaFileError(file, kind);
      if (reason) {
        warning = reason;
        continue;
      }

      next.push({ file, url: URL.createObjectURL(file), kind });
    }

    if (next.length > 0) {
      urlsRef.current.push(...next.map(a => a.url));
      setAttachments(prev => [...prev, ...next]);
    }
    setError(warning);
  }

  function removeAttachment(url: string) {
    setAttachments(prev => prev.filter(a => a.url !== url));
    URL.revokeObjectURL(url);
    urlsRef.current = urlsRef.current.filter(u => u !== url);
  }

  function clearAttachments() {
    urlsRef.current.forEach(url => URL.revokeObjectURL(url));
    urlsRef.current = [];
    setAttachments([]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if ((!text && attachments.length === 0) || busy) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Sign in to post.');
      return;
    }

    setError('');
    let uploaded: UploadedMedia[] = [];

    if (attachments.length > 0) {
      setPhase('uploading');
      const results = await Promise.allSettled(
        attachments.map(a => uploadMedia(a.file, user.id))
      );
      uploaded = results
        .filter((r): r is PromiseFulfilledResult<UploadedMedia> => r.status === 'fulfilled')
        .map(r => r.value);

      const failed = results.find(r => r.status === 'rejected');
      if (failed && failed.status === 'rejected') {
        await removeMedia(uploaded.map(u => u.path));
        setPhase('idle');
        const reason = failed.reason instanceof Error ? failed.reason.message : 'Could not upload media.';
        setError(reason);
        return;
      }
    }

    setPhase('posting');

    // PostgREST does not accept nested inserts, so the post and its media are
    // written in two steps.
    const { data: created, error: insertError } = await supabase
      .from('posts')
      .insert({
        author_id: user.id,
        room_id: null, // Global post
        body: text,
      })
      .select('id')
      .single();

    if (insertError || !created) {
      setPhase('idle');
      await removeMedia(uploaded.map(u => u.path));
      setError(insertError?.message ?? 'Could not publish the post.');
      return;
    }

    if (uploaded.length > 0) {
      const { error: mediaError } = await supabase.from('post_media').insert(
        uploaded.map((m, i) => ({
          post_id: created.id,
          url: m.url,
          kind: m.kind,
          sort: i,
        }))
      );

      if (mediaError) {
        // Don't leave a post behind with missing attachments.
        setPhase('idle');
        await removeMedia(uploaded.map(u => u.path));
        await supabase.from('posts').delete().eq('id', created.id);
        setError(mediaError.message);
        return;
      }
    }

    // Re-read through the shared select so the new card has its author and media.
    const { data: inserted } = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('id', created.id)
      .single();
    setPhase('idle');

    setBody('');
    clearAttachments();
    if (inserted && onPosted) {
      onPosted(mapPost(inserted, user.id));
    } else {
      start(() => router.refresh());
    }
  }

  const label = phase === 'uploading' ? 'Uploading…' : phase === 'posting' ? 'Posting…' : 'Post';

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

          {attachments.length > 0 && (
            <div className={`mt-2 gap-2 ${attachments.length === 1 ? '' : 'grid grid-cols-2'}`}>
              {attachments.map(a => (
                <div key={a.url} className="relative overflow-hidden rounded-lg border"
                     style={{ borderColor: 'var(--line)' }}>
                  {a.kind === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.url} alt="Attachment preview" className="aspect-video w-full object-cover" />
                  ) : (
                    <video src={a.url} muted playsInline preload="metadata"
                           className="aspect-video w-full bg-black object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttachment(a.url)}
                    aria-label="Remove attachment"
                    className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-sm font-semibold"
                    style={{ background: 'rgba(0,0,0,0.7)', color: '#fff' }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-1 flex items-center justify-between gap-3 border-t pt-2"
               style={{ borderColor: 'var(--line)' }}>
            <span className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Add photos or video"
                className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-[var(--line)]"
                style={{ color: 'var(--blu)' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <circle cx="8.5" cy="9" r="1.5" />
                  <path d="M21 15l-5-5L6 20" />
                </svg>
              </button>
              <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--blu)' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" />
                </svg>
                Everyone can reply
              </span>
            </span>

            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={e => { addFiles(e.target.files); e.target.value = ''; }}
            />

            <span className="flex items-center gap-3">
              <span className="text-xs" style={{ color: 'var(--mute)' }}>
                {body.length > MAX_LENGTH - 200 ? `${body.length}/${MAX_LENGTH}` : ''}
              </span>
              <button
                type="submit"
                disabled={(!body.trim() && attachments.length === 0) || busy}
                className="rounded-full px-5 py-1.5 text-sm font-semibold disabled:opacity-50"
                style={{ background: 'var(--acc)', color: 'var(--on)' }}
              >
                {label}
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
