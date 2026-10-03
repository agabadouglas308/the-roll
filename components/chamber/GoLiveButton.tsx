'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

export default function GoLiveButton({ scheduledId }: { scheduledId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  async function go() {
    const r = await fetch('/api/chambers/go-live', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ scheduledId }),
    });
    if (!r.ok) { alert(await r.text()); return; }
    const { chamberId } = await r.json();
    start(() => router.push(`/chambers/${chamberId}`));
  }

  return (
    <button onClick={go} disabled={pending}
            className="rounded-md px-4 py-2 text-sm font-semibold"
            style={{ background: 'var(--grn)', color: '#10281c' }}>
      {pending ? 'Starting…' : 'Go live now'}
    </button>
  );
}
