import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import './globals.css';
import { plexCondensed, plexMono } from './fonts';
import { FeedBanner } from '../components/feed-banner';
import { getFeedInfo } from '../lib/feed';
import theme from '../styles/theme-color.json';
import { DENSITY_COOKIE, parseDensity } from '../lib/density';

const TITLE = 'VANTAGE';
const DESCRIPTION =
  'A virtual-money trading simulator with simulated prices: market and limit orders, an exact ledger, a charting terminal. Not a brokerage.';

/**
 * The address of this site as the visitor reached it, so the share image is an absolute URL on every host (a link preview cannot
 * resolve a relative one). Only a plain host name is accepted; anything else falls back to the local address.
 */
async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const proto = h.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  return /^[a-z0-9.-]+(:[0-9]{1,5})?$/i.test(host) ? `${proto}://${host}` : 'http://localhost:3000';
}

// D-119: description, Open Graph and Twitter-card tags with a committed 1200 x 630 image (a real screenshot of the terminal with
// the simulated-data banner visible). No tracking and no third-party request: the image is served from this origin.
export async function generateMetadata(): Promise<Metadata> {
  const origin = await siteOrigin();
  const image = {
    url: `${origin}/og-image.png`,
    width: 1200,
    height: 630,
    alt: 'The VANTAGE trading terminal with the simulated market data banner',
  };
  return {
    title: { default: TITLE, template: `%s · ${TITLE}` },
    description: DESCRIPTION,
    openGraph: {
      type: 'website',
      siteName: TITLE,
      title: TITLE,
      description: DESCRIPTION,
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: TITLE,
      description: DESCRIPTION,
      images: [image.url],
    },
  };
}
// M9b (D-109): the page fills the whole phone screen (safe-area insets are used by the fixed bars); pinch-zoom stays allowed
export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: theme.themeColor,
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

// Every page depends on the session and on the live data source, and the CSP nonce is per request.
export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const feed = await getFeedInfo();
  // the saved density is on the first paint; without one the CSS decides by the window's height
  const density = parseDensity((await cookies()).get(DENSITY_COOKIE)?.value);
  return (
    <html
      lang="en"
      data-density={density ?? undefined}
      className={`${plexMono.variable} ${plexCondensed.variable}`}
    >
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <FeedBanner feed={feed} />
        {children}
      </body>
    </html>
  );
}
