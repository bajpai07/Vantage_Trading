import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AUTO_COMPACT_QUERY,
  DENSITY_KEY,
  densityCookie,
  densityFromCookies,
  loadLegacyDensity,
  parseDensity,
} from './density';

describe('density', () => {
  it('the automatic sizes in the CSS are the chosen compact sizes, under the same query', () => {
    const css = readFileSync(join(import.meta.dirname, '..', 'app', 'globals.css'), 'utf8')
      .replaceAll('\r\n', '\n')
      .replace(/\n\s+/g, '\n');
    const sizes = /html\[data-density='compact'\] \{\n([^}]*)\}/.exec(css)?.[1];
    expect(sizes).toContain('--fs-body');
    expect(css).toContain(
      `@media ${AUTO_COMPACT_QUERY} {\nhtml:not([data-density]) {\n${sizes ?? ''}}`,
    );
  });
  it('knows two values; anything else is no choice', () => {
    expect(parseDensity('compact')).toBe('compact');
    expect(parseDensity('comfortable')).toBe('comfortable');
    expect(parseDensity('huge')).toBeNull();
    expect(parseDensity(undefined)).toBeNull();
  });
  it('reads the choice from a cookie string', () => {
    expect(densityFromCookies('a=1; vantage_density=compact; b=2')).toBe('compact');
    expect(densityFromCookies('xvantage_density=compact')).toBeNull();
    expect(densityFromCookies('')).toBeNull();
  });
  it('writes a Lax cookie, Secure on https, and removes it for no choice', () => {
    expect(densityCookie('compact', false)).toBe(
      'vantage_density=compact; Path=/; Max-Age=31536000; SameSite=Lax',
    );
    expect(densityCookie('comfortable', true)).toContain('; Secure');
    expect(densityCookie(null, false)).toContain('Max-Age=0');
  });
  it('reads the older localStorage choice, also when storage is blocked', () => {
    expect(loadLegacyDensity({ getItem: (k) => (k === DENSITY_KEY ? 'compact' : null) })).toBe(
      'compact',
    );
    expect(
      loadLegacyDensity({
        getItem: () => {
          throw new Error('SecurityError');
        },
      }),
    ).toBeNull();
    expect(loadLegacyDensity(null)).toBeNull();
  });
});
