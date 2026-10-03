'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useParticipants,
  useLocalParticipant,
  useConnectionState,
  useRoomContext,
} from '@livekit/components-react';
import { ConnectionState, RoomEvent } from 'livekit-client';
import { createClient } from '@/lib/supabase/client';
import { ini } from '@/lib/utils';

type Props = {
  chamberId: string;
  topic: string;
  hostName: string;
  hostId: string;
  currentUserId: string;
};

export default function ChamberClient(props: Props) {
  const [creds, setCreds] = useState<{ token: string; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const r = await fetch('/api/livekit/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chamberId: props.chamberId }),
      });
      if (!r.ok) { if (alive) setErr('Could not join: ' + (await r.text())); return; }
      const j = await r.json();
      if (alive) setCreds(j);
    })();
    return () => { alive = false; };
  }, [props.chamberId]);

  if (err) return <p style={{ color: 'var(--acc)' }}>{err}</p>;
  if (!creds) return <p style={{ color: 'var(--mute)' }}>Connecting…</p>;

  return (
    <LiveKitRoom
      token={creds.token}
      serverUrl={creds.url}
      connect
      audio={false}
      video={false}
    >
      <RoomAudioRenderer />
      <ChamberUI {...props} />
    </LiveKitRoom>
  );
}

type DBP = { user_id: string; role: 'host' | 'speaker' | 'listener'; hand_raised: boolean; name: string };

