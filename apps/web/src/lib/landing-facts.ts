// The figures of the landing page's stats strip (M12, D-120). Each one is a fact of docs/FACTS.md;
// landing-facts.test.ts fails when this file and that document disagree.
export const LANDING_FACTS = {
  startingCash: '$10,000',
  decimals: '8 dp',
  unitTests: '1,434',
  integrationTests: '559',
  realOrders: '0',
} as const;
