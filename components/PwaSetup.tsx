'use client';
import { useEffect, useState } from 'react';

export default function PwaSetup() {
  const [prompt, setPrompt] = useState<any>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!prompt || hidden) return null;

  return (
    <div className="fixed inset-x-0 z-40 mx-auto max-w-[560px] px-3"
         style={{ bottom: 'calc(72px + env(safe-area-inset-bottom, 0px))' }}>
      <div className="flex items-center justify-between gap-3 rounded-lg border p-3 shadow-lg"
           style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
        <span className="text-sm">Install The Roll on your device?</span>
        <div className="flex gap-2">
          <button
            onClick={async () => {
              prompt.prompt();
              await prompt.userChoice;
              setPrompt(null);
            }}
            className="rounded-md px-3 py-1.5 text-sm font-semibold"
            style={{ background: 'var(--acc)', color: 'var(--on)' }}
          >
            Install
          </button>
          <button onClick={() => setHidden(true)}
                  className="rounded-md border px-3 py-1.5 text-sm"
                  style={{ borderColor: 'var(--line)' }}>
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
