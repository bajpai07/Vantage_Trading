// The two interface faces (D-143): IBM Plex Sans for the interface, IBM Plex Mono for prices, the order book and the ledger.
// next/font downloads them WHEN THE APP IS BUILT and serves them from this origin: no request to Google at run time, so the
// CSP is unchanged. It also generates a size-adjusted fallback face, so text does not move when the font arrives (the M11 CLS
// fix). Building therefore needs network access.
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';

export const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-sans',
  display: 'swap',
});

export const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
  // not preloaded: on a phone it would compete with the largest picture for the first bytes (M15)
  preload: false,
});
