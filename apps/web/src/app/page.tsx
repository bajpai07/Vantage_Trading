import type { Metadata } from 'next';
import { Landing } from '../components/landing';
import { getWebConfig } from '../lib/config';
import { getFeedInfo } from '../lib/feed';
import { allSimulated } from '../lib/feed-claims';

export const metadata: Metadata = {
  title: { absolute: 'VANTAGE · practise trading with virtual money' },
};

// D-120: the public home page. The proxy sends a signed-in user to the portfolio before this renders (D-66); the page
// itself holds no private data.
export default async function Home() {
  return (
    <Landing demo={getWebConfig().demoAccounts} simulated={allSimulated(await getFeedInfo())} />
  );
}
