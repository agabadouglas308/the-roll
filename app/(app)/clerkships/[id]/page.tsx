import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ApplyButton from '@/components/clerk/ApplyButton';

export default async function ClerkshipDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: c } = await supabase
    .from('clerkships')
    .select('id, org, title, body, area, created_at, posted_by, status')
    .eq('id', id).single();
  if (!c) notFound();

  const { data: mine } = await supabase
    .from('clerkship_applications').select('id')
    .eq('clerkship_id', id).eq('user_id', user!.id).maybeSingle();

  return (
    <>
      <span className="rounded px-2 py-1 text-xs font-semibold"
            style={{ background: 'var(--acc)', color: 'var(--on)' }}>
        {c.status === 'open' ? 'Clerkship' : 'Closed'}
      </span>
      <h1 className="mt-3 text-[26px]">{c.title}</h1>
      <p style={{ color: 'var(--mute)' }}>{c.org} · {c.area}</p>
      <p className="mt-4 whitespace-pre-wrap">{c.body}</p>
      {c.status === 'open' && (
        <div className="mt-5">
          <ApplyButton clerkshipId={c.id} applied={!!mine} />
        </div>
      )}
    </>
  );
}
