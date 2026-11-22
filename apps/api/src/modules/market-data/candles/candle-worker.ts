// The candle worker thread (D-117). It runs the SAME pure `buildCandles` function as the inline path (there is no second
// implementation), receives plain, structured-cloneable inputs and answers with the plain result: exact decimal strings.
// It is built into the API output next to the pool (apps/api/dist/modules/market-data/candles/candle-worker.js) and so is in the
// Docker image. It imports nothing from Nest or from the database.
import { parentPort } from 'node:worker_threads';
import { buildCandles } from '@vantage/market-model';
import type { BuildCandlesInput } from '@vantage/market-model';

export interface WorkerRequest {
  readonly id: number;
  readonly input: BuildCandlesInput;
}

if (parentPort === null) throw new Error('candle-worker must run as a worker thread');
const port = parentPort;
port.on('message', (m: WorkerRequest) => {
  try {
    port.postMessage({ id: m.id, ok: true, result: buildCandles(m.input) });
  } catch (e) {
    port.postMessage({ id: m.id, ok: false, message: e instanceof Error ? e.message : String(e) });
  }
});
