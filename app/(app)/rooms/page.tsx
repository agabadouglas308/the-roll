import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import JoinButton from '@/components/JoinButton';
export default async function Rooms() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: rooms } = await supabase.from('rooms').select('*').order('name');
  const { data: memberships } = await supabase.from('room_members').select('room_id').eq('user_id', user!.id);
  const joined = new Set((memberships ?? []).map(m => m.room_id));
  return (<><h1 className="mb-4 text-[28px]">Rooms</h1>
    {rooms?.map(r => (<div key={r.id} className="mb-3 rounded-lg border p-4"
      style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
      <div className="flex items-center justify-between gap-2"><h3 className="m-0">{r.name}</h3>
        <JoinButton roomId={r.id} joined={joined.has(r.id)} /></div>
      <p className="mt-1" style={{ color: 'var(--mute)' }}>{r.description}</p>
      {joined.has(r.id) && (<Link href={`/rooms/${r.id}`} className="mt-2 inline-block text-sm underline">Open room</Link>)}
    </div>))}</>);
}
