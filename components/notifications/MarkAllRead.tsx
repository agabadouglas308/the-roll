'use client';
import { useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export default function MarkAllRead() {
  const supabase = createClient();
  const router = useRouter();
  const [pending, start] = useTransition();

  async function go() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', user.id).is('read_at', null);
    start(() => router.refresh());
  }

  return (
    <button onClick={go} disabled={pending}
            className="text-sm underline" style={{ color: 'var(--mute)' }}>
      Mark all read
    </button>
  );
}
