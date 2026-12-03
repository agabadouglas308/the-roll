import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import PwaSetup from '@/components/PwaSetup';
import './globals.css';
import ThemeProvider from '@/components/profile/ThemeProvider';

// Fonts are committed in the repo instead of fetched from Google at build time.
// next/font/google downloads a stylesheet during `next build`, and Google
// sometimes answers with font URLs Turbopack cannot parse (vercel/next.js#99114),
// which breaks CI builds. Self-hosting removes that dependency entirely.
//
// The unicode-range is the one Google's stylesheet gave each Latin subset. Keep
// it: without it the browser tries the Latin file for every glyph and fakes
// accented characters instead of using a font that actually contains them.
// next/font needs these as literals, so the range is repeated in each call.
const fraunces = localFont({
  src: './fonts/fraunces-latin.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-fraunces',
  display: 'swap',
  declarations: [{
    prop: 'unicode-range',
    value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  }],
});
const plex = localFont({
  src: './fonts/ibm-plex-sans-latin.woff2',
  weight: '400 600',
  style: 'normal',
  variable: '--font-plex',
  display: 'swap',
  declarations: [{
    prop: 'unicode-range',
    value: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  }],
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
