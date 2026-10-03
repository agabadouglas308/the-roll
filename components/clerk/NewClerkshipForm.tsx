'use client';
import { useState, useTransition } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

const AREAS = ['Litigation', 'Land Law', 'Commercial', 'Data Protection'];

function normalizeUrl(v: string) {
  const t = v.trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  return 'https://' + t;
}

export default function NewClerkshipForm() {
  const supabase = createClient();
  const router = useRouter();
  const [org, setOrg] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [area, setArea] = useState('Litigation');
  const [applyUrl, setApplyUrl] = useState('');
  const [err, setErr] = useState('');
  const [pending, start] = useTransition();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setErr('Not signed in.'); return; }

    const url = normalizeUrl(applyUrl);
    if (url && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(url)) {
      setErr('Application link must be a valid URL.');
      return;
    }

    const { error } = await supabase.from('clerkships').insert({
      org: org.trim(),
      title: title.trim(),
      body: body.trim(),
      area,
      apply_url: url || null,
      posted_by: user.id,
    });
    if (error) { setErr(error.message); return; }
    start(() => router.push('/clerkships'));
  }

  return (
    <form onSubmit={submit}>
      <label className="block text-sm" style={{ color: 'var(--mute)' }}>Organisation</label>
      <input required value={org} onChange={e => setOrg(e.target.value)}
             className="mt-1 mb-3 w-full rounded-md border p-3"
             style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />

      <label className="block text-sm" style={{ color: 'var(--mute)' }}>Title</label>
      <input required value={title} onChange={e => setTitle(e.target.value)}
             className="mt-1 mb-3 w-full rounded-md border p-3"
             style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />

      <label className="block text-sm" style={{ color: 'var(--mute)' }}>Area</label>
      <select value={area} onChange={e => setArea(e.target.value)}
              className="mt-1 mb-3 w-full rounded-md border p-3"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}>
        {AREAS.map(a => <option key={a}>{a}</option>)}
      </select>

      <label className="block text-sm" style={{ color: 'var(--mute)' }}>
        Application link (optional — the firm&apos;s own page)
      </label>
      <input
        type="text"
        value={applyUrl}
        onChange={e => setApplyUrl(e.target.value)}
        placeholder="https://firm.example.com/careers/clerk"
        className="mt-1 mb-3 w-full rounded-md border p-3"
        style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      />

      <label className="block text-sm" style={{ color: 'var(--mute)' }}>Description</label>
      <textarea required rows={5} value={body} onChange={e => setBody(e.target.value)}
                placeholder="Role, requirements, how to apply, deadline, contact…"
                className="mt-1 mb-3 w-full rounded-md border p-3"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />

      <button disabled={pending} className="rounded-md px-4 py-2 font-semibold"
              style={{ background: 'var(--acc)', color: 'var(--on)' }}>
        {pending ? 'Posting…' : 'Post clerkship'}
      </button>
      {err && <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{err}</p>}
    </form>
  );
}
