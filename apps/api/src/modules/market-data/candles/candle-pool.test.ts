// D-117: the candle worker pool. Real worker threads running the real candle worker for the equality tests; small injected
// workers (an inline script) for the queue, timeout, crash and shutdown behaviour, so those are fast and deterministic.
import { Worker } from 'node:worker_threads';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { SIM_UNIVERSE, buildCandles, CANDLE_INTERVALS } from '@vantage/market-model';
import type { BuildCandlesInput, CandleInterval } from '@vantage/market-model';
import { NYSE_CALENDAR_2026_2027 } from '@vantage/market-model/testing';
import {
  CandleBusyError,
  CandleTimeoutError,
  CandleWorkerError,
  CandleWorkerPool,
} from './candle-pool.js';

const pools: CandleWorkerPool[] = [];
const make = (opts: ConstructorParameters<typeof CandleWorkerPool>[0]): CandleWorkerPool => {
  const p = new CandleWorkerPool(opts);
  pools.push(p);
  return p;
};
afterEach(async () => {
  await Promise.all(pools.splice(0).map((p) => p.close()));
});

const SEED = 'vantage-demo-1';
const sec = (iso: string): number => Date.parse(iso) / 1000;
const inst = (symbol: string) => {
  const c = SIM_UNIVERSE.find((x) => x.symbol === symbol);
  if (c === undefined) throw new Error(`no ${symbol}`);
  return c;
};
const input = (over: Partial<BuildCandlesInput> & { symbol?: string } = {}): BuildCandlesInput => {
  const { symbol = 'BTC-USD', ...rest } = over;
  const crypto = inst(symbol).assetClass === 'CRYPTO';
  return {
    seed: SEED,
    instrument: inst(symbol),
    interval: '1h',
    from: sec('2026-11-01T00:00:00Z'),
    to: sec('2026-11-10T00:00:00Z'),
    limit: 50,
    now: sec('2026-12-01T00:00:00Z'),
    sessions: crypto
      ? { kind: 'CONTINUOUS' }
      : { kind: 'CALENDAR', calendar: NYSE_CALENDAR_2026_2027 },
    gaps: !crypto,
    ...rest,
  };
};

// ---- small injected workers ------------------------------------------------------------------------------------------------
const script =
  (body: string): (() => Worker) =>
  () =>
    new Worker(
      `const { parentPort } = require('node:worker_threads');
     const ok = (m, extra) => parentPort.postMessage({ id: m.id, ok: true, result: { candles: [], truncated: false, evaluations: extra } });
     ${body}`,
      { eval: true },
    );
const echo = script(`parentPort.on('message', (m) => ok(m, m.input.tag));`);
const slow = (ms: number) =>
  script(`parentPort.on('message', (m) => setTimeout(() => ok(m, m.input.tag), ${String(ms)}));`);
const hang = script(`parentPort.on('message', () => {});`);
const crash = script(`parentPort.on('message', () => { throw new Error('boom'); });`);
const tagged = (tag: number): BuildCandlesInput =>
  ({ ...input(), tag }) as unknown as BuildCandlesInput;
const evals = async (p: CandleWorkerPool, tag: number): Promise<number> =>
  (await p.run(tagged(tag))).evaluations;

describe('byte-identical to the inline computation (the real candle worker)', () => {
  it('a property over random instruments, intervals and windows: the worker answer equals buildCandles to the byte', async () => {
    const pool = make({ size: 2, timeoutMs: 60_000 });
    const symbols = SIM_UNIVERSE.map((i) => i.symbol);
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...symbols),
        fc.constantFrom<CandleInterval>(...CANDLE_INTERVALS),
        fc.integer({ min: sec('2026-02-01T00:00:00Z'), max: sec('2026-11-15T00:00:00Z') }),
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 1, max: 30 }),
        async (symbol, interval, from, limit, days) => {
          const inp = input({
            symbol,
            interval,
            from,
            to: from + days * 86_400,
            limit,
            now: sec('2026-11-20T00:00:00Z'),
          });
          const viaWorker = await pool.run(inp);
          expect(JSON.stringify(viaWorker)).toBe(JSON.stringify(buildCandles(inp)));
        },
      ),
      { numRuns: 40 },
    );
  }, 180_000);

  it('golden: AAPL 5m at the open (NYSE) through the worker equals the hard-coded candles of the model tests', async () => {
    const pool = make({ size: 1 });
    const r = await pool.run(
      input({
        symbol: 'AAPL',
        interval: '5m',
        from: sec('2026-11-10T14:30:00Z'),
        to: sec('2026-11-10T14:40:00Z'),
        limit: 500,
        now: sec('2026-12-01T00:00:00Z'),
      }),
    );
    expect(r.candles).toEqual([
      {
        t: 1794321000,
        o: '187.81',
        h: '187.86',
        l: '187.64',
        c: '187.66',
        v: '5528',
        closed: true,
      },
      {
        t: 1794321300,
        o: '187.66',
        h: '187.66',
        l: '187.49',
        c: '187.62',
        v: '5564',
        closed: true,
      },
      {
        t: 1794321600,
        o: '187.62',
        h: '187.67',
        l: '187.41',
        c: '187.41',
        v: '5374',
        closed: true,
      },
    ]);
  });

  it('a maximum cold 1d request (the case that motivated D-117) is identical too', async () => {
    const pool = make({ size: 1, timeoutMs: 60_000 });
    const inp = input({
      interval: '1d',
      from: sec('2026-01-01T00:00:00Z'),
      to: sec('2026-11-20T00:00:00Z'),
      limit: 500,
      now: sec('2026-11-20T12:00:00Z'),
    });
    const viaWorker = await pool.run(inp);
    expect(viaWorker.candles.length).toBeGreaterThan(300);
    expect(JSON.stringify(viaWorker)).toBe(JSON.stringify(buildCandles(inp)));
  }, 120_000);

  it('a computation error in the worker fails that job and leaves the pool usable', async () => {
    const pool = make({ size: 1 });
    await expect(
      pool.run({ ...input(), instrument: undefined } as unknown as BuildCandlesInput),
    ).rejects.toBeInstanceOf(CandleWorkerError);
    expect((await pool.run(input())).candles.length).toBeGreaterThan(0); // control
  });
});

