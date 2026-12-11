// M13 S3 end to end: the portfolio panels against the real API and database: equity curve, allocation, performance,
// open lots (FIFO), P&L contribution; no overflow at three widths; no accessibility violations.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BUY_AAPL_10, control, placeOrder, register, setQuote, shotPath } from './helpers';

const OPEN = '2026-11-10T15:00:00.000Z';
const SHOTS = '../../docs/phase-reports/m13';

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async () => {
  await control('/clock', { iso: OPEN });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

const violations = async (page: Page): Promise<string[]> => {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};

const BTC = {
  symbol: 'BTC-USD',
  side: 'BUY',
  type: 'MARKET',
  qty: '0.0025',
  referencePrice: '90010.00',
};

/** Eight trading days of equity, made up for the test (the chart draws whatever the table holds). */
const DAYS = ['10-28', '10-29', '10-30', '11-02', '11-03', '11-04', '11-05', '11-09'].map(
  (d, i) => ({ date: `2026-${d}`, equity: `${String(10000 + i * 7)}.00` }),
);

test('the panels show the server figures; a sale consumes the oldest lot', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const { email } = await register(page);
  await expect(page.getByTestId('lots-empty')).toBeVisible();
  await placeOrder(context, BUY_AAPL_10);
  await placeOrder(context, BTC);
  await placeOrder(context, BTC);
  await setQuote('AAPL', '195.00', '195.05');
  await control('/snapshots', { email, rows: DAYS });
  await page.reload();

  const lots = page.getByTestId('lot-row');
  await expect(lots).toHaveCount(3);
  await expect(lots.nth(0)).toContainText('AAPL');
  await expect(lots.nth(0).getByTestId('lot-cost')).toHaveText('1,900.40'); // a round cost keeps its two decimals
  await expect(lots.nth(1).getByTestId('lot-cost')).toHaveText('225.137525');
  await expect(page.getByTestId('lots-total')).toContainText('2,350.67505');

  await expect(page.getByTestId('allocation-row')).toHaveCount(3);
  await expect(page.getByTestId('allocation-table')).toContainText('USD cash');
  await expect(page.getByTestId('performance-panel')).toContainText(
    'Best open positionAAPL +2.61%',
  );
  await expect(page.getByTestId('performance-panel')).toContainText('Worst open positionBTC-USD');
  await expect(page.getByTestId('contribution-row')).toHaveCount(4); // two positions, realised, fees
  await expect(page.getByTestId('contribution-net')).toContainText('NET');

  const chart = page.getByTestId('equity-chart');
  await expect(chart).toHaveAttribute('data-points', '8');
  await expect(chart.locator('canvas').first()).toBeVisible();
  await page.getByTestId('equity-range-1W').click();
  await expect(chart).toHaveAttribute('data-points', '4'); // 11-03, 11-04, 11-05, 11-09
  await page.getByTestId('equity-range-3M').click();
  await expect(chart).toHaveAttribute('data-points', '8');
  await page.mouse.move(0, 0);
  await page.screenshot({ path: shotPath(`${SHOTS}/s3-portfolio-1440x900.png`) });
  await page.screenshot({
    path: shotPath(`${SHOTS}/s3-portfolio-1440x900-fullpage.png`),
    fullPage: true,
  });
  expect(await violations(page)).toEqual([]);

  // sell one BTC lot's worth: the older of the two goes
  const before = await lots.nth(2).locator('td').first().getAttribute('title');
  await placeOrder(context, { ...BTC, side: 'SELL', referencePrice: '89990.00' });
  await page.reload();
  await expect(lots).toHaveCount(2);
  expect(await lots.nth(1).locator('td').first().getAttribute('title')).toBe(before);
  expect(errors).toEqual([]);
});

test('allocation: cash is neutral, five positions have their own colour, the rest are "Other"', async ({
  page,
  context,
}) => {
  await register(page);
  const buys = [
    ['AAPL', '10', '190.00'],
    ['NVDA', '8', '140.00'],
    ['ETH-USD', '0.3', '3000.00'],
    ['BTC-USD', '0.008', '90010.00'],
    ['SOL-USD', '4', '150.00'],
    ['XRP-USD', '700', '0.50'],
    ['DOGE-USD', '1000', '0.20'],
  ] as const;
  for (const [symbol, qty, price] of buys) {
    await setQuote(symbol, price, price);
    await placeOrder(context, { ...BTC, symbol, qty, referencePrice: price });
  }
  await page.reload();
  const rows = page.getByTestId('allocation-row');
  await expect(rows).toHaveCount(8);
  await expect(page.getByTestId('allocation-other')).toHaveText('Other (2 positions)');

  const colours = await page.getByTestId('allocation').evaluate((root) => {
    const fill = (e: Element | null) => (e === null ? '' : getComputedStyle(e).fill);
    return {
      bar: [...root.querySelectorAll('[data-segment]')].map((e) => [
        e.getAttribute('data-segment'),
        getComputedStyle(e).stroke,
      ]),
      legend: [...root.querySelectorAll('[data-asset]')].map((e) => [
        e.getAttribute('data-asset'),
        fill(e.querySelector('[data-swatch] rect')),
      ]),
    };
  });
  // cash, five positions, one "Other": seven segments, seven different colours
  expect(colours.bar).toHaveLength(7);
  expect(new Set(colours.bar.map(([, c]) => c)).size).toBe(7);
  const legend = new Map(colours.legend as [string, string][]);
  const bar = new Map(colours.bar as [string, string][]);
  for (const [name, colour] of legend) expect(colour, name).toBe(bar.get(name) ?? bar.get('other'));
  expect([...legend.keys()].filter((n) => !bar.has(n))).toHaveLength(2);

  await page.mouse.move(0, 0);
  await page.screenshot({ path: shotPath(`${SHOTS}/s3-allocation-1440x900.png`) });
  expect(await violations(page)).toEqual([]);
});

test('with no history the chart area keeps its size, with the starting balance as a baseline', async ({
  page,
  context,
}) => {
  await register(page);
  await placeOrder(context, BUY_AAPL_10);
  await page.reload();
  const area = page.getByTestId('equity-baseline');
  await expect(area.getByTestId('equity-start')).toHaveText('Start 10,000.00');
  await expect(page.getByTestId('equity-curve-empty')).toHaveText('Awaiting first daily snapshot');
  expect((await area.boundingBox())?.height).toBe(260);
  await expect(page.getByTestId('updated-at')).toHaveText(
    /^Updated 2026-11-10 15:00:00 UTC · oldest price 2026-11-10 \d\d:\d\d:\d\d UTC$/,
  );
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByTestId('metric-equity')).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

for (const [width, height] of [
  [1280, 800],
  [1024, 768],
  [390, 844],
] as const) {
  test(`no sideways overflow at ${String(width)}x${String(height)}`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await register(page);
    await placeOrder(context, BUY_AAPL_10);
    await placeOrder(context, BTC);
    await page.reload();
    await expect(page.getByTestId('lot-row')).toHaveCount(2);
    const over = await page.evaluate(() => {
      const wide = document.documentElement.scrollWidth - window.innerWidth;
      // a panel may scroll inside itself; it may not stick out of the window
      const out = [...document.querySelectorAll('.pn')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.right > window.innerWidth + 1;
      });
      return { wide, panels: out.length };
    });
    expect(over).toEqual({ wide: 0, panels: 0 });
    expect(await violations(page)).toEqual([]);
    await page.screenshot({
      path: shotPath(`${SHOTS}/s3-portfolio-${String(width)}x${String(height)}.png`),
    });
  });
}
