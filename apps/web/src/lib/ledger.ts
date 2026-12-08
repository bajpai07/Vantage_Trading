// Words of the ledger screen. The check statements are those of TRADING_ENGINE section 11, cut to what
// reconcileAccount really checks (D-126). I8 and I9 are specified there but not implemented, so they are not listed.
import type { JournalFilter, ReconcileCheckId } from '@vantage/contracts';

/** A one-line name for the row, and the statement of what is checked for its tooltip. */
export const CHECK_NAMES: Readonly<Record<ReconcileCheckId, { short: string; full: string }>> = {
  I1: {
    short: 'Transactions balance',
    full: 'Every ledger transaction balances to zero per currency',
  },
  I2: {
    short: 'Balances match entries',
    full: 'Each ledger account balance equals the sum of its entries',
  },
  I3: {
    short: 'No negative cash or cost',
    full: 'CASH, RESERVED and POSITION_COST are never negative',
  },
  I4: {
    short: 'Positions match lots',
    full: 'Position quantity equals its open lots; reserved quantity equals the open SELL orders',
  },
  I5: {
    short: 'Fills match executions',
    full: 'Order filled quantity equals its executions; finished orders hold no reserve',
  },
  I6: {
    short: 'One posting per execution',
    full: 'Each execution has exactly one ledger transaction; none on a cancelled or expired order',
  },
  I7: {
    short: 'Reserved matches orders',
    full: 'The RESERVED balance equals the reserve of the open orders',
  },
  I10: {
    short: 'Grant and capital agree',
    full: 'One starting grant; CAPITAL equals minus the grants; balances sum to zero per currency',
  },
  POSITION_COST: {
    short: 'Cost matches lots',
    full: 'The POSITION_COST balance equals the remaining cost of the lots',
  },
  REALIZED_PNL: {
    short: 'Realised P&L matches',
    full: 'The REALISED_PNL balance agrees with the lot closures',
  },
};

/** The ledger account's name as shown: the app spells "realised" one way (the stored code is REALIZED_PNL). */
export const accountLabel = (account: string): string =>
  account === 'REALIZED_PNL' ? 'REALISED_PNL' : account;

/** The two cost checks have no invariant number in the spec. */
export const checkLabel = (id: ReconcileCheckId): string =>
  id === 'POSITION_COST' ? 'Cost' : id === 'REALIZED_PNL' ? 'P&L' : id;

export const FILTER_LABELS: Readonly<Record<JournalFilter, string>> = {
  all: 'All',
  fills: 'Fills',
  fees: 'Fees',
  reservations: 'Reservations',
  grants: 'Grants',
};
