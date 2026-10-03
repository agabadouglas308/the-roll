import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import VerificationForm from '@/components/VerificationForm';
import PracticeArea from '@/components/profile/PracticeArea';
import ThemePicker from '@/components/profile/ThemePicker';

const LABEL: Record<string, string> = {
  verified: 'Verified on the Roll',
  review: 'Under review',
  none: 'Not verified',
};

export default async function Profile() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from('profiles').select('*').eq('id', user!.id).single();

  const { data: latest } = await supabase
    .from('verification_requests')
    .select('status, roll_number, year_admitted, submitted_at')
    .eq('user_id', user!.id)
    .order('submitted_at', { ascending: false })
    .limit(1).maybeSingle();

  const { count: savedCount } = await supabase
    .from('post_saves').select('*', { count: 'exact', head: true }).eq('user_id', user!.id);

  const { data: myChambers } = await supabase
    .from('chambers')
    .select('id, topic, status, started_at')
    .eq('host_id', user!.id)
    .order('started_at', { ascending: false })
    .limit(5);

  const { data: myApps } = await supabase
    .from('clerkship_applications')
    .select(`
      created_at,
      clerkship:clerkships (id, title, org, area)
    `)
    .eq('user_id', user!.id)
    .order('created_at', { ascending: false })
    .limit(10);

  const status = profile?.verification ?? 'none';

  return (
    <>
      <h1 className="mb-4 text-[28px]">Profile</h1>

      <div className="rounded-lg border p-4"
           style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
        <b>{profile?.name ?? 'Unnamed'}</b>
        <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>{LABEL[status] ?? status}</p>
        {profile?.is_admin && (
          <Link href="/admin/verify" className="mt-2 inline-block text-sm underline">
            Review verification queue →
          </Link>
        )}
      </div>

      <div className="mt-3 rounded-lg border p-4"
           style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
        <PracticeArea current={profile?.practice_area ?? null} />
      </div>

      <div className="mt-3">
        <ThemePicker />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link href="/saved" className="rounded-lg border p-4"
              style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <div className="text-2xl">{savedCount ?? 0}</div>
          <div className="text-sm" style={{ color: 'var(--mute)' }}>Saved posts</div>
        </Link>
        <Link href="/notifications" className="rounded-lg border p-4"
              style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <div className="text-2xl">🔔</div>
          <div className="text-sm" style={{ color: 'var(--mute)' }}>Notifications</div>
        </Link>
      </div>

      {status === 'review' && latest && (
        <div className="mt-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <b>Submission received</b>
          <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>
            Roll {latest.roll_number} · admitted {latest.year_admitted}
          </p>
        </div>
      )}

      {status === 'verified' && (
        <div className="mt-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <b>You&apos;re verified.</b>
          <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>
            Roll {latest?.roll_number} · admitted {latest?.year_admitted}
          </p>
        </div>
      )}

      {(status === 'none' || status === 'review') && (
        <div className="mt-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <h3 className="m-0">Verification</h3>
          <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>
            {status === 'review'
              ? 'You can resubmit if something was wrong with the first upload.'
              : 'Enter your Roll number, year of admission, and upload your certificate.'}
          </p>
          <div className="mt-3"><VerificationForm /></div>
        </div>
      )}

      {myChambers && myChambers.length > 0 && (
        <div className="mt-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <h3 className="m-0">My chambers</h3>
          {myChambers.map(c => (
            <div key={c.id} className="mt-2 flex items-center justify-between">
              <span className="text-sm">{c.topic}</span>
              <span className="rounded border px-2 py-0.5 text-xs"
                    style={{ borderColor: 'var(--line)', color: 'var(--mute)' }}>
                {c.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {myApps && myApps.length > 0 && (
        <div className="mt-3 rounded-lg border p-4"
             style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
          <h3 className="m-0">My applications</h3>
          {myApps.map((a: any, i) => a.clerkship && (
            <Link key={i} href={`/clerkships/${a.clerkship.id}`}
                  className="mt-2 block text-sm">
              <b>{a.clerkship.title}</b>
              <span className="ml-2 text-xs" style={{ color: 'var(--mute)' }}>
                {a.clerkship.org} · {a.clerkship.area}
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
