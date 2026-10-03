import { createClient } from '@/lib/supabase/server';
import { adminClient } from '@/lib/supabase/admin';
import { pushNotification } from '@/lib/notifications';

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('unauthorized', { status: 401 });

  const { scheduledId } = await req.json();
  const { data: sched } = await supabase
    .from('scheduled_chambers')
    .select('id, topic, type, host_id, status')
    .eq('id', scheduledId).single();

  if (!sched || sched.host_id !== user.id) return new Response('forbidden', { status: 403 });
  if (sched.status !== 'scheduled') return new Response('already started', { status: 409 });

  const { data: ch, error } = await supabase
    .from('chambers')
    .insert({ topic: sched.topic, type: sched.type, host_id: user.id })
    .select('id').single();
  if (error || !ch) return new Response(error?.message ?? 'insert failed', { status: 500 });

  await supabase.from('chamber_participants')
    .insert({ chamber_id: ch.id, user_id: user.id, role: 'host' });

  await supabase.from('scheduled_chambers')
    .update({ status: 'live', live_chamber_id: ch.id })
    .eq('id', scheduledId);

  // Notify everyone who set a reminder
  const admin = adminClient();
  const { data: rs } = await admin
    .from('reminders').select('user_id').eq('scheduled_id', scheduledId);

  const targets = (rs ?? []).map(r => r.user_id).filter(id => id !== user.id);
  await pushNotification(targets, {
    kind: 'chamber.live',
    title: 'Chamber is live',
    body: sched.topic,
    href: `/chambers/${ch.id}`,
  });

  return Response.json({ chamberId: ch.id });
}
