import { createClient } from '@/lib/supabase/server';
import { roomService, roomNameFor } from '@/lib/livekit';
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('unauthorized', { status: 401 });
  const { chamberId, action, targetUserId } = await req.json();
  const { data: chamber } = await supabase.from('chambers').select('id, host_id').eq('id', chamberId).single();
  if (!chamber) return new Response('not found', { status: 404 });
  if (chamber.host_id !== user.id) return new Response('forbidden', { status: 403 });
  const roomName = roomNameFor(chamberId); const svc = roomService();
  if (action === 'end') {
    await svc.deleteRoom(roomName).catch(() => {});
    await supabase.from('chambers').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', chamberId);
    return Response.json({ ok: true });
  }
  if (!targetUserId) return new Response('targetUserId required', { status: 400 });
  if (action === 'promote') {
    await svc.updateParticipant(roomName, targetUserId, { permission: { canPublish: true, canSubscribe: true, canPublishData: true } }).catch(() => {});
    await supabase.from('chamber_participants').update({ role: 'speaker', hand_raised: false }).eq('chamber_id', chamberId).eq('user_id', targetUserId);
    return Response.json({ ok: true });
  }
  if (action === 'demote') {
    await svc.updateParticipant(roomName, targetUserId, { permission: { canPublish: false, canSubscribe: true, canPublishData: true } }).catch(() => {});
    await supabase.from('chamber_participants').update({ role: 'listener' }).eq('chamber_id', chamberId).eq('user_id', targetUserId);
    return Response.json({ ok: true });
  }
  if (action === 'mute') {
    const parts = await svc.listParticipants(roomName).catch(() => []);
    const p = parts.find(x => x.identity === targetUserId);
    if (p) for (const t of p.tracks) if (t.type === 0) await svc.mutePublishedTrack(roomName, targetUserId, t.sid, true).catch(() => {});
    return Response.json({ ok: true });
  }
  return new Response('unknown action', { status: 400 });
}
