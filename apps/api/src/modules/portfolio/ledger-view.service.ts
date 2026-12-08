import { Inject, Injectable } from '@nestjs/common';
import type pg from 'pg';
import {
  LedgerBalancesResponse,
  ListJournalResponse,
  PAGE,
  RECONCILE_CHECKS,
  ReconciliationResponse,
} from '@vantage/contracts';
import type { JournalFilter, ListJournalQuery } from '@vantage/contracts';
import { parse } from '@vantage/money';
import { cursorTimeSql, decodeCursor, encodeCursor } from '../../common/cursor.js';
import { POOL } from '../../tokens.js';
import { reconcileAccount } from '../ledger/index.js';
import { LEDGER_TITLES } from './history.service.js';

const canonical = (v: string): string => parse(v).toCanonicalString();

/** The transaction kinds of each filter; null means any kind. "fees" is every transaction with a FEES line. */
const KINDS: Readonly<Record<JournalFilter, readonly string[] | null>> = {
  all: null,
  fills: ['FILL'],
  fees: null,
  reservations: ['ORDER_RESERVE', 'ORDER_RELEASE'],
  grants: ['GRANT', 'COMPETITION_GRANT'],
};

/** The caller's own MAIN account's matching transactions. $1 user, $2 kinds, $3 only those with a fee line. */
const MATCHING = `
  SELECT t.id, t.kind::text AS kind, t.description, t.created_at
    FROM ledger_transactions t
    JOIN accounts a ON a.id = t.account_id
   WHERE a.user_id = $1::uuid AND a.kind = 'MAIN'
     AND ($2::text[] IS NULL OR t.kind::text = ANY($2::text[]))
     AND (NOT $3::boolean OR EXISTS (SELECT 1 FROM ledger_entries f
            JOIN ledger_accounts fa ON fa.id = f.ledger_account_id
           WHERE f.transaction_id = t.id AND fa.type = 'FEES'))`;

const DEBIT = 'COALESCE(SUM(e.amount) FILTER (WHERE e.amount > 0), 0)';
const CREDIT = 'COALESCE(-SUM(e.amount) FILTER (WHERE e.amount < 0), 0)';

/**
 * The database's time and how many transactions the account has, inside the read's own snapshot. The time comes from the
 * database because the journal's createdAt does; the count tells newer data from older without comparing clocks.
 */
async function stamp(
  client: pg.PoolClient,
  userId: string,
): Promise<{ at: string; ledgerEntryCount: number }> {
  const r = await client.query<{ at: Date; n: string }>(
    `SELECT now() AS at, COUNT(t.id) AS n
       FROM accounts a LEFT JOIN ledger_transactions t ON t.account_id = a.id
      WHERE a.user_id = $1::uuid AND a.kind = 'MAIN'`,
    [userId],
  );
  const row = r.rows[0];
  if (row === undefined) throw new Error('no stamp row');
  return { at: row.at.toISOString(), ledgerEntryCount: Number.parseInt(row.n, 10) };
}

interface TotalRow {
  currency: string;
  debit: string;
  credit: string;
  balanced: boolean;
}
const total = (r: TotalRow) => ({
  currency: r.currency,
  debit: canonical(r.debit),
  credit: canonical(r.credit),
  balanced: r.balanced,
});

/**
 * The ledger screen (D-126). Read only, scoped by the session user, each answer from one REPEATABLE READ, READ ONLY
 * transaction. No ledger or account ids of other rows leave the server; every sum is made by the database.
 */
@Injectable()
export class LedgerViewService {
  constructor(@Inject(POOL) private readonly pool: pg.Pool) {}

