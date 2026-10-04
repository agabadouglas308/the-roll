import { AccessToken } from 'livekit-server-sdk';
import { createClient } from '@/lib/supabase/server';
import { roomNameFor } from '@/lib/livekit';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('unauthorized', { status: 401 });

  const { chamberId } = await req.json();
  if (!chamberId) return new Response('chamberId required', { status: 400 });

  const { data: chamber } = await supabase
    .from('chambers')
    .select('id, host_id, status')
    .eq('id', chamberId)
    .single();

  if (!chamber) return new Response('chamber not found', { status: 404 });
  if (chamber.status !== 'live') return new Response('chamber not live', { status: 409 });

  const { data: me } = await supabase
    .from('profiles').select('name').eq('id', user.id).single();

  const isHost = chamber.host_id === user.id;

  const { data: part } = await supabase
    .from('chamber_participants')
    .select('role')
    .eq('chamber_id', chamberId)
    .eq('user_id', user.id)
    .maybeSingle();

  const role = isHost ? 'host' : (part?.role ?? 'listener');
  const canPublish = role === 'host' || role === 'speaker';

  // Debug line — remove after it works
  console.log('[livekit/token]', {
    chamberId,
    userId: user.id,
    hostId: chamber.host_id,
    isHost,
    dbRole: part?.role ?? null,
    effectiveRole: role,
    canPublish,
  });

  const at = new AccessToken(
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!,
    { identity: user.id, name: me?.name ?? 'Advocate', ttl: '3h' }
  );

  at.addGrant({
    roomJoin: true,
    room: roomNameFor(chamberId),
    canPublish,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: isHost,
  });

  return Response.json({
    token: await at.toJwt(),
    url: process.env.LIVEKIT_URL,
    canPublish,
    role,
  });
}
