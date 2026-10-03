import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ChamberClient from '@/components/chamber/ChamberClient';
export default async function ChamberRoom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: chamber } = await supabase.from('chambers')
    .select('id, topic, type, status, host_id, host:profiles!chambers_host_id_fkey(name)').eq('id', id).single();
  if (!chamber) notFound();
  if (chamber.status !== 'live') redirect('/chambers');
  const { data: existing } = await supabase.from('chamber_participants')
    .select('role').eq('chamber_id', id).eq('user_id', user.id).maybeSingle();
  if (!existing) {
    const role = chamber.host_id === user.id ? 'host' : 'listener';
    await supabase.from('chamber_participants').insert({ chamber_id: id, user_id: user.id, role });
  }
  return (<ChamberClient chamberId={chamber.id} topic={chamber.topic}
    hostName={(chamber.host as any)?.name ?? 'Host'} hostId={chamber.host_id} currentUserId={user.id} />);
}
