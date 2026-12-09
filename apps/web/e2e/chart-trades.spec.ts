// S2b end to end: the user's fills, position and open orders on the chart, against the real API and database. A canvas cannot
// be queried, so the chart host records what it handed to the library (data-markers, data-lines).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { apiGet, control, enterQty, register, setQuote, shotPath } from './helpers';

const OPEN = '2026-11-10T15:00:00.000Z';
const SHOTS = '../../docs/phase-reports/m13';

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async () => {
  await control('/clock', { iso: OPEN });
  await setQuote('BTC-USD', '75450.00', '75470.00');
});

const canvas = (page: Page) => page.getByTestId('price-chart-canvas');

type Line = { kind: string; tone: string; label: string };
const lines = async (page: Page): Promise<Line[]> =>
  JSON.parse((await canvas(page).getAttribute('data-lines')) ?? '[]') as Line[];
const markers = async (page: Page): Promise<string[]> =>
  JSON.parse((await canvas(page).getAttribute('data-markers')) ?? '[]') as string[];

/** The server's own figures, written the way the app writes a signed string. */
async function serverPnl(context: BrowserContext): Promise<string> {
  const p = await apiGet<{
    positions: Array<{ symbol: string; unrealisedPnl: string; unrealisedPct: string }>;
  }>(context, '/v1/portfolio');
  const btc = p.positions.find((x) => x.symbol === 'BTC-USD');
  if (btc === undefined) return 'no position';
  const signed = (v: string): string =>
    v.startsWith('-') ? `−${v.slice(1)}` : /[1-9]/.test(v) ? `+${v}` : v;
  return `${signed(btc.unrealisedPnl)} (${signed(btc.unrealisedPct)}%)`;
}

async function marketOrder(page: Page, side: 'buy' | 'sell', qty: string): Promise<void> {
  await page.locator(`label:has([data-testid="side-${side}"])`).click();
  await enterQty(page, qty);
  await expect(page.getByTestId('review-button')).toBeEnabled({ timeout: 10_000 });
  await page.getByTestId('review-button').click();
  await page.getByTestId('confirm-button').click();
  await expect(page.getByTestId('result-filled')).toBeVisible();
  await page.getByTestId('result-close').click();
}

async function restingBuy(page: Page): Promise<void> {
  await page.locator('label:has([data-testid="side-buy"])').click();
  await page.locator('label:has([data-testid="kind-limit"])').click();
  await enterQty(page, '0.0025');
  await page.getByTestId('ticket-limit').fill('75200.00');
  await expect(page.getByTestId('review-button')).toBeEnabled({ timeout: 10_000 });
  await page.getByTestId('review-button').click();
  await page.getByTestId('confirm-button').click();
  await expect(page.getByTestId('result-accepted')).toBeVisible();
  await page.getByTestId('result-close').click();
}

async function violations(page: Page): Promise<string[]> {
  // from the top: with the page scrolled, the sticky bar covers part of whatever sits under it
  await page.evaluate(() => window.scrollTo(0, 0));
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: shotPath(`${SHOTS}/${name}.png`) });
}

test('buy, rest a limit order, cancel it, sell: markers, lines and strip follow without a reload', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await register(page);
  await page.goto('/instruments/BTC-USD');
  await expect(canvas(page)).toBeVisible();
  await expect(page.getByTestId('position-strip')).toHaveCount(0);
  expect(await markers(page)).toEqual([]);
  expect(await lines(page)).toEqual([]);

  // buy: a marker and the position line, with the server's P&L string
  await marketOrder(page, 'buy', '0.001');
  await expect.poll(() => markers(page)).toEqual(['BUY 0.001 @ 75,507.74']);
  await expect(page.getByTestId('position-strip')).toBeVisible();
  const pnl = await serverPnl(context);
  await expect.poll(async () => (await lines(page))[0]?.label).toBe(`LONG 0.001  P&L ${pnl}`);
  expect((await lines(page))[0]?.tone).toBe('loss');
  await expect(page.getByTestId('strip-pnl')).toHaveText(pnl);
  await expect(page.getByTestId('strip-qty')).toHaveText('0.001');
  await expect(page.getByTestId('chart-fill-list')).toContainText('BUY 0.001 @ 75,507.74');
  expect(await violations(page)).toEqual([]);
  await shot(page, 's2b-loss-1440x900');

  // the label follows the price
  await setQuote('BTC-USD', '75900.00', '75920.00');
  await expect.poll(async () => (await lines(page))[0]?.tone, { timeout: 15_000 }).toBe('gain');
  const gain = await serverPnl(context);
  await expect.poll(async () => (await lines(page))[0]?.label).toBe(`LONG 0.001  P&L ${gain}`);
  await shot(page, 's2b-profit-1440x900');
  await setQuote('BTC-USD', '75450.00', '75470.00');

  // a resting limit order: a second line; cancel: gone
  await restingBuy(page);
  const limit = 'LIMIT BUY 0.0025 @ 75,200.00';
  await expect.poll(async () => (await lines(page)).map((l) => l.label)).toContain(limit);
  await expect(page.getByTestId('chart-order-legend')).toContainText(`${limit} · reserved $`);
  await shot(page, 's2b-limit-1440x900');

  // "Trades" hides and shows markers and lines; the strip stays; the choice survives a reload
  const toggle = page.getByTestId('chart-trades');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect.poll(() => markers(page)).toEqual([]);
  await expect.poll(() => lines(page)).toEqual([]);
  await expect(page.getByTestId('chart-order-legend')).toHaveCount(0);
  await expect(page.getByTestId('position-strip')).toBeVisible();
  await page.reload();
  await expect(canvas(page)).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect.poll(async () => (await markers(page)).length).toBe(1);
  await expect.poll(async () => (await lines(page)).length).toBe(2);

  await page.getByTestId('blotter-tab-orders').click(); // M13 close-out: 1440x900 has the tabbed blotter too
  await page.getByTestId('bottom-tab-open').click();
  await page.getByTestId('cancel-button').click();
  await expect.poll(async () => (await lines(page)).map((l) => l.kind)).toEqual(['position']);
  await expect(page.getByTestId('chart-order-legend')).toHaveCount(0);

  // sell everything: the line and the strip go, a sell marker appears
  await marketOrder(page, 'sell', '0.001');
  await expect
    .poll(async () => (await markers(page)).map((m) => m.split(' ')[0]))
    .toContain('SELL');
  expect(await markers(page)).toHaveLength(2);
  await expect.poll(() => lines(page)).toEqual([]);
  await expect(page.getByTestId('position-strip')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('an order result left on screen does not make the page re-read in a loop', async ({
  page,
}) => {
  await register(page);
  await page.goto('/instruments/BTC-USD');
  await page.locator('label:has([data-testid="side-buy"])').click();
  await enterQty(page, '0.001');
  await expect(page.getByTestId('review-button')).toBeEnabled({ timeout: 10_000 });
  await page.getByTestId('review-button').click();
  await page.getByTestId('confirm-button').click();
  await expect(page.getByTestId('result-filled')).toBeVisible();
  let reads = 0;
  page.on('request', (r) => {
    if (/\/api\/v1\/(orders|executions|portfolio)/.test(r.url())) reads += 1;
  });
  await page.waitForTimeout(3000); // the result stays open
  // the ordinary polls in three seconds are well under this
  expect(reads).toBeLessThan(20);
});
