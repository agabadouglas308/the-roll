import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import AreaChips from '@/components/clerk/AreaChips';
import ApplyButton from '@/components/clerk/ApplyButton';

export default async function Clerkships({
  searchParams,
}: {
  searchParams: Promise<{ area?: string }>;
}) {
  const { area } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles').select('verification').eq('id', user!.id).single();

  let q = supabase.from('clerkships')
    .select('id, org, title, body, area, created_at, posted_by')
    .eq('status', 'open')
    .order('created_at', { ascending: false });
  if (area && area !== 'All') q = q.eq('area', area);

  const { data: rows } = await q;

  const { data: mine } = await supabase
    .from('clerkship_applications').select('clerkship_id').eq('user_id', user!.id);
  const applied = new Set((mine ?? []).map(m => m.clerkship_id));

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-[28px]">Clerkships</h1>
        {profile?.verification === 'verified' && (
          <Link href="/clerkships/new"
                className="rounded-md px-3 py-1 text-sm font-semibold"
                style={{ background: 'var(--acc)', color: 'var(--on)' }}>
            + Post
          </Link>
        )}
      </div>

      <AreaChips current={area ?? 'All'} />

      {(!rows || rows.length === 0) && (
        <p style={{ color: 'var(--mute)' }}>No clerkships in this area yet.</p>
      )}

      {rows?.map(c => (
        <div key={c.id} className="mb-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <div className="flex items-center justify-between">
            <span className="rounded px-2 py-1 text-xs font-semibold"
                  style={{ background: 'var(--acc)', color: 'var(--on)' }}>Clerkship</span>
            <span className="rounded border px-2 py-1 text-xs"
                  style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}>{c.area}</span>
          </div>
          <h3 className="mt-2">{c.title}</h3>
          <p className="text-sm" style={{ color: 'var(--mute)' }}>{c.org}</p>
          <p className="mt-2 text-sm whitespace-pre-wrap">{c.body}</p>
          <div className="mt-3 flex items-center gap-3">
            <ApplyButton clerkshipId={c.id} applied={applied.has(c.id)} />
            <Link href={`/clerkships/${c.id}`} className="text-sm underline"
                  style={{ color: 'var(--mute)' }}>Details</Link>
          </div>
        </div>
      ))}
    </>
  );
}
