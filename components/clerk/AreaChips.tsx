'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { CLERK_AREAS } from '@/lib/constants/clerkAreas';

export default function AreaChips({ current }: { current: string }) {
  const router = useRouter();
  const params = useSearchParams();

  function set(a: string) {
    const q = new URLSearchParams(params.toString());
    if (a === 'All') q.delete('area');
    else q.set('area', a);
    router.push(`/clerkships${q.toString() ? '?' + q.toString() : ''}`);
  }

  const list = ['All', ...CLERK_AREAS];

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {list.map(a => {
        const on = a === current;
        return (
          <button key={a} onClick={() => set(a)}
                  aria-pressed={on}
                  className="rounded-full border px-3 py-1 text-sm"
                  style={{
                    borderColor: on ? 'var(--acc)' : 'var(--line)',
                    background: on ? 'var(--acc)' : 'transparent',
                    color: on ? 'var(--on)' : 'var(--ink)',
                  }}>
            {a}
          </button>
        );
      })}
    </div>
  );
}
