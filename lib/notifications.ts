import { adminClient } from './supabase/admin';

export async function pushNotification(
  userIds: string[],
  payload: { kind: string; title: string; body?: string; href?: string }
) {
  if (userIds.length === 0) return;
  const admin = adminClient();
  await admin.from('notifications').insert(
    userIds.map(user_id => ({ user_id, ...payload }))
  );
}
