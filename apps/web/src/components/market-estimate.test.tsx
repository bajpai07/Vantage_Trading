// M13 golden: BUY 0.001 BTC-USD at ask 90,010.00 shows fill 90,055.01, fee 0.09005501 and total 90.14506501 exactly as
// the preview sends them (the server proves that total against the executed order, D-128).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { OrderPreviewResponse } from '@vantage/contracts';
import { MarketEstimate } from './market-estimate';

const est = {
  estimatedPrice: '90055.01',
  estimatedNotional: '90.05501',
  estimatedFee: '0.09005501',
  estimatedTotal: '90.14506501',
  estimatedProceeds: null,
  estimatedCashAfter: '9909.85493499',
  quote: { bid: '89990.00', ask: '90010.00' },
} as OrderPreviewResponse;

const text = (id: string, html: string): string | undefined =>
  new RegExp(`data-testid="${id}">([^<]*)<`).exec(html)?.[1];

describe('MarketEstimate', () => {
  it('shows the golden figures digit for digit', () => {
    const html = renderToStaticMarkup(<MarketEstimate est={est} side="BUY" />);
    expect(text('estimate-ref', html)).toBe('90,010.00');
    expect(text('estimate-price', html)).toBe('90,055.01');
    expect(text('estimate-notional', html)).toBe('90.05501');
    expect(text('estimate-fee', html)).toBe('0.09005501');
    expect(text('estimate-total', html)).toBe('90.14506501');
  });
  it('shows a dash, never a number of its own, when the server sends no total', () => {
    const html = renderToStaticMarkup(
      <MarketEstimate est={{ ...est, estimatedTotal: null }} side="BUY" />,
    );
    expect(text('estimate-total', html)).toBe('—');
  });
});
