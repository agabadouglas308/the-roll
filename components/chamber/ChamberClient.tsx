'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LiveKitRoom,
  RoomAudioRenderer,
  useParticipants,
  useLocalParticipant,
  useConnectionState,
  useRoomContext,
} from '@livekit/components-react';
import {
  ConnectionState,
  RoomEvent,
  type Participant,
  type RemoteParticipant,
} from 'livekit-client';
import { createClient } from '@/lib/supabase/client';
import { ini } from '@/lib/utils';

type Props = {
  chamberId: string;
  topic: string;
  hostName: string;
  hostId: string;
  currentUserId: string;
};

type Role = 'host' | 'speaker' | 'listener';

type DBP = {
  user_id: string;
  role: Role;
  hand_raised: boolean;
  name: string;
};

type Row = {
  identity: string;
  name: string;
  role: Role;
  hand: boolean;
  micOn: boolean;
  speaking: boolean;
};

type Reaction = { id: number; emoji: string };

export default function ChamberClient(props: Props) {
  const [creds, setCreds] = useState<{ token: string; url: string; canPublish: boolean } | null>(null);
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

const REACTIONS = ['👏', '🔥', '❤️', '😂', '💯', '🙌'];

function ChamberUI({ chamberId, topic, hostName, hostId, currentUserId }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const room = useRoomContext();
  const conn = useConnectionState();
  const lkParticipants = useParticipants();
  const { localParticipant } = useLocalParticipant();

  const isHost = currentUserId === hostId;

  const [db, setDb] = useState<Record<string, DBP>>({});
  const [sheet, setSheet] = useState<null | 'requests' | 'people'>(null);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [reactOpen, setReactOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [permVersion, setPermVersion] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  // ── Audio unlock: browsers gate remote audio until a user gesture ──
  useEffect(() => {
    if (!room) return;
    const check = () => setAudioBlocked(!room.canPlaybackAudio);
    check();
    room.on(RoomEvent.AudioPlaybackStatusChanged, check);
    return () => { room.off(RoomEvent.AudioPlaybackStatusChanged, check); };
  }, [room]);

  async function unlockAudio() {
    if (!room) return;
    try {
      await room.startAudio();
      setAudioBlocked(false);
    } catch (e: any) {
      setToast(e?.message ?? 'Could not start audio');
      setTimeout(() => setToast(null), 3000);
    }
  }

  // ── Load DB participants + realtime ──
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

  // ── React to permission changes so the mic button updates ──
  useEffect(() => {
    if (!room) return;
    const onPerm = (
      _prev: unknown,
      p: Participant | undefined
    ) => {
      if (p && p.identity === currentUserId) {
        setPermVersion(v => v + 1);
        setToast('You can now speak');
        setTimeout(() => setToast(null), 3000);
      }
    };
    room.on(RoomEvent.ParticipantPermissionsChanged, onPerm as any);
    return () => { room.off(RoomEvent.ParticipantPermissionsChanged, onPerm as any); };
  }, [room, currentUserId]);

  // ── Reactions + admin signals via data channel ──
  useEffect(() => {
    if (!room) return;
    const handler = (payload: Uint8Array, participant?: RemoteParticipant) => {
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload));
        if (msg.type === 'reaction') {
          pushReaction(msg.emoji);
        } else if (msg.type === 'promoted' && msg.target === currentUserId) {
          setToast('You have been invited to speak');
          setTimeout(() => setToast(null), 4000);
        } else if (msg.type === 'demoted' && msg.target === currentUserId) {
          setToast('You were moved to listener');
          setTimeout(() => setToast(null), 4000);
        } else if (msg.type === 'removed' && msg.target === currentUserId) {
          setToast('The host removed you from this chamber');
          setTimeout(() => router.push('/chambers'), 1500);
        }
      } catch {}
    };
    room.on(RoomEvent.DataReceived, handler);
    return () => { room.off(RoomEvent.DataReceived, handler); };
  }, [room, currentUserId, router]);

  const reactionId = useRef(0);
  function pushReaction(emoji: string) {
    const id = ++reactionId.current;
    setReactions(r => [...r, { id, emoji }]);
    setTimeout(() => setReactions(r => r.filter(x => x.id !== id)), 2600);
  }

  async function sendReaction(emoji: string) {
    pushReaction(emoji);
    if (room) {
      try {
        await room.localParticipant.publishData(
          new TextEncoder().encode(JSON.stringify({ type: 'reaction', emoji })),
          { reliable: false }
        );
      } catch (e: any) {
        console.warn('publishData failed', e);
      }
    }
    setReactOpen(false);
  }

  // ── Rows merged from LiveKit + DB ──
  const rows: Row[] = useMemo(() => {
    const seen = new Set<string>();
    const merged: Row[] = lkParticipants.map(p => {
      seen.add(p.identity);
      const row = db[p.identity];
      return {
        identity: p.identity,
        name: p.name || row?.name || 'Advocate',
        role: p.identity === hostId ? 'host' : (row?.role ?? 'listener'),
        hand: row?.hand_raised ?? false,
        micOn: p.isMicrophoneEnabled ?? false,
        speaking: p.isSpeaking ?? false,
      };
    });
    Object.values(db).forEach(r => {
      if (seen.has(r.user_id)) return;
      merged.push({
        identity: r.user_id,
        name: r.name,
        role: r.user_id === hostId ? 'host' : r.role,
        hand: r.hand_raised,
        micOn: false,
        speaking: false,
      });
    });
    const rank = (r: Row) => r.role === 'host' ? 0 : r.role === 'speaker' ? 1 : r.hand ? 2 : 3;
    return merged.sort((a, b) => rank(a) - rank(b));
  }, [lkParticipants, db, hostId]);

  const speakers = rows.filter(r => r.role === 'host' || r.role === 'speaker');
  const listeners = rows.filter(r => r.role === 'listener');
  const requests = listeners.filter(r => r.hand);

  const myRow = db[currentUserId];
  const myRole: Role = isHost ? 'host' : (myRow?.role ?? 'listener');

  // Read canPublish fresh each render, keyed on permVersion.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _v = permVersion;
  const lkCanPublish = !!(localParticipant?.permissions?.canPublish ?? (isHost || myRole === 'speaker'));
  const micOn = localParticipant?.isMicrophoneEnabled ?? false;

  async function toggleMic() {
    if (!localParticipant || !room) return;
    if (!lkCanPublish) {
      setToast('You do not have permission to speak');
      setTimeout(() => setToast(null), 2500);
      return;
    }
    setMicError(null);
    try {
      // Make sure audio context is unlocked before publishing.
      if (!room.canPlaybackAudio) {
        try { await room.startAudio(); } catch {}
      }
      const next = !localParticipant.isMicrophoneEnabled;
      await localParticipant.setMicrophoneEnabled(next);
      if (next) {
        setToast('Mic on');
        setTimeout(() => setToast(null), 1500);
      }
    } catch (e: any) {
      const msg = e?.message ?? 'Microphone unavailable';
      setMicError(msg);
      setToast(msg);
      setTimeout(() => setToast(null), 4000);
      console.error('[mic]', e);
    }
  }

  async function requestToSpeak() {
    const next = !myRow?.hand_raised;
    await supabase.from('chamber_participants')
      .update({ hand_raised: next })
      .eq('chamber_id', chamberId).eq('user_id', currentUserId);
  }

  async function dismissRequest(userId: string) {
    await supabase.from('chamber_participants')
      .update({ hand_raised: false })
      .eq('chamber_id', chamberId).eq('user_id', userId);
  }

  async function control(
    action: 'promote' | 'demote' | 'mute' | 'end',
    targetUserId?: string
  ) {
    const r = await fetch('/api/livekit/control', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chamberId, action, targetUserId }),
    });
    if (!r.ok) {
      setToast(await r.text());
      setTimeout(() => setToast(null), 3000);
      return;
    }
    if (targetUserId && action !== 'mute' && room) {
      const type = action === 'promote' ? 'promoted' : 'demoted';
      try {
        await room.localParticipant.publishData(
          new TextEncoder().encode(JSON.stringify({ type, target: targetUserId })),
          { reliable: true }
        );
      } catch (e: any) {
        console.warn('publishData failed', e);
      }
    }
    if (action === 'end') router.push('/chambers');
  }

  async function leave() {
    await supabase.from('chamber_participants')
      .delete().eq('chamber_id', chamberId).eq('user_id', currentUserId);
    router.push('/chambers');
  }

  const status = conn !== ConnectionState.Connected ? ` · ${conn}` : '';

  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <button onClick={leave} className="flex items-center gap-1" style={{ color: 'var(--mute)' }}>
          ← All chambers
        </button>
        {isHost && (
          <button
            onClick={() => setSheet('requests')}
            className="relative rounded-full border px-3 py-1 text-xs"
            style={{
              borderColor: requests.length ? 'var(--acc)' : 'var(--line)',
              color: requests.length ? 'var(--acc)' : 'var(--mute)',
            }}
          >
            Requests
            {requests.length > 0 && (
              <span className="ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                    style={{ background: 'var(--acc)', color: 'var(--on)' }}>
                {requests.length}
              </span>
            )}
          </button>
        )}
      </div>

      <h2 className="text-[22px] leading-tight">{topic}</h2>
      <p className="text-sm" style={{ color: 'var(--mute)' }}>
        {hostName} · {speakers.length} speaking · {listeners.length} listening{status}
      </p>

      {audioBlocked && (
        <button onClick={unlockAudio}
                className="mt-3 w-full rounded-md px-4 py-3 font-semibold"
                style={{ background: 'var(--acc)', color: 'var(--on)' }}>
          🔊 Tap to enable audio
        </button>
      )}

      <div className="mt-5">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--mute)' }}>
          Speaking
        </div>
        <div className="grid grid-cols-3 gap-x-2 gap-y-4">
          {speakers.map(r => (
            <SpeakerTile
              key={r.identity}
              r={r}
              isMe={r.identity === currentUserId}
              isHost={isHost && r.identity !== currentUserId}
              onMute={() => control('mute', r.identity)}
              onDemote={() => control('demote', r.identity)}
            />
          ))}
        </div>
      </div>

      {listeners.length > 0 && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--mute)' }}>
              Listening · {listeners.length}
            </span>
            {isHost && listeners.some(l => l.hand) && (
              <button onClick={() => setSheet('requests')} className="text-xs underline" style={{ color: 'var(--acc)' }}>
                {listeners.filter(l => l.hand).length} raised hand
                {listeners.filter(l => l.hand).length === 1 ? '' : 's'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {listeners.map(r => <ListenerChip key={r.identity} r={r} />)}
          </div>
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-40">
        {reactions.map(rc => (
          <span key={rc.id} className="absolute animate-[rise_2.6s_ease-out_forwards] text-3xl"
                style={{ bottom: '180px', left: `${20 + Math.random() * 60}%` }}>
            {rc.emoji}
          </span>
        ))}
      </div>

      {toast && (
        <div className="fixed inset-x-0 z-50 mx-auto max-w-[560px] px-3"
             style={{ bottom: 'calc(140px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="rounded-lg border p-3 text-sm text-center"
               style={{ background: 'var(--card)', borderColor: 'var(--acc)', color: 'var(--ink)' }}>
            {toast}
          </div>
        </div>
      )}

      {reactOpen && (
        <div className="fixed inset-x-0 z-40 mx-auto max-w-[560px] px-3"
             style={{ bottom: 'calc(140px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="flex justify-center gap-2 rounded-full border p-2"
               style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
            {REACTIONS.map(e => (
              <button key={e} onClick={() => sendReaction(e)} className="text-2xl leading-none p-1">
                {e}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="fixed inset-x-0 z-30 flex justify-center gap-2 px-3 py-2"
           style={{ bottom: 'calc(62px + env(safe-area-inset-bottom, 0px))' }}>
        {myRole === 'listener' ? (
          <button
            onClick={requestToSpeak}
            className="flex min-w-[100px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
            style={{
              background: 'var(--card)',
              borderColor: myRow?.hand_raised ? 'var(--acc)' : 'var(--line)',
              color: myRow?.hand_raised ? 'var(--acc)' : 'var(--ink)',
            }}
          >
            <span className="text-lg">{myRow?.hand_raised ? '✋' : '👋'}</span>
            <span>{myRow?.hand_raised ? 'Cancel request' : 'Raise hand'}</span>
          </button>
        ) : (
          <button
            onClick={toggleMic}
            className="flex min-w-[100px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
            style={{
              background: 'var(--card)',
              borderColor: micOn ? 'var(--grn)' : 'var(--line)',
              color: micOn ? 'var(--grn)' : 'var(--ink)',
              opacity: lkCanPublish ? 1 : 0.5,
            }}
          >
            <span className="text-lg">{micOn ? '🎤' : '🔇'}</span>
            <span>{micOn ? 'Mute' : 'Unmute'}</span>
          </button>
        )}

        <button
          onClick={() => setReactOpen(o => !o)}
          className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
          style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--mute)' }}
        >
          <span className="text-lg">❤️</span>
          <span>React</span>
        </button>

        {isHost ? (
          <>
            <button
              onClick={() => setSheet('people')}
              className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
              style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--mute)' }}
            >
              <span className="text-lg">👥</span>
              <span>People</span>
            </button>
            <button
              onClick={() => control('end')}
              className="flex min-w-[72px] flex-col items-center gap-1 rounded-[14px] border px-3 py-2 text-[11px]"
              style={{ background: 'var(--card)', borderColor: 'var(--line)', color: 'var(--acc)' }}
            >
              <span className="text-lg">■</span>
              <span>End</span>
            </button>
          </>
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

      {micError && (
        <p className="fixed inset-x-0 mx-auto max-w-[560px] px-4 text-center text-xs"
           style={{ bottom: 'calc(120px + env(safe-area-inset-bottom, 0px))', color: 'var(--acc)' }}>
          {micError}
        </p>
      )}

      {sheet && (
        <div className="fixed inset-0 z-50 flex items-end" onClick={() => setSheet(null)}>
          <div className="mx-auto w-full max-w-[560px] rounded-t-2xl border-t p-4"
               style={{ background: 'var(--card)', borderColor: 'var(--line)', maxHeight: '70vh', overflowY: 'auto' }}
               onClick={e => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="m-0">
                {sheet === 'requests' ? `Requests (${requests.length})` : 'People'}
              </h3>
              <button onClick={() => setSheet(null)} style={{ color: 'var(--mute)' }}>✕</button>
            </div>

            {sheet === 'requests' && (
              requests.length === 0 ? (
                <p className="text-sm" style={{ color: 'var(--mute)' }}>No pending requests.</p>
              ) : requests.map(r => (
                <div key={r.identity} className="mb-2 flex items-center justify-between rounded-md border p-3"
                     style={{ borderColor: 'var(--line)' }}>
                  <div className="flex items-center gap-2">
                    <span className="grid h-9 w-9 place-items-center rounded-full text-sm"
                          style={{ background: 'var(--grn)', color: '#10281c' }}>
                      {ini(r.name)}
                    </span>
                    <span className="text-sm font-semibold">{r.name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => control('promote', r.identity)}
                            className="rounded-md px-3 py-1 text-xs font-semibold"
                            style={{ background: 'var(--acc)', color: 'var(--on)' }}>
                      Invite
                    </button>
                    <button onClick={() => dismissRequest(r.identity)}
                            className="rounded-md border px-3 py-1 text-xs"
                            style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
                      Dismiss
                    </button>
                  </div>
                </div>
              ))
            )}

            {sheet === 'people' && (
              <>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--mute)' }}>
                  Speaking
                </div>
                {speakers.map(r => (
                  <div key={r.identity} className="mb-2 flex items-center justify-between rounded-md border p-3"
                       style={{ borderColor: 'var(--line)' }}>
                    <span className="text-sm font-semibold">
                      {r.name}{r.identity === currentUserId ? ' (you)' : ''}
                      {r.role === 'host' && <span className="ml-2 text-xs" style={{ color: 'var(--acc)' }}>host</span>}
                    </span>
                    {r.identity !== currentUserId && (
                      <div className="flex gap-2">
                        <button onClick={() => control('mute', r.identity)}
                                className="rounded-md border px-3 py-1 text-xs"
                                style={{ borderColor: 'var(--line)' }}>Mute</button>
                        {r.role === 'speaker' && (
                          <button onClick={() => control('demote', r.identity)}
                                  className="rounded-md border px-3 py-1 text-xs"
                                  style={{ borderColor: 'var(--line)' }}>Remove</button>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                <div className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--mute)' }}>
                  Listening
                </div>
                {listeners.map(r => (
                  <div key={r.identity} className="mb-2 flex items-center justify-between rounded-md border p-3"
                       style={{ borderColor: 'var(--line)' }}>
                    <span className="text-sm">{r.name}{r.hand ? ' ✋' : ''}</span>
                    {r.hand && (
                      <button onClick={() => control('promote', r.identity)}
                              className="rounded-md px-3 py-1 text-xs font-semibold"
                              style={{ background: 'var(--acc)', color: 'var(--on)' }}>
                        Invite
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function SpeakerTile({
  r, isMe, isHost, onMute, onDemote,
}: {
  r: Row; isMe: boolean; isHost: boolean; onMute: () => void; onDemote: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span
        className="relative grid h-16 w-16 place-items-center rounded-full border-[3px] font-semibold transition"
        style={{
          background: 'var(--grn)',
          color: '#10281c',
          borderColor: r.speaking ? 'var(--grn)' : 'transparent',
          boxShadow: r.speaking ? '0 0 0 5px color-mix(in srgb, var(--grn) 25%, transparent)' : 'none',
        }}
      >
        {ini(r.name)}
        {r.micOn && (
          <span className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full text-[10px]"
                style={{ background: 'var(--bg)', color: 'var(--grn)', border: '1px solid var(--grn)' }}>
            🎤
          </span>
        )}
      </span>
      <span className="text-[12px] font-semibold">{r.name}{isMe ? ' (you)' : ''}</span>
      <span className="text-[10px]" style={{ color: 'var(--mute)' }}>
        {r.role === 'host' ? 'Host' : 'Speaker'}{r.speaking ? ' · speaking' : ''}
      </span>
      {isHost && (
        <div className="flex gap-1">
          <button onClick={onMute} className="rounded border px-2 py-0.5 text-[10px]" style={{ borderColor: 'var(--line)' }}>Mute</button>
          <button onClick={onDemote} className="rounded border px-2 py-0.5 text-[10px]" style={{ borderColor: 'var(--line)' }}>Remove</button>
        </div>
      )}
    </div>
  );
}

function ListenerChip({ r }: { r: Row }) {
  return (
    <div className="flex items-center gap-2 rounded-full border px-2 py-1"
         style={{ borderColor: r.hand ? 'var(--acc)' : 'var(--line)' }}>
      <span className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold"
            style={{ background: 'var(--grn)', color: '#10281c' }}>
        {ini(r.name)}
      </span>
      <span className="text-[12px]">{r.name}</span>
      {r.hand && <span className="text-[12px]">✋</span>}
    </div>
  );
}
