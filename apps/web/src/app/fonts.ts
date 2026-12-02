// The two faces of the terminal design (D-125). next/font downloads them WHEN THE APP IS BUILT and serves them from this
// origin: no request to Google at run time, so the CSP is unchanged. It also generates a size-adjusted fallback face, so
// text does not move when the font arrives (the M11 CLS fix). Building therefore needs network access.
import { IBM_Plex_Mono, IBM_Plex_Sans_Condensed } from 'next/font/google';

export const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const plexCondensed = IBM_Plex_Sans_Condensed({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-plex-cond',
  display: 'swap',
});
