'use client';
// "Add sample activity" (M11 T5, D-118): the small order set of `demo:seed`, placed through the NORMAL order API with the user's own
// session, so the demo opens with positions, a reserved amount and open orders. No database write, no backdating: the orders are
// real, with real timestamps, and every figure is a STRING taken from the server (the market orders use the quote's own bid or ask;
// the two resting limit prices are levels of the server's simulated ladder), so the browser does no arithmetic on money.
//
// Safety: nothing is placed unless the checks pass (no orders yet, a fresh BTC-USD quote and ladder); the idempotency keys derive from
// ONE run id per account, so a repeat can only replay the same orders; the first rejection or failure stops the run and says so.
import {
  DepthResponse,
  ListOrdersResponse,
  OrderResponse,
  QuotesResponse,
} from '@vantage/contracts';
import type { QuoteItem } from '@vantage/contracts';
import { clientGet, clientRequest } from './client-api';
import { describeFailure } from './errors';
import { rejectMessage } from './reject-copy';
import { referencePriceFor } from './ticket';

export type SampleStepState = 'pending' | 'running' | 'filled' | 'resting' | 'rejected' | 'failed';

export interface SampleStepView {
  readonly id: string;
  readonly label: string;
  readonly state: SampleStepState;
  readonly detail: string | null;
}

export interface SampleOutcome {
  /** done: every step placed; refused: nothing was placed (a check failed); stopped: a step was rejected or failed. */
  readonly kind: 'done' | 'refused' | 'stopped';
  readonly message: string;
  readonly steps: readonly SampleStepView[];
  /** How many orders now exist because of this run. */
  readonly placed: number;
}

interface PlannedStep {
  readonly id: string;
  readonly label: string;
  readonly body: (ctx: Context) => Record<string, string>;
}

interface Context {
  readonly btc: QuoteItem;
  readonly stock: QuoteItem | null;
  readonly bidLadder: readonly string[];
  readonly askLadder: readonly string[];
}

const USABLE = new Set(['REAL_TIME', 'DELAYED']);
const usable = (q: QuoteItem | undefined): q is QuoteItem =>
  q !== undefined && q.known && USABLE.has(q.freshness);

/** The browser-storage flag that says this account's sample activity was created (a label, never a secret). */
export const sampleFlagKey = (accountId: string): string => `vantage.sample.v1:${accountId}`;

/** One key per step, derived from one run id per account: a repeat replays the same orders and never adds new ones. */
export const sampleKey = (accountId: string, stepId: string): string =>
  `sample:${accountId}:${stepId}`;

const STOCK = 'AAPL';
const CRYPTO = 'BTC-USD';

const market = (
  symbol: string,
  side: 'BUY' | 'SELL',
  qty: string,
  q: QuoteItem,
): Record<string, string> => ({
  symbol,
  side,
  type: 'MARKET',
  qty,
  referencePrice: referencePriceFor(side, q) ?? '',
});

function plan(stockOpen: boolean): PlannedStep[] {
  const steps: PlannedStep[] = [];
  if (stockOpen) {
    steps.push({
      id: 'stock-buy',
      label: `Buy 5 ${STOCK} at market`,
      body: (c) => market(STOCK, 'BUY', '5', c.stock as QuoteItem),
    });
  }
  steps.push(
    {
      id: 'btc-buy',
      label: `Buy 0.01 ${CRYPTO} at market (a fractional crypto order)`,
      body: (c) => market(CRYPTO, 'BUY', '0.01', c.btc),
    },
    {
      id: 'btc-sell',
      label: `Sell 0.004 ${CRYPTO} at market (a partial exit)`,
      body: (c) => market(CRYPTO, 'SELL', '0.004', c.btc),
    },
    {
      id: 'btc-limit-buy',
      label: `Place a limit buy of 0.005 ${CRYPTO} below the market (it rests)`,
      body: (c) => ({
        symbol: CRYPTO,
        side: 'BUY',
        type: 'LIMIT',
        qty: '0.005',
        // the tenth level of the server's bid ladder: below the market, on the price grid
        limitPrice: c.bidLadder[c.bidLadder.length > 9 ? 9 : c.bidLadder.length - 1] ?? '',
        tif: 'GTC',
      }),
    },
    {
      id: 'btc-limit-sell',
      label: `Place a limit sell of 0.004 ${CRYPTO} above your cost (it rests)`,
      body: (c) => ({
        symbol: CRYPTO,
        side: 'SELL',
        type: 'LIMIT',
        qty: '0.004',
        // the top level of the server's ask ladder: above the market and above the cost of the buy
        limitPrice: c.askLadder[c.askLadder.length - 1] ?? '',
        tif: 'GTC',
      }),
    },
  );
  return steps;
}

