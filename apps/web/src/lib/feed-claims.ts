// What a marketing line may say about prices (M12): "prices are simulated" only when the API says every active source is
// not a live one. If the feed cannot be read, nothing is claimed.
import type { FeedInfoResponse } from '@vantage/contracts';

export function allSimulated(feed: FeedInfoResponse | null): boolean {
  if (feed === null || !feed.enabled) return false;
  const active = feed.sources.filter((s) => s.status !== 'OFF');
  return active.length > 0 && active.every((s) => s.mode !== 'LIVE');
}
