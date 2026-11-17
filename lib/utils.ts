import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...i: ClassValue[]) { return twMerge(clsx(i)); }
export function ini(n: string) {
  return n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}
/** A display handle in the X style, e.g. "Ama Mensah" -> "@amamensah". */
export function handle(n: string) {
  const h = n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '').slice(0, 20);
  return `@${h || 'advocate'}`;
}
/** Compact relative timestamp: 12s, 5m, 3h, 2d, then a short date. */
export function timeAgo(iso: string) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(1, Math.floor((Date.now() - then) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
/** Compact counts in the X style: 999, 1.2K, 3.4M. */
export function fmtCount(n: number) {
  if (n < 1000) return String(n);
  if (n < 1_000_000) {
    const k = n / 1000;
    return `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  const m = n / 1_000_000;
  return `${m >= 10 ? Math.round(m) : m.toFixed(1).replace(/\.0$/, '')}M`;
}
