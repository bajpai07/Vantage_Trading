// D-119: the share image, the favicon and the theme colour are committed, small, and agree with the design tokens.
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const web = join(import.meta.dirname, '..', '..');
const tokens = readFileSync(join(web, 'src', 'styles', 'tokens.css'), 'utf8');
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(tokens);
  if (m?.[1] === undefined) throw new Error(`token ${name}`);
  return m[1].toLowerCase();
};

describe('the share image (public/og-image.png)', () => {
  const file = join(web, 'public', 'og-image.png');
  const bytes = readFileSync(file);

  it('is a PNG of exactly 1200 x 630 pixels', () => {
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(bytes.readUInt32BE(16)).toBe(1200); // IHDR width
    expect(bytes.readUInt32BE(20)).toBe(630); // IHDR height
  });

  it('is under 300 KB (control: it is not an empty file)', () => {
    const size = statSync(file).size;
    expect(size).toBeGreaterThan(20_000);
    expect(size).toBeLessThan(300 * 1024);
  });
});

describe('the favicon and the theme colour use the design tokens', () => {
  it('icon.svg is the V mark: the brand gradient tile and a white V, from the tokens', () => {
    const svg = readFileSync(join(web, 'src', 'app', 'icon.svg'), 'utf8').toLowerCase();
    expect(svg).toContain(token('mark-hi'));
    expect(svg).toContain(token('mark-lo'));
    expect(svg).toContain(token('white'));
    // the only url() is the gradient defined inside the file itself
    expect(svg.replaceAll('url(#m)', '')).not.toMatch(/href=|<image|url\(|<script/);
  });

  it('theme-color.json equals the --bg-0 token (the metadata API needs a literal)', () => {
    const theme = JSON.parse(
      readFileSync(join(web, 'src', 'styles', 'theme-color.json'), 'utf8'),
    ) as {
      themeColor: string;
    };
    expect(theme.themeColor.toLowerCase()).toBe(token('bg-0'));
  });
});
