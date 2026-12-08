// The journal's totals and the reconciliation badge, rendered from fixed server answers.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RECONCILE_CHECKS } from '@vantage/contracts';
import type { JournalEntry, ReconciliationResponse } from '@vantage/contracts';
import { JournalTable } from './journal-table';
import { Reconciliation } from './reconciliation';

const total = { currency: 'USD', debit: '90.14506501', credit: '90.14506501', balanced: true };
const entry: JournalEntry = {
  id: '00000000-0000-7000-8000-000000000001',
  kind: 'FILL',
  title: 'Trade',
  memo: 'BUY 0.001 BTC-USD @ 90055.01',
  createdAt: '2026-11-10T15:00:00.000Z',
  lines: [
    { account: 'POSITION_COST', currency: 'USD', debit: '90.05501', credit: null },
    { account: 'FEES', currency: 'USD', debit: '0.09005501', credit: null },
    { account: 'CASH', currency: 'USD', debit: null, credit: '90.14506501' },
  ],
  totals: [total],
};
const table = (e: JournalEntry, balanced = true): string =>
  renderToStaticMarkup(
    <JournalTable
      entries={[e]}
      all={{ entryCount: 7, lineCount: 18, totals: [{ ...total, balanced }] }}
    />,
  );

describe('JournalTable', () => {
  it('shows every line and the server totals to the last digit', () => {
    const html = table(entry);
    for (const v of ['90.05501', '0.09005501', '90.14506501', 'POSITION_COST · USD'])
      expect(html).toContain(v);
    expect(html).toContain('Total USD, all 7 matching entries');
    expect(html).not.toContain('NOT BALANCED');
  });
  it('says so when an entry or the total does not balance', () => {
    const html = table({ ...entry, totals: [{ ...total, balanced: false }] }, false);
    expect(html).toContain('entry-unbalanced');
    expect(html).toContain('· NOT BALANCED');
  });
});

describe('Reconciliation', () => {
  const render = (result: ReconciliationResponse | null, stale = false): string =>
    renderToStaticMarkup(
      <Reconciliation
        result={result}
        running={false}
        error={null}
        stale={stale}
        onRun={() => undefined}
      />,
    );
  const checks = RECONCILE_CHECKS.map((id) => ({ id, passed: true, violations: 0 }));

  it('claims nothing before a run, and never lists I8 or I9', () => {
    const html = render(null);
    expect(html).toContain('>NOT RUN</span>');
    expect(html).not.toContain('BALANCED');
    expect(html).not.toContain('PASS');
    expect(html).not.toMatch(/data-check="I[89]"/);
  });
  it('shows BALANCED with the run time only for a passing run', () => {
    const html = render({
      checkedAt: '2026-11-10T15:00:00.000Z',
      ledgerEntryCount: 3,
      balanced: true,
      checks,
    });
    expect(html).toContain('>BALANCED</span>');
    expect(html).toContain('Run at 2026-11-10 15:00:00 UTC');
  });
  it('is STALE, not BALANCED, once the ledger has newer entries than the run saw', () => {
    const html = render(
      { checkedAt: '2026-11-10T15:00:00.000Z', ledgerEntryCount: 3, balanced: true, checks },
      true,
    );
    expect(html).toContain('>STALE</span>');
    expect(html).not.toContain('>BALANCED</span>');
    expect(html).toContain('newer entries since');
    expect(html).toContain('Run again');
    expect(html).not.toContain('text-up');
  });
  it('names each check on one line, with the full statement for the tooltip, and says what is missing', () => {
    const html = render(null);
    expect(html).toContain('title="Every ledger transaction balances to zero per currency"');
    expect(html).toContain('>Transactions balance</span>');
    expect(html).toContain('I8, I9 specified, not yet implemented.');
  });
  it('shows NOT BALANCED and which check failed', () => {
    const html = render({
      checkedAt: '2026-11-10T15:00:00.000Z',
      ledgerEntryCount: 3,
      balanced: false,
      checks: checks.map((c) => (c.id === 'I4' ? { ...c, passed: false, violations: 2 } : c)),
    });
    expect(html).toContain('NOT BALANCED');
    expect(html).toContain('FAIL (2)');
  });
});