describe('the queue is bounded', () => {
  it('under the limit everything succeeds (control); one more than the limit is refused at once with CandleBusyError, and later work succeeds', async () => {
    const pool = make({ size: 1, queueMax: 2, createWorker: slow(150) });
    const under = [evals(pool, 1), evals(pool, 2), evals(pool, 3)]; // 1 running + 2 waiting = the limit
    expect(pool.running).toBe(1);
    expect(pool.queued).toBe(2);
    expect(await Promise.all(under)).toEqual([1, 2, 3]); // control: all of them complete, in order
    const filled = [evals(pool, 4), evals(pool, 5), evals(pool, 6)];
    await expect(evals(pool, 7)).rejects.toBeInstanceOf(CandleBusyError); // the 4th in flight
    expect(await Promise.all(filled)).toEqual([4, 5, 6]); // the refused job did not disturb the others
    expect(await evals(pool, 8)).toBe(8); // and the pool is usable again
  });

  it('jobs run in parallel up to the pool size', async () => {
    const pool = make({ size: 3, queueMax: 0, createWorker: slow(100) });
    // warm up: starting a worker thread takes time of its own, which is not what this test measures
    await Promise.all([evals(pool, 1), evals(pool, 2), evals(pool, 3)]);
    const t0 = Date.now();
    await Promise.all([evals(pool, 1), evals(pool, 2), evals(pool, 3)]);
    expect(Date.now() - t0).toBeLessThan(280); // three 100 ms jobs side by side, not 300 ms in a row
    expect(pool.workers).toBe(3);
  });
});

describe('timeout, crash and shutdown', () => {
  it('a stuck job is terminated after the timeout, fails with CandleTimeoutError, and the replacement worker serves the next job', async () => {
    let created = 0;
    const pool = make({
      size: 1,
      timeoutMs: 800,
      createWorker: () => {
        created += 1;
        return created === 1 ? hang() : echo();
      },
    });
    const first = pool.run(tagged(1));
    await expect(first).rejects.toBeInstanceOf(CandleTimeoutError);
    expect(created).toBe(2); // a fresh worker replaced the stuck one
    expect(pool.workers).toBe(1);
    expect(await evals(pool, 2)).toBe(2);
  });

  it('a queued job behind a stuck one still runs after the stuck worker is replaced', async () => {
    let created = 0;
    const pool = make({
      size: 1,
      timeoutMs: 800,
      createWorker: () => {
        created += 1;
        return created === 1 ? hang() : echo();
      },
    });
    const stuck = pool.run(tagged(1));
    const behind = evals(pool, 9);
    await expect(stuck).rejects.toBeInstanceOf(CandleTimeoutError);
    expect(await behind).toBe(9);
  });

  it('a crashed worker fails only its job with CandleWorkerError and is replaced automatically', async () => {
    let created = 0;
    const pool = make({
      size: 1,
      createWorker: () => {
        created += 1;
        return created === 1 ? crash() : echo();
      },
    });
    await expect(pool.run(tagged(1))).rejects.toBeInstanceOf(CandleWorkerError);
    expect(created).toBe(2);
    expect(await evals(pool, 2)).toBe(2);
  });

  it('close() terminates the workers, fails queued and running jobs, and a closed pool refuses new work', async () => {
    const pool = make({ size: 1, queueMax: 4, createWorker: hang, timeoutMs: 60_000 });
    const running = pool.run(tagged(1));
    const queued = pool.run(tagged(2));
    const outcomes = Promise.allSettled([running, queued]);
    await pool.close();
    const [a, b] = await outcomes;
    expect(a.status).toBe('rejected');
    expect(b.status).toBe('rejected');
    expect(pool.workers).toBe(0);
    await expect(pool.run(tagged(3))).rejects.toBeInstanceOf(CandleWorkerError);
    await pool.close(); // safe twice
  });

  it('an idle pool does not keep the process alive and closes quickly (graceful shutdown)', async () => {
    const pool = make({ size: 2, createWorker: echo });
    const t0 = Date.now();
    await pool.close();
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});
