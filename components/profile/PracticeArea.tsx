'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

const AREAS = ['Litigation', 'Land Law', 'Commercial', 'Data Protection'];

export default function PracticeArea({ current }: { current: string | null }) {
  const supabase = createClient();
  const router = useRouter();
  const [value, setValue] = useState(current ?? '');
  const [pending, start] = useTransition();

  async function change(v: string) {
    setValue(v);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('profiles').update({ practice_area: v }).eq('id', user.id);
    start(() => router.refresh());
  }

  return (
    <div>
      <label className="block text-sm" style={{ color: 'var(--mute)' }}>
        Practice area (clerkships in this area show first)
      </label>
      <select
        value={value}
        onChange={e => change(e.target.value)}
        disabled={pending}
        className="mt-1 w-full rounded-md border p-3"
        style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        <option value="">— pick one —</option>
        {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
      </select>
    </div>
  );
}
