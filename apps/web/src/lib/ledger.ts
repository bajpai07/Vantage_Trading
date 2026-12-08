// Words of the ledger screen. The check statements are those of TRADING_ENGINE section 11, cut to what
// reconcileAccount really checks (D-126). I8 and I9 are specified there but not implemented, so they are not listed.
import type { JournalFilter, ReconcileCheckId } from '@vantage/contracts';

export const CHECK_NAMES: Readonly<Record<ReconcileCheckId, string>> = {
  I1: 'Every ledger transaction balances to zero per currency',
  I2: 'Each ledger account balance equals the sum of its entries',
  I3: 'CASH, RESERVED and POSITION_COST are never negative',
  I4: 'Position quantity equals its open lots; reserved quantity equals the open SELL orders',
  I5: 'Order filled quantity equals its executions; finished orders hold no reserve',
  I6: 'Each execution has exactly one ledger transaction; none on a cancelled or expired order',
  I7: 'The RESERVED balance equals the reserve of the open orders',
  I10: 'One starting grant; CAPITAL equals minus the grants; balances sum to zero per currency',
  POSITION_COST: 'The POSITION_COST balance equals the remaining cost of the lots',
  REALIZED_PNL: 'The REALIZED_PNL balance agrees with the lot closures',
};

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
