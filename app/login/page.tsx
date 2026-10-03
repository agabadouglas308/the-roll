'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
export default function Login() {
  const supabase = createClient();
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [err, setErr] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const { error } = await supabase.auth.signInWithOtp({ email,
      options: { emailRedirectTo: `${location.origin}/feed` } });
    if (error) setErr(error.message); else setSent(true);
  }
  return (<div className="pt-10"><h1 className="text-[34px] leading-tight">The Roll</h1>
    <p style={{ color: 'var(--mute)' }} className="mt-1">Sign in with your email to join the network.</p>
    {sent ? (<div className="mt-6 rounded-lg border p-4" style={{ borderColor: 'var(--line)' }}>Check <b>{email}</b> for a sign-in link.</div>)
    : (<form onSubmit={submit} className="mt-6">
        <label className="text-sm" style={{ color: 'var(--mute)' }}>Email</label>
        <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
          className="mt-1 mb-3 w-full rounded-md border p-3"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />
        <button className="w-full rounded-md p-3 font-semibold" style={{ background: 'var(--acc)', color: 'var(--on)' }}>Send sign-in link</button>
        {err && <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{err}</p>}
      </form>)}</div>);
}
