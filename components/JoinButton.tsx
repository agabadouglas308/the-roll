'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
export default function JoinButton({ roomId, joined }: { roomId: string; joined: boolean }) {
  const supabase = createClient(); const router = useRouter();
  const [on, setOn] = useState(joined); const [pending, start] = useTransition();
  async function toggle() {
    const { data: { user } } = await supabase.auth.getUser(); if (!user) return;
    if (on) await supabase.from('room_members').delete().eq('user_id', user.id).eq('room_id', roomId);
    else await supabase.from('room_members').insert({ user_id: user.id, room_id: roomId });
    setOn(!on); start(() => router.refresh());
  }
  return (<button onClick={toggle} disabled={pending} className="rounded-md px-4 py-2 text-sm font-semibold"
    style={{ background: on ? 'transparent' : 'var(--acc)', color: on ? 'var(--ink)' : 'var(--on)',
             border: on ? '1px solid var(--line)' : 'none' }}>{on ? 'Joined' : 'Join'}</button>);
}
