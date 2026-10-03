'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function Bell() {
  const supabase = createClient();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let alive = true;

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .is('read_at', null);
      if (alive) setCount(count ?? 0);
    }

    load();

    const ch = supabase
      .channel('notif-bell')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => load()
      )
      .subscribe();

    return () => { alive = false; supabase.removeChannel(ch); };
  }, [supabase]);

  return (
    <Link href="/notifications" aria-label="Notifications"
          className="relative inline-flex rounded-full p-2"
          style={{ color: 'var(--mute)' }}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
           stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
           strokeLinejoin="round">
        <path d="M6 8a6 6 0 1112 0c0 5 2 6 2 6H4s2-1 2-6" />
        <path d="M10 20a2 2 0 004 0" />
      </svg>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold"
              style={{ background: 'var(--acc)', color: 'var(--on)' }}>
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}
