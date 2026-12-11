// Cormorant Garamond, the display face of the landing headline and wordmark only (D-143). It is its own module so that only the
// landing page loads it.
import { Cormorant_Garamond } from 'next/font/google';

export const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
  // not preloaded: on a phone it would compete with the largest picture for the first bytes (M15)
  preload: false,
});
