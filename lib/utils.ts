import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...i: ClassValue[]) { return twMerge(clsx(i)); }
export function ini(n: string) {
  return n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
}
