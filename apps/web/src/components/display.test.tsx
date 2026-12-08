import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FreshnessState } from '@vantage/contracts';
import type { EquitySnapshot } from '@vantage/contracts';
import { EquityDetails, equitySummary } from './equity-details';
import { FreshnessBadge } from './freshness-badge';
import { Money, PnlCell } from './money';

const html = (node: React.ReactElement): string => renderToStaticMarkup(node);

describe('FreshnessBadge: every state, always a dot and a word', () => {
  it.each(FreshnessState.options)('%s renders its label and its state attribute', (state) => {
    const out = html(<FreshnessBadge state={state} />);
    expect(out).toContain(`data-state="${state}"`);
    expect(out).toContain('aria-hidden="true"'); // the dot is decoration; the word carries the meaning
  });

  it('shows the exact words (control)', () => {
    expect(html(<FreshnessBadge state="REAL_TIME" />)).toContain('SIM STREAM');
    expect(html(<FreshnessBadge state="DELAYED" />)).toContain('DELAYED');
    expect(html(<FreshnessBadge state="STALE" />)).toContain('STALE');
    expect(html(<FreshnessBadge state="CLOSED" />)).toContain('CLOSED');
    expect(html(<FreshnessBadge state="UNAVAILABLE" />)).toContain('UNAVAILABLE');
  });

  it('the tooltip names the source and the quote time in UTC when given', () => {
    const out = html(
      <FreshnessBadge state="DELAYED" source="FIXTURE" asOf="2026-11-10T14:45:00.000Z" />,
    );
    expect(out).toContain('Source: FIXTURE.');
    expect(out).toContain('Quote time: 2026-11-10 14:45:00 UTC.');
  });

  it('only a current stream is ever called SIM STREAM; STALE keeps its dotted underline (not colour alone)', () => {
    expect(html(<FreshnessBadge state="DELAYED" />)).not.toContain('SIM STREAM');
    expect(html(<FreshnessBadge state="STALE" />)).toContain('decoration-dotted');
  });
});

describe('Money and PnlCell show the API string, a sign, a glyph and a word', () => {
  it('Money formats by string and keeps the exact value on hover', () => {
    const out = html(<Money value="10049.60" exact="10049.60" />);
    expect(out).toContain('10,049.60');
    expect(out).toContain('title="Exact: 10049.60"');
  });

  it('a missing value is the dash with a screen-reader word, never 0', () => {
    const out = html(<Money value={null} />);
    expect(out).toContain('—');
    expect(out).toContain('not available');
    expect(out).not.toContain('0.00');
  });

  it('a gain has a plus, an up arrow and the word "gain"; a loss has a real minus, a down arrow and "loss"', () => {
    const up = html(<PnlCell value="49.60" exact="49.60" />);
    expect(up).toContain('▲');
    expect(up).toContain('+49.60');
    expect(up).toContain('(gain)');
    expect(up).toContain('data-direction="up"');
    const down = html(<PnlCell value="-5.17" />);
    expect(down).toContain('▼');
    expect(down).toContain('−5.17');
    expect(down).toContain('(loss)');
    expect(down).toContain('data-direction="down"');
  });

  it('zero has no sign and no arrow; null is the dash (controls)', () => {
    const zero = html(<PnlCell value="0.00" />);
    expect(zero).not.toMatch(/[▲▼+]/);
    expect(zero).toContain('data-direction="flat"');
    const none = html(<PnlCell value={null} />);
    expect(none).toContain('—');
    expect(none).toContain('data-direction="none"');
  });
});

const snap = (date: string, equity: string, valuedComplete = true): EquitySnapshot => ({
  date,
  cash: equity,
  positionsValue: '0.00',
  equity,
  valuedComplete,
  quoteAsOf: null,
  markSource: null,
  exact: { cash: equity, positionsValue: '0.00', equity },
});

describe('EquityDetails', () => {
  const two = [snap('2026-11-09', '10000.00'), snap('2026-11-10', '10049.60')];

  it('gives the chart a text summary and a data table with the figures as received', () => {
    expect(equitySummary(two)).toBe('Equity from 2026-11-09: 10,000.00 to 2026-11-10: 10,049.60');
    const out = html(<EquityDetails snapshots={two} />);
    expect(out).toContain('Open data table');
    expect(out).toContain('10,049.60');
    expect(out).toContain('Charts by TradingView');
  });

  it('says what a marked day means, in words (control: a complete series has no note)', () => {
    const out = html(
      <EquityDetails
        snapshots={[snap('2026-11-09', '10000.00'), snap('2026-11-10', '8099.60', false)]}
      />,
    );
    expect(out).toContain('data-complete="false"');
    expect(out).toContain('Marked days');
    expect(out).toContain('No: a position had no price');
    expect(html(<EquityDetails snapshots={two} />)).not.toContain('Marked days');
  });
});
