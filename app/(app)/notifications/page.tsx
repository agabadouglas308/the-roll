import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import MarkAllRead from '@/components/notifications/MarkAllRead';

export default async function Notifications() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: rows } = await supabase
    .from('notifications')
    .select('id, kind, title, body, href, read_at, created_at')
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(50);

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-[28px]">Notifications</h1>
        <MarkAllRead />
      </div>

      {(!rows || rows.length === 0) && (
        <p style={{ color: 'var(--mute)' }}>Nothing yet.</p>
      )}

      {rows?.map(n => {
        const unread = !n.read_at;
        const inner = (
          <div className="mb-3 rounded-lg border p-4"
               style={{
                 background: 'var(--card)',
                 borderColor: unread ? 'var(--acc)' : 'var(--line)',
               }}>
            <div className="flex items-center justify-between">
              <b>{n.title}</b>
              {unread && (
                <span className="rounded px-2 py-0.5 text-xs font-semibold"
                      style={{ background: 'var(--acc)', color: 'var(--on)' }}>new</span>
              )}
            </div>
            {n.body && <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>{n.body}</p>}
          </div>
        );
        return n.href
          ? <Link key={n.id} href={n.href}>{inner}</Link>
          : <div key={n.id}>{inner}</div>;
      })}
    </>
  );
}
