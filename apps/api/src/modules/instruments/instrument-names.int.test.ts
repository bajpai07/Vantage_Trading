// M11 T4: GET /v1/instruments?symbols=A,B (the batch name lookup behind the watchlist). Real Postgres, the real Nest app.
import { InstrumentNamesResponse } from '@vantage/contracts';
import { createTestDatabase } from '@vantage/test-utils';
import type { TestDatabase } from '@vantage/test-utils';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cookie, createHarness, registerUser } from '../../testing/harness.js';
import type { Harness } from '../../testing/harness.js';
import { INSTRUMENT_NAMES_PER_MINUTE } from './instruments.module.js';

let db: TestDatabase;
let h: Harness;
let token: string;
let other: string;

beforeAll(async () => {
  db = await createTestDatabase();
  h = await createHarness(db);
  token = await registerUser(h, 'names-a@example.com');
  other = await registerUser(h, 'names-b@example.com');
}, 120_000);
afterAll(async () => {
  await h.close();
  await db.dispose();
});

const names = (symbols: string, t: string = token) =>
  h.http.get('/v1/instruments').query({ symbols }).set('Cookie', cookie(t));

describe('GET /v1/instruments?symbols=', () => {
  it('returns the symbol, the name and the asset class of each known symbol (and nothing else)', async () => {
    const res = await names('AAPL,MSFT');
    expect(res.status).toBe(200);
    const body = InstrumentNamesResponse.parse(res.body);
    expect(body.instruments.map((i) => i.symbol).sort()).toEqual(['AAPL', 'MSFT']);
    for (const i of body.instruments) {
      expect(i.name.length).toBeGreaterThan(2);
      expect(Object.keys(i).sort()).toEqual(['assetClass', 'name', 'symbol']);
    }
    expect(body.instruments.find((i) => i.symbol === 'AAPL')?.name).toBe('Apple Inc.');
  });

  it('upper-cases and de-duplicates, and a symbol the master does not know is simply absent', async () => {
    const res = await names('aapl, AAPL ,ZZZNOTREAL');
    expect(res.status).toBe(200);
    expect(res.body.instruments.map((i: { symbol: string }) => i.symbol)).toEqual(['AAPL']);
  });

  it('does not clash with the single lookup or with search (control)', async () => {
    expect((await h.http.get('/v1/instruments/AAPL').set('Cookie', cookie(token))).status).toBe(
      200,
    );
    expect(
      (
        await h.http
          .get('/v1/instruments/search')
          .query({ q: 'apple' })
          .set('Cookie', cookie(token))
      ).status,
    ).toBe(200);
  });

  it('needs a session (401 without one)', async () => {
    const res = await h.http.get('/v1/instruments').query({ symbols: 'AAPL' });
    expect(res.status).toBe(401);
  });

  it('is bounded: 1 to 50 symbols, each a ticker (400 otherwise); exactly 50 is fine (control)', async () => {
    const fifty = Array.from({ length: 50 }, (_, i) => `S${String(i)}`).join(',');
    const fiftyOne = `${fifty},S50`;
    expect((await names(fifty)).status).toBe(200);
    expect((await names(fiftyOne)).status).toBe(400);
    expect((await names('')).status).toBe(400);
    expect((await names('AAPL,bad symbol!')).status).toBe(400);
    expect((await h.http.get('/v1/instruments').set('Cookie', cookie(token))).status).toBe(400); // no symbols
  });

  it('is read-only: a POST is refused and nothing changes in the instrument master', async () => {
    const before = await db.migrator.query(`SELECT count(*)::int AS n FROM instruments`);
    const res = await h.http
      .post('/v1/instruments')
      .set('Cookie', cookie(token))
      .set('Origin', 'http://localhost:3000')
      .send({ symbols: 'AAPL' });
    expect([404, 405]).toContain(res.status);
    const after = await db.migrator.query(`SELECT count(*)::int AS n FROM instruments`);
    expect(after.rows[0]).toEqual(before.rows[0]);
  });

  it(`is cost-limited per user: ${String(INSTRUMENT_NAMES_PER_MINUTE)} a minute, then 429 with Retry-After; another user is unaffected (control); the window moves on`, async () => {
    const t = await registerUser(h, 'names-limit@example.com');
    for (let i = 0; i < INSTRUMENT_NAMES_PER_MINUTE; i += 1) {
      expect((await names('AAPL', t)).status).toBe(200);
    }
    const limited = await names('AAPL', t);
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect((await names('AAPL', other)).status).toBe(200);
    h.clock.advance(61_000);
    expect((await names('AAPL', t)).status).toBe(200);
  });
});