const refused = (message: string): SampleOutcome => ({
  kind: 'refused',
  message,
  steps: [],
  placed: 0,
});

export async function runSampleActivity(
  accountId: string,
  onSteps: (steps: readonly SampleStepView[]) => void,
): Promise<SampleOutcome> {
  // 1. only a fresh account: any existing order means the sample set is not offered (a second click is a clear no-op)
  const existing = await clientGet('/v1/orders?limit=1', ListOrdersResponse);
  if (!existing.ok) return refused(describeFailure(existing, 'load').message);
  if (existing.data.orders.length > 0) {
    return refused('This account already has orders, so no sample activity was added.');
  }
  // 2. a usable price for the crypto pair and its ladder; nothing is placed otherwise
  const quotes = await clientGet(`/v1/quotes?symbols=${STOCK},${CRYPTO}`, QuotesResponse);
  if (!quotes.ok) return refused(describeFailure(quotes, 'load').message);
  const btc = quotes.data.quotes.find((q) => q.symbol === CRYPTO);
  const stock = quotes.data.quotes.find((q) => q.symbol === STOCK);
  if (!usable(btc)) {
    return refused(
      `The ${CRYPTO} price is not fresh enough to trade on right now, so nothing was placed. Try again in a moment.`,
    );
  }
  const depth = await clientGet(`/v1/market/depth?symbol=${CRYPTO}&levels=15`, DepthResponse);
  if (!depth.ok || depth.data.levels === null) {
    return refused(
      `The ${CRYPTO} order book is not available right now, so nothing was placed. Try again in a moment.`,
    );
  }
  const stockOpen = usable(stock);
  const ctx: Context = {
    btc,
    stock: stockOpen ? stock : null,
    bidLadder: depth.data.levels.bids.map((l) => l.price),
    askLadder: depth.data.levels.asks.map((l) => l.price),
  };

  // 3. place the steps in order, one request each; the first rejection or failure stops the run
  const planned = plan(stockOpen);
  let steps: SampleStepView[] = planned.map((p) => ({
    id: p.id,
    label: p.label,
    state: 'pending',
    detail: null,
  }));
  onSteps(steps);
  const set = (id: string, state: SampleStepState, detail: string | null): void => {
    steps = steps.map((s) => (s.id === id ? { ...s, state, detail } : s));
    onSteps(steps);
  };
  let placed = 0;
  for (const p of planned) {
    set(p.id, 'running', null);
    const r = await clientRequest('POST', '/v1/orders', OrderResponse, {
      body: p.body(ctx),
      headers: { 'Idempotency-Key': sampleKey(accountId, p.id) },
    });
    if (!r.ok) {
      const f = describeFailure(r, 'load');
      set(p.id, 'failed', f.message);
      return { kind: 'stopped', message: `Stopped at "${p.label}": ${f.message}`, steps, placed };
    }
    placed += 1;
    if (r.data.status === 'REJECTED') {
      const why = rejectMessage(r.data.rejectCode);
      set(p.id, 'rejected', why);
      return {
        kind: 'stopped',
        message: `Stopped at "${p.label}": ${why} The orders placed before it are real orders in this account.`,
        steps,
        placed,
      };
    }
    set(
      p.id,
      r.data.status === 'FILLED' ? 'filled' : 'resting',
      r.data.status === 'FILLED' ? 'Filled' : 'Resting until filled, cancelled or expired',
    );
  }
  return {
    kind: 'done',
    message: 'Sample activity created. These are real orders in this demo account.',
    steps,
    placed,
  };
}
