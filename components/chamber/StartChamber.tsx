'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export default function StartChamber() {
  const supabase = createClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'now' | 'later'>('now');
  const [topic, setTopic] = useState('');
  const [type, setType] = useState('open');
  const [startsAt, setStartsAt] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();

  async function go() {
    setErr('');
    if (!topic.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (mode === 'now') {
      const { data: ch, error } = await supabase
        .from('chambers')
        .insert({ topic: topic.trim(), type, host_id: user.id })
        .select('id').single();
      if (error || !ch) { setErr(error?.message ?? 'Could not start'); return; }
      await supabase.from('chamber_participants')
        .insert({ chamber_id: ch.id, user_id: user.id, role: 'host' });
      start(() => router.push(`/chambers/${ch.id}`));
    } else {
      if (!startsAt) { setErr('Pick a start time'); return; }
      const iso = new Date(startsAt).toISOString();
      if (new Date(iso).getTime() < Date.now() - 60_000) {
        setErr('Pick a future time'); return;
      }
      const { error } = await supabase.from('scheduled_chambers').insert({
        topic: topic.trim(), type, host_id: user.id, starts_at: iso,
      });
      if (error) { setErr(error.message); return; }
      setOpen(false);
      setTopic(''); setStartsAt('');
      start(() => router.refresh());
    }
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)}
              className="w-full rounded-md px-4 py-3 font-semibold"
              style={{ background: 'var(--acc)', color: 'var(--on)' }}>
        Start a chamber
      </button>
    );
  }

  return (
    <div className="rounded-lg border p-4" style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
      <h3 className="m-0">Start a chamber</h3>

      <div className="mt-3 flex gap-2">
        {(['now', 'later'] as const).map(m => (
          <button key={m} onClick={() => setMode(m)}
                  className="rounded-full border px-3 py-1 text-sm"
                  style={{
                    borderColor: mode === m ? 'var(--acc)' : 'var(--line)',
                    background: mode === m ? 'var(--acc)' : 'transparent',
                    color: mode === m ? 'var(--on)' : 'var(--ink)',
                  }}>
            {m === 'now' ? 'Go live now' : 'Schedule for later'}
          </button>
        ))}
      </div>

      <label className="mt-3 block text-sm" style={{ color: 'var(--mute)' }}>Topic</label>
      <input value={topic} onChange={e => setTopic(e.target.value)}
             placeholder="e.g. Bail applications masterclass"
             className="mt-1 mb-3 w-full rounded-md border p-3"
             style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />

      {mode === 'later' && (
        <>
          <label className="block text-sm" style={{ color: 'var(--mute)' }}>Starts at</label>
          <input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)}
                 className="mt-1 mb-3 w-full rounded-md border p-3"
                 style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />
        </>
      )}

      <label className="block text-sm" style={{ color: 'var(--mute)' }}>Who can speak</label>
      <select value={type} onChange={e => setType(e.target.value)}
              className="mt-1 mb-3 w-full rounded-md border p-3"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}>
        <option value="open">Open — anyone can raise a hand</option>
        <option value="social">Social — people you follow</option>
        <option value="closed">Closed — invite only</option>
      </select>

      <div className="flex gap-2">
        <button onClick={go} disabled={pending}
                className="rounded-md px-4 py-2 font-semibold"
                style={{ background: 'var(--acc)', color: 'var(--on)' }}>
          {pending ? '…' : mode === 'now' ? 'Go live' : 'Schedule'}
        </button>
        <button onClick={() => setOpen(false)}
                className="rounded-md border px-4 py-2"
                style={{ borderColor: 'var(--line)' }}>Cancel</button>
      </div>
      {err && <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{err}</p>}
    </div>
  );
}
