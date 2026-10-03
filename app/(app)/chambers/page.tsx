import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import StartChamber from '@/components/chamber/StartChamber';
import RemindButton from '@/components/chamber/RemindButton';
import GoLiveButton from '@/components/chamber/GoLiveButton';

function when(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    weekday: 'short', hour: 'numeric', minute: '2-digit',
  });
}

export default async function ChambersList() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles').select('verification').eq('id', user!.id).single();

  const { data: live } = await supabase
    .from('chambers')
    .select(`id, topic, type, started_at, host_id, host:profiles!chambers_host_id_fkey(name), chamber_participants(count)`)
    .eq('status', 'live').order('started_at', { ascending: false });

  const { data: upcoming } = await supabase
    .from('scheduled_chambers')
    .select('id, topic, type, starts_at, host_id, host:profiles!scheduled_chambers_host_id_fkey(name)')
    .eq('status', 'scheduled')
    .gte('starts_at', new Date(Date.now() - 3600_000).toISOString())
    .order('starts_at', { ascending: true })
    .limit(20);

  const { data: reminders } = await supabase
    .from('reminders').select('scheduled_id').eq('user_id', user!.id);
  const reminded = new Set((reminders ?? []).map(r => r.scheduled_id));

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-[28px]">Chambers</h1>
        <Link href="/notifications" className="text-sm underline"
              style={{ color: 'var(--mute)' }}>Notifications</Link>
      </div>

      {profile?.verification === 'verified' && <StartChamber />}

      <div className="my-4 flex items-center gap-3 text-[15px]" style={{ color: 'var(--acc)' }}>
        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
        Live now
        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
      </div>

      {(!live || live.length === 0) && (
        <p style={{ color: 'var(--mute)' }}>No chambers live right now.</p>
      )}

      {live?.map(c => {
        const count = (c.chamber_participants as any)?.[0]?.count ?? 0;
        return (
          <div key={c.id} className="mb-3 rounded-lg border p-4"
               style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
            <div className="flex items-center justify-between">
              <span className="rounded px-2 py-1 text-xs font-semibold"
                    style={{ background: 'var(--acc)', color: 'var(--on)' }}>
                <span className="mr-1 inline-block h-2 w-2 rounded-full"
                      style={{ background: 'currentColor' }} />
                Live
              </span>
              <span className="rounded border px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}>{c.type}</span>
            </div>
            <h3 className="mt-2">{c.topic}</h3>
            <p className="text-sm" style={{ color: 'var(--mute)' }}>
              Hosted by {(c.host as any)?.name ?? 'Advocate'} · {count} in the room
            </p>
            <Link href={`/chambers/${c.id}`}
                  className="mt-3 inline-block rounded-md px-4 py-2 text-sm font-semibold"
                  style={{ background: 'var(--acc)', color: 'var(--on)' }}>
              Join chamber
            </Link>
          </div>
        );
      })}

      <div className="my-4 flex items-center gap-3 text-[15px]" style={{ color: 'var(--acc)' }}>
        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
        Coming up
        <span className="h-px flex-1" style={{ background: 'var(--line)' }} />
      </div>

      {(!upcoming || upcoming.length === 0) && (
        <p style={{ color: 'var(--mute)' }}>Nothing scheduled yet.</p>
      )}

      {upcoming?.map(s => {
        const mine = s.host_id === user!.id;
        const past = new Date(s.starts_at).getTime() <= Date.now();
        return (
          <div key={s.id} className="mb-3 rounded-lg border p-4"
               style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
            <div className="flex items-center justify-between">
              <span className="rounded border px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
                {past ? 'Starting now' : when(s.starts_at)}
              </span>
              <span className="rounded border px-2 py-1 text-xs"
                    style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}>{s.type}</span>
            </div>
            <h3 className="mt-2 text-[19px]">{s.topic}</h3>
            <p className="text-sm" style={{ color: 'var(--mute)' }}>
              Hosted by {(s.host as any)?.name ?? 'Advocate'}
            </p>
            <div className="mt-3 flex gap-2">
              {mine
                ? <GoLiveButton scheduledId={s.id} />
                : <RemindButton scheduledId={s.id} active={reminded.has(s.id)} />}
            </div>
          </div>
        );
      })}
    </>
  );
}
