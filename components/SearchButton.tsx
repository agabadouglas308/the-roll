'use client';
import { useRouter } from 'next/navigation';

export default function SearchButton() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.push('/search')}
      aria-label="Search"
      className="rounded-full p-2"
      style={{ color: 'var(--mute)' }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
           stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
    </button>
  );
}
