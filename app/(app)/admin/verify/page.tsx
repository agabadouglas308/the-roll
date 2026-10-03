import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ReviewRow from '@/components/admin/ReviewRow';
export default async function VerifyQueue() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = await supabase.from('profiles').select('is_admin').eq('id', user!.id).single();
  if (!me?.is_admin) redirect('/profile');
  const { data: rows } = await supabase.from('verification_requests')
    .select(`id, roll_number, year_admitted, document_path, status, submitted_at, user_id, user:profiles!verification_requests_user_id_fkey(name)`)
    .eq('status', 'pending').order('submitted_at', { ascending: true });
  return (<><h1 className="mb-4 text-[28px]">Verification queue</h1>
    {(!rows || rows.length === 0) && (<p style={{ color: 'var(--mute)' }}>Nothing pending. Good work.</p>)}
    {rows?.map(r => (<ReviewRow key={r.id} id={r.id} userId={r.user_id}
      name={(r.user as any)?.name ?? 'Advocate'} rollNumber={r.roll_number}
      yearAdmitted={r.year_admitted} documentPath={r.document_path} submittedAt={r.submitted_at} />))}</>);
}
