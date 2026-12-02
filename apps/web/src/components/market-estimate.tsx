// The estimate of a MARKET order (M13 mock): reference quote, estimated fill (QBX-1), cost, fee and, for a buy, the
// estimated total. Every figure is a string of POST /v1/orders/preview; the total comes from the same posting recipe the
// real order uses (D-128). Nothing is added or multiplied here.
import type { OrderPreviewResponse } from '@vantage/contracts';
import { DASH, formatMoney, formatPrice } from '../lib/money';

export function MarketEstimate({ est, side }: { est: OrderPreviewResponse; side: 'BUY' | 'SELL' }) {
  const ref = side === 'BUY' ? est.quote.ask : est.quote.bid;
  return (
    <dl className="num grid grid-cols-[auto_1fr] [&>dt]:pr-4">
      <dt className="text-text-2">Ref. {side === 'BUY' ? 'ask' : 'bid'}</dt>
      <dd className="text-right text-text-0" data-testid="estimate-ref">
        {ref === null || ref === undefined ? DASH : formatPrice(ref)}
      </dd>
      <dt className="text-text-2">Est. fill (QBX-1)</dt>
      <dd className="text-right text-text-0" data-testid="estimate-price">
        {est.estimatedPrice === null ? DASH : formatPrice(est.estimatedPrice)}
      </dd>
      <dt className="text-text-2">{side === 'BUY' ? 'Est. cost' : 'Est. value'}</dt>
      <dd className="text-right text-text-0" data-testid="estimate-notional">
        {formatMoney(est.estimatedNotional)}
      </dd>
      <dt className="text-text-2">Fee</dt>
      <dd className="text-right text-text-0" data-testid="estimate-fee">
        {formatMoney(est.estimatedFee)}
      </dd>
      {side === 'BUY' ? (
        <>
          <dt className="text-accent">Est. total</dt>
          <dd className="text-right text-accent" data-testid="estimate-total">
            {formatMoney(est.estimatedTotal)}
          </dd>
        </>
      ) : (
        <>
          <dt className="text-accent">Est. proceeds</dt>
          <dd className="text-right text-accent" data-testid="estimate-proceeds">
            {formatMoney(est.estimatedProceeds)}
          </dd>
        </>
      )}
      <dt className="text-text-2">Cash after</dt>
      <dd className="text-right text-text-2" data-testid="estimate-cash-after">
        {formatMoney(est.estimatedCashAfter)}
      </dd>
    </dl>
  );
}
