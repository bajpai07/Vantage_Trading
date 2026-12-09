// M12 (D-120): the public landing page may only state what docs/FACTS.md states. This fails when the two drift.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LANDING_FACTS } from './landing-facts';

const here = dirname(fileURLToPath(import.meta.url));
const read = (...p: string[]): string => readFileSync(join(here, ...p), 'utf8');
const facts = read('..', '..', '..', '..', 'docs', 'FACTS.md');
const row = (layer: string): string =>
  facts.split('\n').find((l) => new RegExp(`^\\| ${layer}\\s+\\|`).test(l)) ?? '';

describe('the stats strip matches docs/FACTS.md', () => {
  it('unit tests', () => {
    expect(row('Unit')).toContain(`**${LANDING_FACTS.unitTests} tests**`);
  });
  it('integration tests', () => {
    expect(row('Integration')).toContain(`**${LANDING_FACTS.integrationTests} passed`);
  });
  it('end-to-end tests', () => {
    expect(row('End to end')).toContain(`**${LANDING_FACTS.e2eTests} passed**`);
  });
  it('starting cash and exact decimals', () => {
    expect(facts).toContain(`${LANDING_FACTS.startingCash} of virtual money`);
    expect(LANDING_FACTS.decimals).toBe('8 dp');
    expect(facts).toContain('integers of 1e-8');
  });
  it('no real orders', () => {
    expect(LANDING_FACTS.realOrders).toBe('0');
    expect(facts).toContain('nothing is a real order');
  });
  it('control: a figure that FACTS does not state is not found', () => {
    expect(row('Unit')).not.toContain('**9,999 tests**');
  });
});

describe('the landing page keeps to plain claims', () => {
  const page = read('..', 'components', 'landing.tsx') + read('..', 'components', 'faq.tsx');
  it('has no marketing language and no real-market claim', () => {
    expect(page).not.toMatch(
      /\b(powerful|blazing|seamless|robust|cutting-edge|world-class|best-in-class|revolutionary|state-of-the-art|enterprise-grade|production-ready|battle-tested|production-grade|real-time exchange|bank-level|real market data|audited)\b/i,
    );
  });
  it('states the concurrency results FACTS records', () => {
    for (const claim of ['1,000', '50 parallel']) {
      expect(page).toContain(claim);
      expect(facts).toContain(claim);
    }
  });
});
