import type { ReactNode } from 'react';
import type { InstrumentItem, MarketStatusResponse, QuoteItem } from '@vantage/contracts';
import { formatUtc } from '../lib/format';
import { ageText, marketLine } from '../lib/market';
import { DASH, formatPrice } from '../lib/money';
import { changeView } from '../lib/change';
import { ChangeCell } from './change-cell';
import { FlashPrice } from './flash-price';
import { FreshnessBadge } from './freshness-badge';
import { Alert } from './ui';

/** One labelled figure of the bid / ask / spread line (exact strings from the API). */
function Figure({ label, value, id }: { label: string; value: string | undefined; id: string }) {
  return (
    <span>
      {label}{' '}
      <span className="num text-text-2" data-testid={id}>
        {value === undefined ? (
          <>
            {DASH}
            <span className="sr-only">no price</span>
          </>
        ) : (
          formatPrice(value)
        )}
      </span>
    </span>
  );
}

/**
 * The instrument header (M12 mock): the name on the left with the freshness line under it, the big last price on the right
 * with the day change and bid / ask / spread. Every number is the exact string the API sent (the spread and the change are
 * computed by the server). A quote that is not live says what it is; no quote at all shows dashes, never a price.
 */
export function QuotePanel(props: {
  instrument: InstrumentItem;
  quote: QuoteItem;
  market: MarketStatusResponse | null;
  refreshFailed: boolean;
  /** The instrument's avatar, name and chips. */
  identity?: ReactNode;
}) {
  const { instrument, quote, market, refreshFailed, identity } = props;
  const line = marketLine(instrument.exchange, market);
  const hasPrice = quote.bid !== undefined && quote.ask !== undefined;
  const change = changeView(quote);
  const tone =
    change.direction === 'up' ? 'pill-gain' : change.direction === 'down' ? 'pill-loss' : '';
  return (
    <section
      aria-labelledby="quote-title"
      data-testid="quote-panel"
      data-freshness={quote.freshness}
      className="grid grid-cols-1 items-start gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      <h2 id="quote-title" className="sr-only">
        Quote
      </h2>
      <div className="min-w-0">
        {identity}
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-text-3">
          <FreshnessBadge state={quote.freshness} source={quote.source} asOf={quote.asOf} />
          <span data-testid="quote-badge-detail" className="num">
            · {quote.source}
            {quote.asOf === null ? '' : ` · ${ageText(quote.ageSeconds)}`}
          </span>
          <span data-testid="market-line" data-market-state={line.state}>
            {line.text}
          </span>
          {quote.entitlement === 'DELAYED' ? (
            <span>Delayed by {String(Math.round(quote.delaySeconds / 60))} min</span>
          ) : null}
        </p>
        {/* the full source line, for assistive technology; sighted users have it in the badge and its tooltip */}
        <p className="sr-only">
          Source: {quote.source}.{' '}
          <span data-testid="quote-as-of">
            {quote.asOf === null ? (
              'No quote available'
            ) : (
              <>
                As of {formatUtc(quote.asOf)} (
                <span data-testid="quote-age">{ageText(quote.ageSeconds)}</span>)
              </>
            )}
          </span>
        </p>
      </div>
      <div className="sm:text-right">
        <FlashPrice
          value={quote.last}
          testId="quote-last"
          className="num inline-block text-[34px] max-sm:-ml-3 font-semibold leading-10 tracking-[-0.025em] md:text-[38px]"
          text={quote.last === undefined ? DASH : formatPrice(quote.last)}
        />
        {quote.last === undefined ? <span className="sr-only">no price</span> : null}
        <div className="mt-1 flex flex-wrap items-center gap-2 sm:justify-end">
          <span className={`pill num ${hasPrice ? tone : ''}`} data-testid="quote-change-card">
            {hasPrice ? (
              <ChangeCell
                change={quote.change}
                changePct={quote.changePct}
                changeBasis={quote.changeBasis}
                testId="quote-change"
              />
            ) : (
              <span data-testid="quote-change" data-direction="none">
                —<span className="sr-only">no price</span>
              </span>
            )}
          </span>
          <span className="text-[11px] text-text-3" data-testid="quote-change-basis">
            {change.basisLabel ?? (hasPrice ? 'no prior close yet' : '')}
          </span>
        </div>
        <p className="num mt-2 flex flex-wrap gap-x-3 text-[11px] text-text-3 sm:justify-end">
          <Figure label="Bid" value={quote.bid} id="quote-bid" />
          <Figure label="Ask" value={quote.ask} id="quote-ask" />
          <Figure label="Spread" value={quote.spread} id="quote-spread" />
        </p>
      </div>
      {refreshFailed ? (
        <div className="col-span-full" data-testid="quote-refresh-failed">
          <Alert kind="error">
            Could not refresh the price. The figures above are the last ones received (
            {ageText(quote.ageSeconds)}) and may be out of date.
          </Alert>
        </div>
      ) : null}
      {!hasPrice ? (
        <p className="col-span-full text-[13px] text-text-1" data-testid="quote-unavailable">
          There is no usable price for this instrument right now, so it cannot be traded.
        </p>
      ) : null}
    </section>
  );
}
