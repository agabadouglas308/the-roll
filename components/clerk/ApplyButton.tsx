'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export default function ApplyButton({ clerkshipId, applied }: { clerkshipId: string; applied: boolean }) {
  const supabase = createClient();
  const router = useRouter();
  const [on, setOn] = useState(applied);
  const [pending, start] = useTransition();

  async function toggle() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (on) {
      await supabase.from('clerkship_applications').delete()
        .eq('clerkship_id', clerkshipId).eq('user_id', user.id);
    } else {
      await supabase.from('clerkship_applications').insert({
        clerkship_id: clerkshipId, user_id: user.id,
      });
    }
    setOn(!on);
    start(() => router.refresh());
  }

  return (
    <button onClick={toggle} disabled={pending}
            className="rounded-md px-4 py-2 text-sm font-semibold"
            style={{
              background: on ? 'transparent' : 'var(--acc)',
              color: on ? 'var(--ink)' : 'var(--on)',
              border: on ? '1px solid var(--line)' : 'none',
            }}>
      {on ? 'Applied' : 'Apply'}
    </button>
  );
}
