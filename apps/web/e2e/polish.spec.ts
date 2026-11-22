// M11 T1: the S1 and S2 fixes of docs/phase-reports/m11/PUNCH_LIST.md, each with a control that shows the check can fail.
import { expect, test } from '@playwright/test';
import { API_ORIGIN, WEB_ORIGIN, control, placeOrder, register, setQuote } from './helpers';

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

test('item 1: the login and register taglines do not claim real market data', async ({ page }) => {
  for (const path of ['/login', '/register']) {
    await page.goto(path);
    const main = page.locator('main');
    await expect(main).toContainText('Virtual money, simulated market data. Not a brokerage.');
    await expect(main).not.toContainText('real market data');
  }
});

test('items 2 and 4: About and the notices have a public header and no wrong invariant count', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.getByTestId('public-header-signin')).toBeVisible();
  const about = page.getByTestId('about-page');
  await expect(about).not.toContainText('ten invariants');
  await expect(about).toContainText('cash never goes negative');
  await page.goto('/third-party-notices');
  await expect(page.getByTestId('public-header-signin')).toBeVisible();
  // control: the app pages have the app header, not the public one
  await register(page);
  await expect(page.getByTestId('public-header-signin')).toHaveCount(0);
});

test('item 3: a resting limit order is "Open", a rejected one is "Rejected" (control), on the instrument page', async ({
  page,
  context,
}) => {
  await register(page);
  await placeOrder(context, {
    symbol: 'BTC-USD',
    side: 'BUY',
    type: 'LIMIT',
    qty: '0.0025',
    limitPrice: '88000.00',
    tif: 'GTC',
  });
  await page.goto('/instruments/BTC-USD');
  const open = page.getByTestId('recent-order-open');
  await expect(open).toBeVisible();
  await expect(open).toContainText('Open: resting until filled, cancelled or expired');
  await expect(page.getByTestId('recent-order').first()).not.toContainText('Rejected');
  // control: a genuinely rejected order still says so, with its message
  const res = await context.request.post(`${API_ORIGIN}/v1/orders`, {
    headers: {
      Origin: WEB_ORIGIN,
      'Idempotency-Key': `m11-${Date.now().toString(36)}`,
      'Content-Type': 'application/json',
    },
    data: {
      symbol: 'BTC-USD',
      side: 'BUY',
      type: 'MARKET',
      qty: '5000',
      referencePrice: '90010.00',
    },
  });
  expect([200, 201]).toContain(res.status());
  await page.reload();
  await expect(page.getByTestId('recent-order').first()).toContainText(
    'Rejected: You did not have enough cash',
  );
});

test('item 8: an empty portfolio and an empty order list say what to do first', async ({
  page,
}) => {
  await register(page);
  await expect(page.getByTestId('empty-state')).toContainText(
    'Pick a symbol from the watchlist to place your first trade',
  );
  await page.goto('/orders');
  await expect(page.getByTestId('empty-state')).toContainText(
    'Pick a symbol from the watchlist to place your first trade',
  );
  await page.getByRole('link', { name: 'open the terminal' }).click();
  await page.waitForURL('**/instruments/AAPL');
});

test('items 7 and 9: at 1024 px no watchlist symbol is cut off and the header keeps one row', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await register(page);
  await page.goto('/instruments/AAPL');
  await expect(page.getByTestId('watch-row').first()).toBeVisible();
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="terminal-rail"] .truncate')]
      .filter((e) => e.scrollWidth > e.clientWidth)
      .map((e) => e.textContent),
  );
  expect(cut).toEqual([]);
  const headerHeight = await page
    .locator('header')
    .first()
    .evaluate((e) => e.getBoundingClientRect().height);
  expect(headerHeight).toBeLessThan(72);
  // control: the checks are measuring something (the rail has symbols, the header has height)
  expect(await page.getByTestId('watch-row').count()).toBeGreaterThan(3);
  expect(headerHeight).toBeGreaterThan(40);
});
