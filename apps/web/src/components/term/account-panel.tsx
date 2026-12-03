// Panel 2, the account: every figure is a string of GET /v1/portfolio (percentages included, D-128).
import type { ReactNode } from 'react';
import type { PortfolioResponse } from '@vantage/contracts';
import { DASH, direction, formatMoney, formatSigned } from '../../lib/money';

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-2">{label}</dt>
      <dd className="text-right text-text-0">{children}</dd>
    </div>
  );
}

function Signed({ value, pct }: { value: string | null; pct?: string | null | undefined }) {
  if (value === null) return <span className="text-text-2">{DASH}</span>;
  const d = direction(value);
  return (
    <span className={d === 'up' ? 'text-up' : d === 'down' ? 'text-down' : 'text-text-0'}>
      {formatSigned(value)}
      {pct === null || pct === undefined ? '' : `  ${formatSigned(pct)}%`}
    </span>
  );
}

export function AccountFigures({ p, failed }: { p: PortfolioResponse | null; failed: boolean }) {
  const money = (v: string | undefined): string => (v === undefined ? DASH : formatMoney(v));
  return (
    <div className="px-2.5 py-1.5" data-testid="account-figures">
      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-1">
        <span className="text-[length:var(--fs-label)] tracking-[0.08em] text-text-2">
          EQUITY
          {failed ? (
            <span className="ml-1 text-stale" data-testid="header-equity-stale">
              (not refreshed)
            </span>
          ) : null}
        </span>
        <b data-testid="header-equity" className="text-[20px] font-semibold leading-6 text-text-0">
          {p === null ? DASH : `$${formatMoney(p.equity)}`}
        </b>
      </div>
      <dl className="mt-1">
        <Line label="Available cash">{money(p?.cash)}</Line>
        <Line label="Reserved (limit)">
          <span className="text-accent">{money(p?.reservedUsd)}</span>
        </Line>
        <Line label="Positions MV">{money(p?.positionsValue)}</Line>
        <Line label="Unrealized">
          <Signed value={p?.unrealisedPnl ?? null} pct={p?.unrealisedPct} />
        </Line>
        <Line label="Realized">
          <Signed value={p?.realisedPnl ?? null} />
        </Line>
        <Line label="Fees paid">{money(p?.fees)}</Line>
        <div className="mt-1 flex justify-between gap-3 border-t border-line pt-1">
          <dt className="text-accent">TOTAL P&amp;L</dt>
          <dd data-testid="account-total-return">
            <Signed value={p?.totalReturn ?? null} pct={p?.totalReturnPct} />
          </dd>
        </div>
      </dl>
    </div>
  );
}
