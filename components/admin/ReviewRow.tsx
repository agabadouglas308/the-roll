'use client';
import { useEffect, useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
export default function ReviewRow(props: { id: string; userId: string; name: string;
  rollNumber: string; yearAdmitted: number; documentPath: string; submittedAt: string }) {
  const supabase = createClient(); const router = useRouter();
  const [url, setUrl] = useState<string | null>(null); const [notes, setNotes] = useState('');
  const [pending, start] = useTransition();
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.storage.from('verification-docs').createSignedUrl(props.documentPath, 600);
      if (alive) setUrl(data?.signedUrl ?? null);
    })();
    return () => { alive = false; };
  }, [props.documentPath, supabase]);
  async function decide(approve: boolean) {
    const { data: { user } } = await supabase.auth.getUser(); if (!user) return;
    await supabase.from('verification_requests').update({
      status: approve ? 'approved' : 'rejected', notes: notes.trim() || null,
      reviewer_id: user.id, reviewed_at: new Date().toISOString() }).eq('id', props.id);
    await supabase.from('profiles').update({ verification: approve ? 'verified' : 'none' }).eq('id', props.userId);
    start(() => router.refresh());
  }
  return (<div className="mb-3 rounded-lg border p-4" style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
    <div className="flex items-center justify-between"><b>{props.name}</b>
      <span className="text-xs" style={{ color: 'var(--mute)' }}>{new Date(props.submittedAt).toLocaleString()}</span></div>
    <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>Roll {props.rollNumber} · admitted {props.yearAdmitted}</p>
    <div className="mt-2 text-sm">{url
      ? (<a href={url} target="_blank" rel="noreferrer" className="underline">Open certificate ↗</a>)
      : (<span style={{ color: 'var(--mute)' }}>Generating preview…</span>)}</div>
    <textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Notes (shown to the applicant if rejected)"
      className="mt-3 w-full rounded-md border p-2 text-sm"
      style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />
    <div className="mt-3 flex gap-2">
      <button onClick={() => decide(true)} disabled={pending} className="rounded-md px-4 py-2 text-sm font-semibold"
        style={{ background: 'var(--grn)', color: '#10281c' }}>Approve</button>
      <button onClick={() => decide(false)} disabled={pending} className="rounded-md px-4 py-2 text-sm font-semibold"
        style={{ background: 'transparent', color: 'var(--ink)', border: '1px solid var(--line)' }}>Reject</button>
    </div></div>);
}
