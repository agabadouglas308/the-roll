'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
export default function PostComposer({ roomId }: { roomId: string }) {
  const supabase = createClient(); const router = useRouter();
  const [body, setBody] = useState(''); const [pending, start] = useTransition();
  async function post() {
    if (!body.trim()) return;
    const { data: { user } } = await supabase.auth.getUser(); if (!user) return;
    await supabase.from('posts').insert({ room_id: roomId, author_id: user.id, body: body.trim() });
    setBody(''); start(() => router.refresh());
  }
  return (<><label className="mt-4 block text-sm" style={{ color: 'var(--mute)' }}>Post to this room</label>
    <textarea rows={3} value={body} onChange={e => setBody(e.target.value)} placeholder="Share an update or ask a question"
      className="mt-1 w-full rounded-md border p-3"
      style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />
    <button onClick={post} disabled={pending} className="mt-2 rounded-md px-4 py-2 font-semibold"
      style={{ background: 'var(--acc)', color: 'var(--on)' }}>Post</button></>);
}
