// M11 T0/T1: full-page screenshots of every important state at several widths, for the punch list and the before/after comparison.
// NOT an assertion suite and NOT part of a normal run: it is skipped unless M11_SHOTS is set to "before" or "after".
//   M11_SHOTS=before|after   which folder the images belong to
//   M11_WIDTHS=1440,390      widths (default 1440,390; the T0 review used 1440,1280,1024,768,390)
// Images go to test-results/screenshots/m11/<tag>/ (git-ignored) unless UPDATE_SCREENSHOTS=1, which writes them to
// docs/phase-reports/m11/<tag>/ (see shotPath in helpers.ts). JPEG keeps the committed files small.
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import {
  API_ORIGIN,
  WEB_ORIGIN,
  control,
  enterQty,
  placeOrder,
  register,
  setQuote,
  shotPath,
} from './helpers';

const TAG = process.env.M11_SHOTS;
const WIDTHS = (process.env.M11_WIDTHS ?? '1440,390').split(',').map((w) => Number(w));
const HEIGHT = (w: number): number => (w >= 1024 ? 900 : 844);
const OPEN = '2026-11-10T15:00:00.000Z';

test.skip(TAG !== 'before' && TAG !== 'after', 'screenshots only when M11_SHOTS is set');
test.describe.configure({ mode: 'serial' });
test.setTimeout(240_000);

async function shot(page: Page, name: string): Promise<void> {
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: HEIGHT(w) });
    await page.waitForTimeout(500); // layout settles after a resize
    await page.screenshot({
      path: shotPath(`../../docs/phase-reports/m11/${TAG ?? 'x'}/${name}-${String(w)}.jpg`),
      fullPage: true,
      type: 'jpeg',
      quality: 72,
    });
  }
}

async function ready(page: Page): Promise<void> {
  await expect(page.locator('main').first()).toBeVisible();
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

async function seedQuotes(): Promise<void> {
  await control('/clock', { iso: OPEN });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
}

test('public pages', async ({ page }) => {
  await seedQuotes();
  for (const [name, path] of [
    ['login', '/login'],
    ['register', '/register'],
    ['about', '/about'],
    ['third-party-notices', '/third-party-notices'],
  ] as const) {
    await page.goto(path);
    await ready(page);
    await shot(page, name);
  }
});

test('signed in: empty portfolio, terminal, ticket states, orders, activity', async ({
  page,
  context,
}) => {
  await seedQuotes();
  await register(page);
  await ready(page);
  await shot(page, 'portfolio-empty');
  await page.goto('/orders');
  await ready(page);
  await shot(page, 'orders-empty');
  await page.goto('/activity');
  await ready(page);
  await shot(page, 'activity-empty');

  // an unknown address for a signed-out visitor goes to the login page, so the 404 page is captured signed in
  await page.goto('/this-page-does-not-exist');
  await shot(page, 'not-found');

  await page.goto('/instruments/AAPL');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 30_000 });
  await shot(page, 'terminal-stock');
  await page.goto('/instruments/BTC-USD');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 30_000 });
  await shot(page, 'terminal-crypto');

  // ticket: form, review, result (a market buy of 0.0025 BTC)
  await openTicket(page);
  await enterQty(page, '0.0025');
  await expect(page.getByTestId('review-button')).toBeEnabled({ timeout: 15_000 });
  await shot(page, 'ticket-form');
  await page.getByTestId('review-button').click();
  await expect(page.getByTestId('confirm-button')).toBeVisible();
  await shot(page, 'ticket-review');
  await page.getByTestId('confirm-button').click();
  await expect(page.getByTestId('result-filled')).toBeVisible();
  await shot(page, 'ticket-result');
  await page.getByTestId('result-close').click();

  await activity(context);
  await page.goto('/portfolio');
  await ready(page);
  await shot(page, 'portfolio-activity');
  await page.goto('/orders');
  await ready(page);
  await shot(page, 'orders-history');
  await page.goto('/activity');
  await ready(page);
  await shot(page, 'activity');
  await page.goto('/instruments/BTC-USD');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 30_000 });
  await shot(page, 'terminal-crypto-with-orders');
});

test('stale quote and unavailable states', async ({ page, context }) => {
  await seedQuotes();
  await register(page);
  await placeOrder(context, {
    symbol: 'AAPL',
    side: 'BUY',
    type: 'MARKET',
    qty: '10',
    referencePrice: '190.00',
  });
  await setQuote('AAPL', '189.95', '190.00', { ageSeconds: 3600 });
  await page.goto('/instruments/AAPL');
  await ready(page);
  await shot(page, 'terminal-stale');
  await page.goto('/portfolio');
  await ready(page);
  await shot(page, 'portfolio-stale');
  await control('/quote', { symbol: 'AAPL', clear: true });
  await page.goto('/portfolio');
  await ready(page);
  await shot(page, 'portfolio-incomplete');
  await page.goto('/instruments/AAPL');
  await ready(page);
  await shot(page, 'terminal-unavailable');
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
});

/** Opens the order ticket: on a phone the bottom sheet opens from the Buy action; on a wide screen the ticket is always there. */
async function openTicket(page: Page): Promise<void> {
  const buy = page.getByTestId('action-buy');
  if (await buy.isVisible().catch(() => false)) await buy.click();
  await expect(page.getByTestId('ticket-qty')).toBeVisible();
}

/** A believable history: a market buy, a partial exit, a resting limit BUY and a rejected order. */
async function activity(context: BrowserContext): Promise<void> {
  await placeOrder(context, {
    symbol: 'AAPL',
    side: 'BUY',
    type: 'MARKET',
    qty: '10',
    referencePrice: '190.00',
  });
  await placeOrder(context, {
    symbol: 'BTC-USD',
    side: 'SELL',
    type: 'MARKET',
    qty: '0.001',
    referencePrice: '89990.00',
  });
  await placeOrder(context, {
    symbol: 'BTC-USD',
    side: 'BUY',
    type: 'LIMIT',
    qty: '0.0025',
    limitPrice: '88000.00',
    tif: 'GTC',
  });
  // a rejected order (more cash than the account has) is recorded too
  const res = await context.request.post(`${API_ORIGIN}/v1/orders`, {
    headers: {
      Origin: WEB_ORIGIN,
      'Idempotency-Key': `m11-${Date.now().toString(36)}`,
      'Content-Type': 'application/json',
    },
    data: { symbol: 'AAPL', side: 'BUY', type: 'MARKET', qty: '5000', referencePrice: '190.00' },
  });
  expect([200, 201, 422]).toContain(res.status());
}
