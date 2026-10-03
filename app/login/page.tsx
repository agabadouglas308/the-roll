'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export const dynamic = 'force-dynamic';

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const supabase = createClient();
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      router.push('/feed');
      router.refresh();
    } catch (e: any) {
      setErr(e.message ?? 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[80vh] flex-col justify-center pt-10">
      <h1 className="text-[34px] leading-tight">The Roll</h1>
      <p className="mt-2 text-[15px]" style={{ color: 'var(--mute)' }}>
        For everyone on the Roll of Advocates, and everyone about to be.
      </p>

      <p className="mt-6 text-sm" style={{ color: 'var(--mute)' }}>
        {mode === 'signin' ? 'Sign in to the network.' : 'Create your account.'}
      </p>

      <form onSubmit={submit} className="mt-3">
        <label className="text-sm" style={{ color: 'var(--mute)' }}>Email</label>
        <input type="email" required value={email}
          onChange={e => setEmail(e.target.value)}
          className="mt-1 mb-3 w-full rounded-md border p-3"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />

        <label className="text-sm" style={{ color: 'var(--mute)' }}>Password</label>
        <input type="password" required minLength={6} value={password}
          onChange={e => setPassword(e.target.value)}
          className="mt-1 mb-3 w-full rounded-md border p-3"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }} />

        <button disabled={busy} className="w-full rounded-md p-3 font-semibold"
          style={{ background: 'var(--acc)', color: 'var(--on)' }}>
          {busy ? '…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>

        {err && <p className="mt-2 text-sm" style={{ color: 'var(--acc)' }}>{err}</p>}
      </form>

      <button
        onClick={() => { setMode(m => m === 'signin' ? 'signup' : 'signin'); setErr(''); }}
        className="mt-4 self-start text-sm underline"
        style={{ color: 'var(--mute)' }}>
        {mode === 'signin' ? 'Need an account? Sign up' : 'Already have one? Sign in'}
      </button>
    </div>
  );
}
