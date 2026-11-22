// A small pool of worker threads that computes candles off the event loop (D-117).
//
//  * the workers run the same pure `buildCandles` (candle-worker.ts); this file only moves inputs and results between threads
//  * bounded: at most `size` jobs run and at most `queueMax` wait; the next one is refused at once with CandleBusyError
//  * a per-job timeout terminates a stuck worker, replaces it, and fails only that job with CandleTimeoutError
//  * a worker that crashes (an uncaught error, an exit) fails only its job with CandleWorkerError and is replaced
//  * close() terminates every worker and fails what is still queued; a closed pool refuses new work
import { Worker } from 'node:worker_threads';
import type { BuildCandlesInput, BuildCandlesResult } from '@vantage/market-model';

/** The queue is full: the caller answers busy (429 with Retry-After) instead of growing without bound. */
export class CandleBusyError extends Error {
  constructor() {
    super('the candle queue is full');
    this.name = 'CandleBusyError';
  }
}

/** A job ran longer than the per-job timeout; its worker was terminated and replaced. */
export class CandleTimeoutError extends Error {
  constructor(ms: number) {
    super(`a candle job took longer than ${String(ms)} ms`);
    this.name = 'CandleTimeoutError';
  }
}

/** A worker crashed, exited, or reported an error while it had a job; the worker was replaced. */
export class CandleWorkerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CandleWorkerError';
  }
}

export const DEFAULT_QUEUE_MAX = 8;
export const DEFAULT_TIMEOUT_MS = 5000;

export interface CandlePoolOptions {
  /** Worker threads (at least 1; 0 means "no pool": the caller computes inline). */
  readonly size: number;
  /** Jobs that may wait while every worker is busy (default 8). */
  readonly queueMax?: number;
  /** Per-job timeout in milliseconds (default 5,000). */
  readonly timeoutMs?: number;
  /** Creates a worker (tests inject their own); the default starts the real candle worker. */
  readonly createWorker?: () => Worker;
}

interface Job {
  readonly id: number;
  readonly input: BuildCandlesInput;
  readonly resolve: (r: BuildCandlesResult) => void;
  readonly reject: (e: Error) => void;
}

interface Slot {
  readonly worker: Worker;
  job: Job | null;
  timer: NodeJS.Timeout | null;
  /** true once the worker was replaced or terminated: its late events are ignored. */
  dead: boolean;
}

type WorkerAnswer =
  | { readonly id: number; readonly ok: true; readonly result: BuildCandlesResult }
  | { readonly id: number; readonly ok: false; readonly message: string };

/**
 * The real worker. Compiled (dist) the sibling file is candle-worker.js. From source (the tests and the e2e API, which run the
 * TypeScript files through tsx) the worker is started from a one-line bootstrap that registers tsx inside the worker thread, with
 * the `source` export condition so that the workspace packages resolve to their source like in the main thread.
 */
export function createCandleWorker(): Worker {
  if (!import.meta.url.endsWith('.ts')) {
    return new Worker(new URL('./candle-worker.js', import.meta.url));
  }
  const entry = JSON.stringify(new URL('./candle-worker.ts', import.meta.url).href);
  return new Worker(
    `import('tsx/esm/api').then(({ register }) => { register(); return import(${entry}); }).catch((e) => { setImmediate(() => { throw e; }); });`,
    { eval: true, execArgv: ['--conditions=source'] },
  );
}

export class CandleWorkerPool {
  readonly #size: number;
  readonly #queueMax: number;
  readonly #timeoutMs: number;
  readonly #create: () => Worker;
  readonly #slots: Slot[] = [];
  readonly #queue: Job[] = [];
  #nextId = 1;
  #closed = false;

