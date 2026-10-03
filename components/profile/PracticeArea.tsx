'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { TOP_AREAS, OTHER } from '@/lib/constants/practiceAreas';

export default function PracticeArea({ current }: { current: string | null }) {
  const supabase = createClient();
  const router = useRouter();

  const isTop = current && (TOP_AREAS as readonly string[]).includes(current);
  const initial = isTop ? current! : current ? OTHER : '';
  const initialOther = !isTop && current ? current : '';

  const [choice, setChoice] = useState<string>(initial);
  const [otherText, setOtherText] = useState(initialOther);
  const [pending, start] = useTransition();

  async function save(value: string) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('profiles').update({ practice_area: value || null }).eq('id', user.id);
    start(() => router.refresh());
  }

  function onChoice(v: string) {
    setChoice(v);
    if (v === OTHER) return;               // wait for the text input
    setOtherText('');
    save(v);
  }

  function onOtherBlur() {
    const t = otherText.trim();
    if (t) save(t);
  }

  return (
    <div>
      <label className="block text-sm" style={{ color: 'var(--mute)' }}>
        Practice area
      </label>
      <select
        value={choice}
        onChange={e => onChoice(e.target.value)}
        disabled={pending}
        className="mt-1 w-full rounded-md border p-3"
        style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        <option value="">— pick one —</option>
        {TOP_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
        <option value={OTHER}>{OTHER}…</option>
      </select>

      {choice === OTHER && (
        <input
          value={otherText}
          onChange={e => setOtherText(e.target.value)}
          onBlur={onOtherBlur}
          placeholder="Type your practice area"
          maxLength={60}
          className="mt-2 w-full rounded-md border p-3"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        />
      )}
    </div>
  );
}
