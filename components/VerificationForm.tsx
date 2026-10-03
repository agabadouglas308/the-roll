'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
export default function VerificationForm() {
  const supabase = createClient(); const router = useRouter();
  const [roll, setRoll] = useState(''); const [year, setYear] = useState('');
  const [file, setFile] = useState<File | null>(null); const [err, setErr] = useState('');
  const [pending, start] = useTransition();
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    if (!file) { setErr('Attach a scan or photo of your Roll certificate.'); return; }
    if (file.size > 8 * 1024 * 1024) { setErr('File must be under 8 MB.'); return; }
    const { data: { user } } = await supabase.auth.getUser(); if (!user) { setErr('Not signed in.'); return; }
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const path = `${user.id}/${Date.now()}-${roll.replace(/\W+/g, '')}.${ext}`;
    const up = await supabase.storage.from('verification-docs').upload(path, file, { upsert: false, contentType: file.type });
    if (up.error) { setErr(up.error.message); return; }
    const ins = await supabase.from('verification_requests').insert({
      user_id: user.id, roll_number: roll.trim(), year_admitted: Number(year), document_path: path });
    if (ins.error) { setErr(ins.error.message); return; }
    await supabase.from('profiles').update({ verification: 'review' }).eq('id', user.id);
    start(() => router.refresh());
  }
  return (<form onSubmit={submit}>
    <label className="block text-sm" style={{ color: 'var(--mute)' }}>Roll number</label>
    <input required value={roll} onChange={e => setRoll(e.target.value)} className="mt-1 mb-3 w-full rounded-md border p-3"
      style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />
    <label className="block text-sm" style={{ color: 'var(--mute)' }}>Year of admission</label>
    <input required inputMode="numeric" value={year} onChange={e => setYear(e.target.value)} className="mt-1 mb-3 w-full rounded-md border p-3"
      style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />
    <label className="block text-sm" style={{ color: 'var(--mute)' }}>Roll certificate (PDF or image, ≤8 MB)</label>
    <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="mt-1 mb-3 w-full text-sm" />
    <button disabled={pending} className="rounded-md px-4 py-2 font-semibold"
      style={{ background: 'var(--acc)', color: 'var(--on)' }}>{pending ? 'Submitting…' : 'Submit for review'}</button>
    {err && <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{err}</p>}
    <p className="mt-3 text-xs" style={{ color: 'var(--mute)' }}>Documents are stored privately. Only you and network admins can open them.</p>
  </form>);
}
