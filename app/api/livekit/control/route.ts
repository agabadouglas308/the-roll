import { createClient } from '@/lib/supabase/server';
import { roomService, roomNameFor } from '@/lib/livekit';

type Body = {
  chamberId: string;
  action: 'promote' | 'demote' | 'mute' | 'end';
  targetUserId?: string;
};

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('unauthorized', { status: 401 });

  const body: Body = await req.json();
  const { chamberId, action, targetUserId } = body;

  const { data: chamber } = await supabase
    .from('chambers').select('id, host_id').eq('id', chamberId).single();
  if (!chamber) return new Response('not found', { status: 404 });
  if (chamber.host_id !== user.id) return new Response('forbidden', { status: 403 });

  const roomName = roomNameFor(chamberId);
  const svc = roomService();

  if (action === 'end') {
    try { await svc.deleteRoom(roomName); } catch (e: any) { console.warn('[end]', e?.message); }
    await supabase.from('chambers')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', chamberId);
    return Response.json({ ok: true });
  }

  if (!targetUserId) return new Response('targetUserId required', { status: 400 });

  if (action === 'promote') {
    // 1) Update DB first — the client reads role from here.
    const { error: dbErr } = await supabase
      .from('chamber_participants')
      .update({ role: 'speaker', hand_raised: false })
      .eq('chamber_id', chamberId)
      .eq('user_id', targetUserId);
    if (dbErr) return new Response('db: ' + dbErr.message, { status: 500 });

    // 2) Push new permissions to the live participant.
    try {
      await svc.updateParticipant(roomName, targetUserId, {
        permission: {
          canPublish: true,
          canSubscribe: true,
          canPublishData: true,
        },
      });
    } catch (e: any) {
      console.warn('[promote] livekit:', e?.message);
      // Not fatal — the client will pick up canPublish on its next token fetch.
    }
    return Response.json({ ok: true });
  }

  if (action === 'demote') {
    const { error: dbErr } = await supabase
      .from('chamber_participants')
      .update({ role: 'listener', hand_raised: false })
      .eq('chamber_id', chamberId)
      .eq('user_id', targetUserId);
    if (dbErr) return new Response('db: ' + dbErr.message, { status: 500 });

    try {
      await svc.updateParticipant(roomName, targetUserId, {
        permission: {
          canPublish: false,
          canSubscribe: true,
          canPublishData: true,
        },
      });
    } catch (e: any) {
      console.warn('[demote] livekit:', e?.message);
    }
    return Response.json({ ok: true });
  }

  if (action === 'mute') {
    try {
      const parts = await svc.listParticipants(roomName);
      const p = parts.find(x => x.identity === targetUserId);
      if (!p) return new Response('participant not in room', { status: 404 });
      for (const t of p.tracks) {
        if (t.type === 0 /* AUDIO */) {
          await svc.mutePublishedTrack(roomName, targetUserId, t.sid, true);
        }
      }
    } catch (e: any) {
      return new Response('livekit: ' + e?.message, { status: 500 });
    }
    return Response.json({ ok: true });
  }

  return new Response('unknown action', { status: 400 });
}
