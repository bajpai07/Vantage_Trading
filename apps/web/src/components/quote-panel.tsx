import type { ReactNode } from 'react';
import type { InstrumentItem, MarketStatusResponse, QuoteItem } from '@vantage/contracts';
import { formatUtc } from '../lib/format';
import { ageText, marketLine } from '../lib/market';
import { DASH, formatPrice } from '../lib/money';
import { changeView } from '../lib/change';
import { ChangeCell } from './change-cell';
import { FlashPrice } from './flash-price';
import { FreshnessBadge } from './freshness-badge';
import { StatsRow } from './stats-row';
import { Alert } from './ui';

/** One labelled figure of the instrument header (exact strings from the API). */
function Stat({ label, value, id }: { label: string; value: string | undefined; id?: string }) {
  return (
    <span className="term-stat">
      <i>{label}</i>
      <span className="num text-text-0" data-testid={id}>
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
 * The instrument header (M13 mock): symbol, big last price, day change, bid, ask, spread and, for a market that trades
 * around the clock, the 24 hour high and low. Every number is the exact string the API sent (spread and change are
 * computed by the server). A quote that is not live says what it is; no quote at all shows dashes, never a price.
 */
export function QuotePanel(props: {
  instrument: InstrumentItem;
  quote: QuoteItem;
  market: MarketStatusResponse | null;
  refreshFailed: boolean;
  dayRange: { readonly high: string; readonly low: string } | null;
  /** The instrument's symbol, name and controls. */
  identity?: ReactNode;
  /** The instrument status badge, on the freshness line. */
  status?: ReactNode;
}) {
  const { instrument, quote, market, refreshFailed, identity, dayRange } = props;
  const line = marketLine(instrument.exchange, market);
  const hasPrice = quote.bid !== undefined && quote.ask !== undefined;
  const change = changeView(quote);
  return (
    <section
      aria-labelledby="quote-title"
      data-testid="quote-panel"
      data-freshness={quote.freshness}
      className="border-b border-line-soft px-3 py-1.5"
    >
      <h2 id="quote-title" className="sr-only">
        Quote
      </h2>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1.5">
        {identity}
        <span>
          <FlashPrice
            value={quote.last}
            testId="quote-last"
            className="num inline-block text-[24px] font-semibold leading-7"
            text={quote.last === undefined ? DASH : formatPrice(quote.last)}
          />
          {quote.last === undefined ? <span className="sr-only">no price</span> : null}
        </span>
        <span className="term-stat">
          <i>
            CHG{' '}
            <span data-testid="quote-change-basis">
              {change.basisLabel ?? (hasPrice ? 'no prior close yet' : '')}
            </span>
          </i>
          <span className="num" data-testid="quote-change-card">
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
        </span>
        <StatsRow>
          <Stat label="BID" value={quote.bid} id="quote-bid" />
          <Stat label="ASK" value={quote.ask} id="quote-ask" />
          <Stat label="24H HIGH" value={dayRange?.high} id="quote-high" />
          <Stat label="24H LOW" value={dayRange?.low} id="quote-low" />
        </StatsRow>
      </div>
      <p className="term-fresh mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[length:var(--fs-label)] text-text-2">
        {props.status}
        <FreshnessBadge compact state={quote.freshness} source={quote.source} asOf={quote.asOf} />
        <span>
          Spread{' '}
          <span className="num text-text-1" data-testid="quote-spread">
            {quote.spread === undefined ? DASH : formatPrice(quote.spread)}
          </span>
        </span>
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
      {refreshFailed ? (
        <div className="mt-1" data-testid="quote-refresh-failed">
          <Alert kind="error">
            Could not refresh the price. The figures above are the last ones received (
            {ageText(quote.ageSeconds)}) and may be out of date.
          </Alert>
        </div>
      ) : null}
      {!hasPrice ? (
        <p
          className="mt-1 text-[length:var(--fs-body)] text-text-1"
          data-testid="quote-unavailable"
        >
          There is no usable price for this instrument right now, so it cannot be traded.
        </p>
      ) : null}
    </section>
  );
}