function ChamberUI({ chamberId, topic, hostName, hostId, currentUserId }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const conn = useConnectionState();
  const lkParticipants = useParticipants();
  const { localParticipant } = useLocalParticipant();
  const room = useRoomContext();

  const [db, setDb] = useState<Record<string, DBP>>({});
  const isHost = currentUserId === hostId;

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('chamber_participants')
      .select('user_id, role, hand_raised, profile:profiles(name)')
      .eq('chamber_id', chamberId);
    const map: Record<string, DBP> = {};
    (data ?? []).forEach((r: any) => {
      map[r.user_id] = {
        user_id: r.user_id,
        role: r.role,
        hand_raised: r.hand_raised,
        name: r.profile?.name ?? 'Advocate',
      };
    });
    setDb(map);
  }, [supabase, chamberId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`chamber:${chamberId}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'chamber_participants', filter: `chamber_id=eq.${chamberId}` },
        () => load())
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chambers', filter: `id=eq.${chamberId}` },
        (payload: any) => { if (payload.new.status === 'ended') router.push('/chambers'); })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [supabase, chamberId, load, router]);

  // Applause listener via the Room context (not localParticipant.room).
  useEffect(() => {
    if (!room) return;
    const handler = (payload: Uint8Array) => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload));
        if (msg.type === 'applause') {
          const s = document.createElement('span');
          s.className = 'clap';
          s.textContent = '👏';
          s.style.left = (30 + Math.random() * 40) + '%';
          document.body.appendChild(s);
          setTimeout(() => s.remove(), 1400);
        }
      } catch {}
    };
    room.on(RoomEvent.DataReceived, handler);
    return () => { room.off(RoomEvent.DataReceived, handler); };
  }, [room]);

  const rows = useMemo(() => {
    const merged = lkParticipants.map(p => {
      const row = db[p.identity];
      return {
        identity: p.identity,
        live: p,
        name: p.name || row?.name || 'Advocate',
        role: row?.role ?? 'listener',
        hand: row?.hand_raised ?? false,
        micOn: p.isMicrophoneEnabled ?? false,
        speaking: p.isSpeaking ?? false,
      };
    });
    const rank = (r: typeof merged[number]) =>
      r.role === 'host' ? 0 : r.role === 'speaker' ? 1 : r.hand ? 2 : 3;
    return merged.sort((a, b) => rank(a) - rank(b));
  }, [lkParticipants, db]);

  const me = db[currentUserId];
  const canPublish = isHost || me?.role === 'speaker';

  async function toggleMic() {
    if (!localParticipant) return;
    await localParticipant.setMicrophoneEnabled(!localParticipant.isMicrophoneEnabled);
  }

  async function toggleHand() {
    await supabase.from('chamber_participants')
      .update({ hand_raised: !me?.hand_raised })
      .eq('chamber_id', chamberId).eq('user_id', currentUserId);
  }

  async function control(action: 'promote' | 'demote' | 'mute' | 'end', targetUserId?: string) {
    await fetch('/api/livekit/control', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chamberId, action, targetUserId }),
    });
    if (action === 'end') router.push('/chambers');
  }

  async function leave() {
    await supabase.from('chamber_participants')
      .delete().eq('chamber_id', chamberId).eq('user_id', currentUserId);
    router.push('/chambers');
  }

  async function applaud() {
    const s = document.createElement('span');
    s.className = 'clap';
    s.textContent = '👏';
    s.style.left = (30 + Math.random() * 40) + '%';
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1400);
    try {
      await localParticipant?.publishData(
        new TextEncoder().encode(JSON.stringify({ type: 'applause' })),
        { reliable: false }
      );
    } catch {}
  }

  return (
    <>
      <button onClick={leave} className="mb-2 flex items-center gap-1" style={{ color: 'var(--mute)' }}>
        ← All chambers
      </button>

      <h2 className="text-[24px]">{topic}</h2>
      <p className="text-sm" style={{ color: 'var(--mute)' }}>
        {hostName} · {rows.length} in the room
        {conn !== ConnectionState.Connected && ` · ${conn}`}
      </p>

      <div className="my-5 grid grid-cols-3 gap-x-2 gap-y-5">
        {rows.map(r => (
          <div key={r.identity} className="flex flex-col items-center gap-1 text-center">
            <span
              className="grid h-16 w-16 place-items-center rounded-full border-[3px] font-semibold transition"
              style={{
                background: 'var(--grn)',
                color: '#10281c',
                borderColor: r.speaking ? 'var(--grn)' : 'transparent',
                boxShadow: r.speaking
                  ? '0 0 0 5px color-mix(in srgb, var(--grn) 25%, transparent)'
                  : 'none',
              }}
            >
              {ini(r.name)}
            </span>
            <span className="text-[13px] font-semibold">
              {r.name}{r.identity === currentUserId ? ' (you)' : ''}
            </span>
            <span className="text-[11px] leading-tight" style={{ color: 'var(--mute)' }}>
              {r.role === 'host' ? 'Host'
                : r.role === 'speaker' ? 'Speaker'
                : r.hand ? 'Hand raised' : 'Listener'}
            </span>

            {isHost && r.identity !== currentUserId && (
              <div className="mt-1 flex gap-1">
                {r.role !== 'speaker' ? (
                  <button onClick={() => control('promote', r.identity)}
                          className="rounded border px-2 py-1 text-[10px]"
                          style={{ borderColor: 'var(--line)' }}>Promote</button>
                ) : (
                  <>
                    <button onClick={() => control('mute', r.identity)}
                            className="rounded border px-2 py-1 text-[10px]"
                            style={{ borderColor: 'var(--line)' }}>Mute</button>
                    <button onClick={() => control('demote', r.identity)}
                            className="rounded border px-2 py-1 text-[10px]"
                            style={{ borderColor: 'var(--line)' }}>Demote</button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="fixed inset-x-0 z-10 flex justify-center gap-2 px-3 py-2"
           style={{ bottom: 'calc(62px + env(safe-area-inset-bottom, 0px))' }}>
        <button
          onClick={toggleMic}
          disabled={!canPublish}
          className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
          style={{
            background: 'var(--card)',
            borderColor: localParticipant?.isMicrophoneEnabled ? 'var(--grn)' : 'var(--line)',
            color: localParticipant?.isMicrophoneEnabled ? 'var(--grn)' : 'var(--mute)',
            opacity: canPublish ? 1 : 0.5,
          }}
        >
          <span className="text-lg">{localParticipant?.isMicrophoneEnabled ? '🎤' : '🔇'}</span>
          <span>{localParticipant?.isMicrophoneEnabled ? 'Mute' : 'Mic'}</span>
        </button>

        {!isHost && (
          <button
            onClick={toggleHand}
            className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
            style={{
              background: 'var(--card)',
              borderColor: me?.hand_raised ? 'var(--grn)' : 'var(--line)',
              color: me?.hand_raised ? 'var(--grn)' : 'var(--mute)',
            }}
          >
            <span className="text-lg">✋</span>
            <span>{me?.hand_raised ? 'Lower' : 'Raise'}</span>
          </button>
        )}

        <button
          onClick={applaud}
          className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
          style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--mute)' }}
        >
          <span className="text-lg">👏</span>
          <span>Applaud</span>
        </button>

        {isHost ? (
          <button
            onClick={() => control('end')}
            className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
            style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--acc)' }}
          >
            <span className="text-lg">■</span>
            <span>End</span>
          </button>
        ) : (
          <button
            onClick={leave}
            className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
            style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--acc)' }}
          >
            <span className="text-lg">↩</span>
            <span>Leave</span>
          </button>
        )}
      </div>

      <p className="mt-40 text-center text-[13px]" style={{ color: 'var(--mute)' }}>
        Audio is live via LiveKit.
      </p>
    </>
  );
}
