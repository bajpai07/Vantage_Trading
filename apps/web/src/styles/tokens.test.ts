// Design-token guards (DESIGN_SYSTEM section 10): raw colours live in tokens.css only, and every text/background pair
// the app uses meets the contrast rule. These tests are about colour values, so they may use floating point.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const webRoot = join(here, '..', '..');
const repoRoot = join(webRoot, '..', '..');
const tokensCss = readFileSync(join(here, 'tokens.css'), 'utf8');

function token(name: string): string {
  const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(tokensCss);
  if (m?.[1] === undefined) throw new Error(`token --${name} is not a plain hex colour`);
  return m[1];
}
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// M15 (D-143): the Nandi mocks (docs/design/m15).
describe('tokens match the Nandi mocks and keep the contrast rules', () => {
  it.each([
    ['bg-0', '#080b0c'],
    ['bg-1', '#0f1715'],
    ['bg-2', '#131d1a'],
    ['bg-3', '#1a2622'],
    ['bg-4', '#4a5e56'],
    ['line', '#1a2622'],
    ['line-soft', '#131d1a'],
    ['gap', '#080b0c'],
    ['text-0', '#f3f6f4'],
    ['text-1', '#dde5e1'],
    ['text-2', '#b4c1bb'],
    ['text-3', '#94a39c'],
    ['accent', '#2be3a0'],
    ['brass', '#2be3a0'],
    ['btn-hi', '#3bf0ae'],
    ['btn-lo', '#12b981'],
    ['fkey', '#2be3a0'],
    ['up', '#2be3a0'],
    ['down', '#ff6b6b'],
    ['info', '#6fd3ff'],
    ['gain', '#2be3a0'],
    ['loss', '#ff6b6b'],
    ['buy', '#0b5d38'],
    ['sell', '#8f2a2a'],
  ])('--%s is %s', (name, hex) => {
    expect(token(name).toLowerCase()).toBe(hex);
  });
});

describe('contrast (text at least 4.5:1, UI components at least 3:1)', () => {
  const surfaces = ['bg-0', 'bg-1', 'bg-2', 'bg-3'] as const;
  const text = [
    'text-0',
    'text-1',
    'text-2',
    'accent',
    'accent-hi',
    'accent-text',
    'text-3',
    'up',
    'down',
    'down-text',
    'warn',
    'stale',
    'info',
  ] as const;

  const pairs = text.flatMap((t) => surfaces.map((s) => [t, s] as const));
  it.each(pairs)('%s on %s is at least 4.5:1', (t, s) => {
    expect(contrast(token(t), token(s))).toBeGreaterThanOrEqual(4.5);
  });

  it('the focus ring (accent) is at least 3:1 against every surface it sits on', () => {
    for (const s of surfaces) expect(contrast(token('accent'), token(s))).toBeGreaterThanOrEqual(3);
  });

  it('control: --text-3 is the floor: on the selected fill (--bg-4) it is not enough, so it is never used there', () => {
    expect(contrast(token('text-3'), token('bg-4'))).toBeLessThan(4.5);
  });

  it.each([
    ['ink', 'btn-lo'],
    ['ink', 'accent'],
    ['ink', 'fkey'],
    ['buy-ink', 'buy-hi'],
    ['buy-ink', 'buy-lo'],
    ['sell-ink', 'sell-hi'],
    ['sell-ink', 'sell-lo'],
    ['sim-fg', 'sim-bg'],
    ['ink', 'white'],
    ['accent', 'bar'],
    ['text-2', 'bar'],
    ['accent-hi', 'bg-0'],
  ])('button and bar text --%s on --%s is at least 4.5:1', (t, s) => {
    expect(contrast(token(t), token(s))).toBeGreaterThanOrEqual(4.5);
  });
});

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.next' || e.name.startsWith('.')) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...sourceFiles(p));
    else if (/\.(css|ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('raw colours live in tokens.css only', () => {
  const HEX = /#[0-9a-fA-F]{3,8}\b/;
  const RGB = /\brgba?\(|\bhsla?\(/;

  it('no other source file (components, pages, styles, helpers) contains a hex or rgb()/hsl() colour', () => {
    const offenders: string[] = [];
    for (const f of sourceFiles(join(webRoot, 'src'))) {
      const rel = relative(webRoot, f).replaceAll('\\', '/');
      if (rel === 'src/styles/tokens.css' || /\.test\.tsx?$/.test(rel)) continue;
      const body = readFileSync(f, 'utf8');
      if (HEX.test(body) || RGB.test(body)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  it('control: the detector does see a colour where there is one', () => {
    expect(HEX.test(tokensCss)).toBe(true);
    expect(RGB.test(tokensCss)).toBe(true);
  });
});

describe('the lint rule rejects raw hex in components (ESLint, the real config)', () => {
  const eslint = new ESLint({ cwd: repoRoot });
  const lint = async (code: string, file: string) => {
    const [r] = await eslint.lintText(code, { filePath: join(repoRoot, file) });
    return (r?.messages ?? []).filter((m) => m.severity === 2);
  };

  it('flags a hex colour in a string and in a template literal, in a component', async () => {
    expect(
      (await lint('export const a = "#ff0000";', 'apps/web/src/components/x.tsx')).length,
    ).toBeGreaterThan(0);
    expect(
      (await lint('export const a = `bg-[#abc]`;', 'apps/web/src/components/x.tsx')).length,
    ).toBeGreaterThan(0);
  });

  it('allows token classes and variables (control)', async () => {
    const code =
      'export const a = "bg-bg-1 text-text-0"; export const b = "var(--accent)"; export const c = "#main";';
    expect(await lint(code, 'apps/web/src/components/x.tsx')).toEqual([]);
  });
});

describe('M9b pairs: the phone action bar and sheet', () => {
  it.each([['buy'], ['sell']])('the action bar text (--text-0) on --%s is at least 4.5:1', (bg) => {
    expect(contrast(token('text-0'), token(bg))).toBeGreaterThanOrEqual(4.5);
  });
  it('the sheet (--bg-2) carries --text-1 and --text-0 text', () => {
    expect(contrast(token('text-0'), token('bg-2'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('text-1'), token('bg-2'))).toBeGreaterThanOrEqual(4.5);
  });
});
