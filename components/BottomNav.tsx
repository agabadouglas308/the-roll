'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
const TABS = [
  { href: '/feed', label: 'Feed', d: 'M4 4h16v6H4zM4 14h16v6H4z' },
  { href: '/rooms', label: 'Rooms', d: 'M4 5h16v11H9l-5 4z' },
  { href: '/chambers', label: 'Chambers', d: 'M12 2a3 3 0 013 3v6a3 3 0 01-6 0V5a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v4' },
  { href: '/clerkships', label: 'Clerkships', d: 'M3 7h18v13H3zM9 7V4h6v3' },
  { href: '/profile', label: 'Profile', d: 'M12 4a4 4 0 110 8 4 4 0 010-8zM4 21c0-5 4-7 8-7s8 2 8 7' },
];
export default function BottomNav() {
  const p = usePathname();
  return (<nav className="fixed inset-x-0 bottom-0 border-t"
    style={{ background: 'var(--bg)', borderColor: 'var(--line)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
    <div className="mx-auto flex max-w-[560px]">
      {TABS.map(t => { const on = p.startsWith(t.href);
        return (<Link key={t.href} href={t.href} className="flex-1 py-2 text-center text-[11px]"
          style={{ color: on ? 'var(--ink)' : 'var(--mute)' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-1"
            style={{ color: on ? 'var(--acc)' : 'inherit' }}><path d={t.d} /></svg>{t.label}</Link>); })}
    </div></nav>);
}
