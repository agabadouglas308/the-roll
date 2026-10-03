'use client';
import { useEffect, useState } from 'react';
import { applyTheme, storedTheme, type Theme } from './ThemeProvider';

const OPTIONS: { value: Theme; label: string; icon: string }[] = [
  { value: 'system', label: 'System', icon: '🖥' },
  { value: 'light',  label: 'Light',  icon: '☀' },
  { value: 'dark',   label: 'Dark',   icon: '☾' },
];

export default function ThemePicker() {
  const [theme, setTheme] = useState<Theme>('system');

  useEffect(() => { setTheme(storedTheme()); }, []);

  function pick(t: Theme) {
    setTheme(t);
    localStorage.setItem('roll-theme', t);
    applyTheme(t);
  }

  return (
    <div className="rounded-lg border p-4"
         style={{ background: 'var(--card)', borderColor: 'var(--line)' }}>
      <h3 className="m-0">Appearance</h3>
      <p className="mt-1 text-sm" style={{ color: 'var(--mute)' }}>
        Theme applies immediately and persists on this device.
      </p>
      <div className="mt-3 flex gap-2">
        {OPTIONS.map(o => {
          const on = o.value === theme;
          return (
            <button key={o.value} onClick={() => pick(o.value)}
                    aria-pressed={on}
                    className="flex-1 rounded-md border px-3 py-3 text-sm"
                    style={{
                      borderColor: on ? 'var(--acc)' : 'var(--line)',
                      background: on ? 'var(--acc)' : 'transparent',
                      color: on ? 'var(--on)' : 'var(--ink)',
                    }}>
              <div className="text-lg leading-none">{o.icon}</div>
              <div className="mt-1">{o.label}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
