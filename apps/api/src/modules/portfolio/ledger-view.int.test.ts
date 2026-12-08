// D-126: the ledger screen's three GET routes against a real database: the lines balance exactly, the totals are the
// database's, pages and filters, scoping, and a reconciliation that fails when the data really is wrong.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  LedgerBalancesResponse,
  ListJournalResponse,
  ReconciliationResponse,
} from '@vantage/contracts';
import { createTestDatabase } from '@vantage/test-utils';
import type { TestDatabase } from '@vantage/test-utils';
import type { Harness } from '../../testing/harness.js';
import { cookie } from '../../testing/harness.js';
import { createOrdersHarness, newKey, newUser, placeOrder } from '../../testing/orders-kit.js';
import type { TestUser } from '../../testing/orders-kit.js';

let db: TestDatabase;
let h: Harness;
let alice: TestUser;
let bob: TestUser;

const get = (user: TestUser | null, path: string) => {
  const r = request(h.app.getHttpServer()).get(path);
  return user === null ? r : r.set('Cookie', cookie(user.token));
};
const journal = async (user: TestUser, query = ''): Promise<ListJournalResponse> =>
  ListJournalResponse.parse((await get(user, `/v1/ledger/journal${query}`).expect(200)).body);

beforeAll(async () => {
  db = await createTestDatabase();
  h = await createOrdersHarness(db);
  alice = await newUser(h, db);
  bob = await newUser(h, db);
  const bought = await placeOrder(h, alice, newKey());
  expect(bought.status, JSON.stringify(bought.body)).toBe(201);
});
afterAll(async () => {
  await h.close();
  await db.dispose();
});

describe('GET /v1/ledger/journal', () => {
  it('needs a session', async () => {
    for (const path of ['journal', 'balances', 'reconciliation'])
      await get(null, `/v1/ledger/${path}`).expect(401);
  });

  it('lists each entry with its lines; every entry and the whole account balance', async () => {
    const j = await journal(alice);
    expect(j.entries.map((e) => e.kind)).toEqual(['FILL', 'GRANT']);
    const fill = j.entries[0];
    expect(fill?.lines.length).toBeGreaterThanOrEqual(2);
    for (const l of j.entries.flatMap((e) => e.lines))
      expect((l.debit === null) !== (l.credit === null)).toBe(true);
    for (const e of j.entries)
      for (const t of e.totals) {
        expect(t.balanced).toBe(true);
        expect(t.debit).toBe(t.credit);
      }
    expect(j.entries[1]?.totals).toEqual([
      { currency: 'USD', debit: '10000.00', credit: '10000.00', balanced: true },
    ]);
    expect(j.all.entryCount).toBe(2);
    expect(j.all.lineCount).toBe(j.entries.reduce((n, e) => n + e.lines.length, 0));
    expect(j.all.totals[0]?.debit).toBe(j.all.totals[0]?.credit);
  });

  it('pages with a cursor, filters, and keeps the totals of the whole filter', async () => {
    const first = await journal(alice, '?limit=1');
    expect(first.entries).toHaveLength(1);
    expect(first.all.entryCount).toBe(2);
    const second = await journal(alice, `?limit=1&cursor=${first.nextCursor ?? ''}`);
    expect(second.entries[0]?.kind).toBe('GRANT');
    expect(second.nextCursor).toBeNull();
    expect((await journal(alice, '?filter=grants')).entries.map((e) => e.kind)).toEqual(['GRANT']);
    expect((await journal(alice, '?filter=fills')).all.entryCount).toBe(1);
    expect((await journal(alice, '?filter=reservations')).all).toMatchObject({
      entryCount: 0,
      totals: [],
    });
    await get(alice, '/v1/ledger/journal?filter=everything').expect(400);
    await get(alice, '/v1/ledger/journal?accountId=x').expect(400);
  });

  it("shows only the caller's own account", async () => {
    const mine = new Set((await journal(alice)).entries.map((e) => e.id));
    const theirs = await journal(bob);
    expect(theirs.entries.map((e) => e.kind)).toEqual(['GRANT']);
    expect(theirs.entries.some((e) => mine.has(e.id))).toBe(false);
  });
});

describe('balances and reconciliation', () => {
  it("stamps every answer with the database's clock and the number of transactions", async () => {
    const j = await journal(alice, '?filter=grants');
    const b = LedgerBalancesResponse.parse(
      (await get(alice, '/v1/ledger/balances').expect(200)).body,
    );
    const r = ReconciliationResponse.parse(
      (await get(alice, '/v1/ledger/reconciliation').expect(200)).body,
    );
    // the count is of the whole account, not of the filter
    expect([j.ledgerEntryCount, b.ledgerEntryCount, r.ledgerEntryCount]).toEqual([2, 2, 2]);
    // never older than the newest entry, although the app's injected clock is somewhere else
    const newest = (await journal(alice)).entries[0]?.createdAt ?? '';
    expect(Date.parse(b.asOf)).toBeGreaterThanOrEqual(Date.parse(newest));
    expect(Date.parse(r.checkedAt)).toBeGreaterThanOrEqual(Date.parse(newest));
  });

  it('gives the stored balances, signed so that they sum to zero', async () => {
    const b = LedgerBalancesResponse.parse(
      (await get(alice, '/v1/ledger/balances').expect(200)).body,
    );
    const by = new Map(b.balances.map((x) => [x.account, x.balance]));
    expect(by.get('CAPITAL')).toBe('-10000.00');
    expect(by.has('CASH')).toBe(true);
  });

  it('passes every check on a clean account, and writes nothing', async () => {
    const count = async () =>
      (await db.migrator.query<{ n: string }>('SELECT COUNT(*) AS n FROM ledger_entries')).rows[0]
        ?.n;
    const before = await count();
    const r = ReconciliationResponse.parse(
      (await get(alice, '/v1/ledger/reconciliation').expect(200)).body,
    );
    expect(r.balanced).toBe(true);
    expect(r.checks.map((c) => c.id)).toEqual([
      'I1',
      'I2',
      'I3',
      'I4',
      'I5',
      'I6',
      'I7',
      'I10',
      'POSITION_COST',
      'REALIZED_PNL',
    ]);
    expect(await count()).toBe(before);
  });

  it('reports a real fault as not balanced, and only for that account', async () => {
    await db.migrator.query('UPDATE positions SET qty_reserved = 1 WHERE account_id = $1::uuid', [
      alice.accountId,
    ]);
    const bad = ReconciliationResponse.parse(
      (await get(alice, '/v1/ledger/reconciliation').expect(200)).body,
    );
    expect(bad.balanced).toBe(false);
    expect(bad.checks.filter((c) => !c.passed).map((c) => c.id)).toEqual(['I4']);
    const other = ReconciliationResponse.parse(
      (await get(bob, '/v1/ledger/reconciliation').expect(200)).body,
    );
    expect(other.balanced).toBe(true);
  });

  it('limits how often one user can run the check', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 12; i += 1)
      codes.push((await get(bob, '/v1/ledger/reconciliation')).status);
    expect(codes).toContain(429);
  });
});
