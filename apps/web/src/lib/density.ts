// Display density: "comfortable" or "compact" (the mock's sizes). A choice the user made is kept in a cookie, which the
// server reads so the first paint is already right. Without a choice, a window under 800 px high is compact: that is
// plain CSS (app/globals.css), with the same query as AUTO_COMPACT_QUERY. No script runs before the paint.
export type Density = 'comfortable' | 'compact';
export const DENSITY_COOKIE = 'vantage_density';
/** Where the choice was kept before the cookie; still read once, then moved over. */
export const DENSITY_KEY = 'vantage.density.v1';
/** Not on phones: their sizes and touch targets are their own, and they have no switch. */
export const AUTO_COMPACT_QUERY = '(min-width: 768px) and (max-height: 799px)';

export const parseDensity = (value: string | null | undefined): Density | null =>
  value === 'compact' || value === 'comfortable' ? value : null;

/** The saved choice from a `document.cookie` string, or null. */
export function densityFromCookies(cookies: string): Density | null {
  for (const part of cookies.split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === DENSITY_COOKIE) return parseDensity(value);
  }
  return null;
}

/** The cookie to set. null removes the choice. It holds one of two words, nothing about the user. */
export function densityCookie(density: Density | null, secure: boolean): string {
  const age = density === null ? '0' : '31536000';
  return `${DENSITY_COOKIE}=${density ?? ''}; Path=/; Max-Age=${age}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

export function loadLegacyDensity(
  storage: { getItem(k: string): string | null } | null,
): Density | null {
  try {
    return parseDensity(storage?.getItem(DENSITY_KEY));
  } catch {
    return null;
  }
}
