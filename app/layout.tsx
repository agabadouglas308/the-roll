import type { Metadata, Viewport } from 'next';
import { Fraunces, IBM_Plex_Sans } from 'next/font/google';
import PwaSetup from '@/components/PwaSetup';
import './globals.css';
import ThemeProvider from '@/components/profile/ThemeProvider';

const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces' });
const plex = IBM_Plex_Sans({
  subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-plex',
});

export const metadata: Metadata = {
  title: 'The Roll — verified legal network',
  description: 'For everyone on the Roll of Advocates, and everyone about to be.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'The Roll', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: '#1b1713',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${plex.variable}`}>
      <body>
        <ThemeProvider />
        <div className="mx-auto max-w-[560px] px-4 pb-28 pt-4">{children}</div>
        <PwaSetup />
      </body>
    </html>
  );
}
