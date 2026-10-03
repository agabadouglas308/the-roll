'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function RemindButton({ scheduledId, active }: { scheduledId: string; active: boolean }) {
  const supabase = createClient();
  const [on, setOn] = useState(active);
  const [pending, start] = useTransition();

  async function toggle() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (on) {
      await supabase.from('reminders').delete()
        .eq('user_id', user.id).eq('scheduled_id', scheduledId);
    } else {
      await supabase.from('reminders').insert({ user_id: user.id, scheduled_id: scheduledId });
    }
    setOn(!on);
    start(() => {});
  }

  return (
    <button onClick={toggle} disabled={pending}
            className="rounded-md px-4 py-2 text-sm font-semibold"
            style={{
              background: on ? 'transparent' : 'var(--acc)',
              color: on ? 'var(--ink)' : 'var(--on)',
              border: on ? '1px solid var(--line)' : 'none',
            }}>
      {on ? 'Reminder set' : 'Remind me'}
    </button>
  );
}