  constructor(opts: CandlePoolOptions) {
    if (!Number.isInteger(opts.size) || opts.size < 1)
      throw new Error('the pool needs at least 1 worker');
    this.#size = opts.size;
    this.#queueMax = opts.queueMax ?? DEFAULT_QUEUE_MAX;
    this.#timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#create = opts.createWorker ?? createCandleWorker;
    for (let i = 0; i < this.#size; i += 1) this.#slots.push(this.#spawn());
  }

  /** Workers currently alive (a test reads it after a crash or a timeout). */
  get workers(): number {
    return this.#slots.length;
  }

  /** Jobs waiting for a free worker. */
  get queued(): number {
    return this.#queue.length;
  }

  /** Jobs running right now. */
  get running(): number {
    return this.#slots.filter((s) => s.job !== null).length;
  }

  run(input: BuildCandlesInput): Promise<BuildCandlesResult> {
    if (this.#closed) return Promise.reject(new CandleWorkerError('the candle pool is closed'));
    return new Promise<BuildCandlesResult>((resolve, reject) => {
      const job: Job = { id: this.#nextId, input, resolve, reject };
      this.#nextId += 1;
      const idle = this.#slots.find((s) => s.job === null);
      if (idle !== undefined) {
        this.#dispatch(idle, job);
      } else if (this.#queue.length >= this.#queueMax) {
        reject(new CandleBusyError());
      } else {
        this.#queue.push(job);
      }
    });
  }

  /** Terminates every worker and fails what is still queued or running. Safe to call twice. */
  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    for (const job of this.#queue.splice(0))
      job.reject(new CandleWorkerError('the candle pool is closed'));
    const slots = this.#slots.splice(0);
    await Promise.all(
      slots.map(async (s) => {
        s.dead = true;
        if (s.timer !== null) clearTimeout(s.timer);
        s.job?.reject(new CandleWorkerError('the candle pool is closed'));
        s.job = null;
        await s.worker.terminate().catch(() => undefined);
      }),
    );
  }

  /** Nest calls this on shutdown (the instance is a provider): SIGTERM still ends the process. */
  async onModuleDestroy(): Promise<void> {
    await this.close();
  }

  #spawn(): Slot {
    const worker = this.#create();
    const slot: Slot = { worker, job: null, timer: null, dead: false };
    worker.on('message', (m: WorkerAnswer) => this.#onMessage(slot, m));
    worker.on('error', (e: Error) =>
      this.#fail(slot, new CandleWorkerError(`candle worker error: ${e.message}`)),
    );
    worker.on('exit', (code) =>
      this.#fail(slot, new CandleWorkerError(`candle worker exited with code ${String(code)}`)),
    );
    // an idle pool must not keep the process alive (close() or the end of the process stops the threads)
    worker.unref();
    return slot;
  }

  #dispatch(slot: Slot, job: Job): void {
    slot.job = job;
    slot.timer = setTimeout(() => {
      this.#replace(slot, new CandleTimeoutError(this.#timeoutMs));
    }, this.#timeoutMs);
    slot.worker.postMessage({ id: job.id, input: job.input });
  }

  #onMessage(slot: Slot, m: WorkerAnswer): void {
    const job = slot.job;
    if (slot.dead || job === null || job.id !== m.id) return;
    if (slot.timer !== null) clearTimeout(slot.timer);
    slot.timer = null;
    slot.job = null;
    if (m.ok) job.resolve(m.result);
    else job.reject(new CandleWorkerError(`candle computation failed: ${m.message}`));
    this.#pump(slot);
  }

  #fail(slot: Slot, error: Error): void {
    if (slot.dead || this.#closed) return;
    this.#replace(slot, error);
  }

  /** Kills the worker, fails its job (if any) with `error`, starts a fresh worker in its place and feeds it. */
  #replace(slot: Slot, error: Error): void {
    if (slot.dead) return;
    slot.dead = true;
    if (slot.timer !== null) clearTimeout(slot.timer);
    slot.timer = null;
    const job = slot.job;
    slot.job = null;
    void slot.worker.terminate().catch(() => undefined);
    const at = this.#slots.indexOf(slot);
    if (this.#closed || at < 0) {
      job?.reject(error);
      return;
    }
    const fresh = this.#spawn();
    this.#slots[at] = fresh;
    job?.reject(error);
    this.#pump(fresh);
  }

  #pump(slot: Slot): void {
    const next = this.#queue.shift();
    if (next !== undefined && !slot.dead) this.#dispatch(slot, next);
  }
}
