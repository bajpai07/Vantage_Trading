// S2b: the chart's words about the user's trades. Server strings in, text out; nothing is calculated.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ExecutionItem, OrderResponse, PortfolioPosition } from '@vantage/contracts';
import { limitLines, padToTick, positionLine, toMarkers } from '../lib/trade-overlay';
import { FillList, PositionStrip } from './position-strip';

const position = {
  symbol: 'BTC-USD',
  qty: '0.0025',
  avgCost: '90055.01',
  marketValue: '224.99',
  unrealisedPnl: '-0.13',
  unrealisedPct: '-0.06',
  quote: { asOf: '2026-11-10T15:00:07.000Z' },
} as PortfolioPosition;

const text = (id: string, html: string): string =>
  (new RegExp(`data-testid="${id}">(.*?)</dd>`).exec(html)?.[1] ?? '').replace(/<[^>]*>/g, '');

describe('position line', () => {
  it('prints the server strings and takes its tone from the sign', () => {
    expect(positionLine(position)).toMatchObject({
      label: 'LONG 0.0025  P&L −0.13 (−0.06%)',
      tone: 'loss',
      price: '90055.01',
    });
    const up = { ...position, unrealisedPnl: '1.20', unrealisedPct: '0.53' };
    expect(positionLine(up)).toMatchObject({
      label: 'LONG 0.0025  P&L +1.20 (+0.53%)',
      tone: 'gain',
    });
    const flat = { ...position, unrealisedPnl: '0.00', unrealisedPct: '0.00' };
    expect(positionLine(flat).tone).toBe('flat');
    const unpriced = { ...position, unrealisedPnl: null, unrealisedPct: null };
    expect(positionLine(unpriced)).toMatchObject({ label: 'LONG 0.0025  P&L —', tone: 'none' });
  });
  it('shows the strip digit for digit, with the time of the mark', () => {
    const html = renderToStaticMarkup(
      <PositionStrip position={position} generatedAt="2026-11-10T15:00:09.000Z" />,
    );
    expect(text('strip-qty', html)).toBe('0.0025');
    expect(text('strip-avg', html)).toBe('90,055.01');
    expect(text('strip-value', html)).toBe('224.99');
    expect(text('strip-pnl', html)).toBe('−0.13 (−0.06%)');
    expect(text('strip-asof', html)).toContain('15:00:07');
  });
});

describe('orders and fills', () => {
  it('labels an open limit order and says what it holds back', () => {
    const buy = {
      id: 'o1',
      symbol: 'BTC-USD',
      side: 'BUY',
      status: 'ACCEPTED',
      qty: '0.0025',
      limitPrice: '89900',
      reservedUsd: '224.97',
    } as OrderResponse;
    expect(limitLines([buy], '0.01')).toEqual([
      expect.objectContaining({
        label: 'LIMIT BUY 0.0025 @ 89,900.00',
        detail: 'reserved $224.97',
      }),
    ]);
    expect(limitLines([{ ...buy, side: 'SELL' }], '0.01')[0]?.detail).toBe(
      'reserves 0.0025 BTC-USD',
    );
    expect(limitLines([{ ...buy, status: 'CANCELLED' }], '0.01')).toEqual([]);
  });
  it('pads a price to the tick and never cuts a digit', () => {
    expect(padToTick('89900', '0.01')).toBe('89900.00');
    expect(padToTick('89900.5', '0.01')).toBe('89900.50');
    expect(padToTick('0.123456', '0.0001')).toBe('0.123456');
    expect(padToTick('5', '1')).toBe('5');
  });
  it('gives every fill a marker label and a line of text for screen readers', () => {
    const fills = [
      {
        id: 'f1',
        side: 'BUY',
        qty: '0.001',
        price: '90055.01',
        executedAt: '2026-11-10T15:00:00.000Z',
      },
    ] as ExecutionItem[];
    expect(toMarkers(fills, '0.01')[0]?.label).toBe('0.001 @ 90,055.01');
    const html = renderToStaticMarkup(<FillList symbol="BTC-USD" fills={fills} tickSize="0.01" />);
    expect(html).toContain('BUY 0.001 @ 90,055.01');
  });
});
