import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function ClerkshipDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: c } = await supabase
    .from('clerkships')
    .select('id, org, title, body, area, apply_url, created_at, posted_by, status, poster:profiles!clerkships_posted_by_fkey(name)')
    .eq('id', id).single();
  if (!c) notFound();

  const posterName = (c.poster as any)?.name ?? null;
  const posted = new Date(c.created_at).toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <>
      <Link href="/clerkships" className="mb-3 inline-block text-sm underline"
            style={{ color: 'var(--mute)' }}>
        ← All clerkships
      </Link>

      <div className="flex items-center justify-between">
        <span className="rounded px-2 py-1 text-xs font-semibold"
              style={{ background: c.status === 'open' ? 'var(--acc)' : 'var(--line)',
                       color: c.status === 'open' ? 'var(--on)' : 'var(--mute)' }}>
          {c.status === 'open' ? 'Clerkship' : 'Closed'}
        </span>
        <span className="rounded border px-2 py-1 text-xs"
              style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}>{c.area}</span>
      </div>

      <h1 className="mt-3 text-[26px] leading-tight">{c.title}</h1>
      <p className="mt-1" style={{ color: 'var(--mute)' }}>{c.org}</p>

      <div className="mt-4 whitespace-pre-wrap leading-relaxed">{c.body}</div>

      {c.status === 'open' && c.apply_url && (
        <div className="mt-6">
          <a
            href={c.apply_url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-block w-full rounded-md px-4 py-3 text-center font-semibold"
            style={{ background: 'var(--acc)', color: 'var(--on)' }}
          >
            Apply on {c.org}&apos;s site ↗
          </a>
          <p className="mt-2 text-xs" style={{ color: 'var(--mute)' }}>
            Opens in a new tab. Applications are handled by the organisation, not by The Roll.
          </p>
        </div>
      )}

      {c.status === 'open' && !c.apply_url && (
        <div className="mt-6 rounded-md border p-3 text-sm"
             style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
          No external application link was provided. Follow the instructions in the description above.
        </div>
      )}

      {c.status !== 'open' && (
        <div className="mt-6 rounded-md border p-3 text-sm"
             style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
          This clerkship is closed.
        </div>
      )}

      <p className="mt-6 text-xs" style={{ color: 'var(--mute)' }}>
        Posted {posted}{posterName ? ` · by ${posterName}` : ''}
      </p>
    </>
  );
}
