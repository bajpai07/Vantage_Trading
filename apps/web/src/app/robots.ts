import type { MetadataRoute } from 'next';
import { getWebConfig } from '../lib/config';

// D-119: read at request time (the flag is an environment variable of the running server, not of the build)
export const dynamic = 'force-dynamic';

/** The rules for a given setting (a pure function, unit tested). */
export function robotsRules(allowIndexing: boolean): MetadataRoute.Robots {
  return allowIndexing
    ? { rules: { userAgent: '*', allow: '/', disallow: '/api/' } }
    : { rules: { userAgent: '*', disallow: '/' } };
}

/** A private demo: robots.txt disallows everything unless ALLOW_INDEXING=on. */
export default function robots(): MetadataRoute.Robots {
  return robotsRules(getWebConfig().allowIndexing);
}