  private async read<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      return await work(client);
    } finally {
      await client.query('ROLLBACK').catch(() => undefined);
      client.release();
    }
  }

  async journal(userId: string, q: ListJournalQuery): Promise<ListJournalResponse> {
    const limit = q.limit ?? PAGE.defaultLimit;
    const cur = q.cursor === undefined ? undefined : decodeCursor(q.cursor);
    const filter = q.filter ?? 'all';
    const scope = [userId, KINDS[filter], filter === 'fees'];
    return this.read(async (client) => {
      const { ledgerEntryCount } = await stamp(client, userId);
      const found = await client.query<{
        id: string;
        kind: string;
        description: string | null;
        created_at: Date;
        ckey: string;
      }>(
        `WITH m AS (${MATCHING})
         SELECT m.*, ${cursorTimeSql('m.created_at')} AS ckey FROM m
          WHERE ($4::timestamptz IS NULL OR (m.created_at, m.id) < ($4::timestamptz, $5::uuid))
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT $6::int`,
        [...scope, cur?.t ?? null, cur?.id ?? null, limit + 1],
      );
      const page = found.rows.slice(0, limit);
      const ids = page.map((x) => x.id);
      const lines = await client.query<{
        transaction_id: string;
        account: string;
        currency: string;
        amount: string;
        debit: boolean;
      }>(
        `SELECT e.transaction_id, la.type::text AS account, e.currency, abs(e.amount) AS amount, e.amount > 0 AS debit
           FROM ledger_entries e JOIN ledger_accounts la ON la.id = e.ledger_account_id
          WHERE e.transaction_id = ANY($1::uuid[])
          ORDER BY (e.amount < 0), e.id`,
        [ids],
      );
      const sums = await client.query<TotalRow & { transaction_id: string }>(
        `SELECT e.transaction_id, e.currency, ${DEBIT} AS debit, ${CREDIT} AS credit, SUM(e.amount) = 0 AS balanced
           FROM ledger_entries e
          WHERE e.transaction_id = ANY($1::uuid[])
          GROUP BY 1, 2 ORDER BY 2`,
        [ids],
      );
      const counts = await client.query<{ entries: string; lines: string }>(
        `WITH m AS (${MATCHING})
         SELECT COUNT(DISTINCT m.id) AS entries, COUNT(e.id) AS lines
           FROM m LEFT JOIN ledger_entries e ON e.transaction_id = m.id`,
        scope,
      );
      const allTotals = await client.query<TotalRow>(
        `WITH m AS (${MATCHING})
         SELECT e.currency, ${DEBIT} AS debit, ${CREDIT} AS credit, SUM(e.amount) = 0 AS balanced
           FROM m JOIN ledger_entries e ON e.transaction_id = m.id
          GROUP BY 1 ORDER BY 1`,
        scope,
      );
      const last = page[page.length - 1];
      return ListJournalResponse.parse({
        entries: page.map((t) => ({
          id: t.id,
          kind: t.kind,
          title: LEDGER_TITLES[t.kind] ?? t.kind,
          memo: t.description,
          createdAt: t.created_at.toISOString(),
          lines: lines.rows
            .filter((l) => l.transaction_id === t.id)
            .map((l) => ({
              account: l.account,
              currency: l.currency,
              debit: l.debit ? canonical(l.amount) : null,
              credit: l.debit ? null : canonical(l.amount),
            })),
          totals: sums.rows.filter((s) => s.transaction_id === t.id).map(total),
        })),
        nextCursor:
          found.rows.length > limit && last !== undefined
            ? encodeCursor({ t: last.ckey, id: last.id })
            : null,
        ledgerEntryCount,
        all: {
          entryCount: Number.parseInt(counts.rows[0]?.entries ?? '0', 10),
          lineCount: Number.parseInt(counts.rows[0]?.lines ?? '0', 10),
          totals: allTotals.rows.map(total),
        },
      });
    });
  }

  async balances(userId: string): Promise<LedgerBalancesResponse> {
    return this.read(async (client) => {
      const { at, ledgerEntryCount } = await stamp(client, userId);
      const r = await client.query<{ account: string; currency: string; balance: string }>(
        `SELECT la.type::text AS account, la.currency, la.balance
           FROM ledger_accounts la JOIN accounts a ON a.id = la.account_id
          WHERE a.user_id = $1::uuid AND a.kind = 'MAIN'
          ORDER BY la.type, la.currency`,
        [userId],
      );
      return LedgerBalancesResponse.parse({
        asOf: at,
        ledgerEntryCount,
        balances: r.rows.map((x) => ({ ...x, balance: canonical(x.balance) })),
      });
    });
  }

  /** Runs reconcileAccount now on one consistent view. Writes nothing and stores nothing. */
  async reconciliation(userId: string): Promise<ReconciliationResponse> {
    return this.read(async (client) => {
      const account = await client.query<{ id: string }>(
        "SELECT id FROM accounts WHERE user_id = $1::uuid AND kind = 'MAIN'",
        [userId],
      );
      const id = account.rows[0]?.id;
      if (id === undefined) throw new Error('the user has no account');
      const { at, ledgerEntryCount } = await stamp(client, userId);
      const found = await reconcileAccount(client, id);
      const checks = RECONCILE_CHECKS.map((check) => {
        const violations = found.filter((v) => v.invariant === check).length;
        return { id: check, passed: violations === 0, violations };
      });
      return ReconciliationResponse.parse({
        checkedAt: at,
        ledgerEntryCount,
        balanced: found.length === 0,
        checks,
      });
    });
  }
}
