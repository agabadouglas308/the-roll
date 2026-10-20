'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { ini } from '@/lib/utils';

export default function FeedComposer({ name }: { name: string }) {
  const supabase = createClient();
  const router = useRouter();
  const [body, setBody] = useState('');
  const [pending, start] = useTransition();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('posts').insert({
      author_id: user.id,
      room_id: null, // Global post
      body: body.trim(),
    });

    setBody('');
    start(() => router.refresh());
  }

  return (
    <form onSubmit={submit} className="mb-6 flex gap-3 border-b pb-6"
          style={{ borderColor: 'var(--line)' }}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-semibold"
            style={{ background: 'var(--grn)', color: '#10281c' }}>
        {ini(name)}
      </span>
      <div className="flex-1">
        <textarea
          rows={2}
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="What's happening in the legal world?"
          className="w-full resize-none bg-transparent p-2 text-lg outline-none placeholder:text-[var(--mute)]"
          style={{ color: 'var(--ink)' }}
        />
        <div className="mt-2 flex items-center justify-end">
          <button
            type="submit"
            disabled={!body.trim() || pending}
            className="rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50"
            style={{ background: 'var(--acc)', color: 'var(--on)' }}
          >
            Post
          </button>
        </div>
      </div>
    </form>
  );
}
