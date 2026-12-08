// M13 S5 end to end: the ledger screen against the real API and database: F6 and /ledger, the journal's lines and totals,
// filters, NOT RUN until a real run, then BALANCED with its time; no overflow; no accessibility violations.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BUY_AAPL_10, control, placeOrder, register, setQuote, shotPath } from './helpers';

const SHOTS = '../../docs/phase-reports/m13';

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

const axe = async (page: Page): Promise<string[]> => {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};

test('F6 and /ledger open it; the journal balances; the badge needs a real run', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await register(page);
  await placeOrder(context, BUY_AAPL_10);
  await placeOrder(context, {
    symbol: 'BTC-USD',
    side: 'BUY',
    type: 'MARKET',
    qty: '0.001',
    referencePrice: '90010.00',
  });
  await page.reload();
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('F6');
  await page.waitForURL('**/ledger');
  await page.goto('/portfolio');
  await page.getByTestId('search-input').fill('/ledger');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/ledger');

  const entries = page.getByTestId('journal-entry');
  await expect(entries).toHaveCount(3);
  // the golden BTC buy: cash leaves as 90.14506501, fee 0.09005501
  await expect(entries.nth(0)).toContainText('90.14506501');
  await expect(entries.nth(0)).toContainText('0.09005501');
  await expect(entries.nth(2)).toContainText('10,000.00');
  await expect(page.getByTestId('entry-unbalanced')).toHaveCount(0);
  const totals = page.getByTestId('journal-total').locator('td');
  expect(await totals.nth(0).innerText()).toBe(await totals.nth(1).innerText());

  const badge = page.getByTestId('reconcile-badge');
  await expect(badge).toHaveText('NOT RUN');
  await page.getByTestId('reconcile-run').click();
  await expect(badge).toHaveText('BALANCED');
  await expect(page.getByTestId('reconcile-time')).toHaveText('Run at 2026-11-10 15:00:00 UTC');
  await expect(page.getByTestId('reconcile-row')).toHaveCount(10);
  await expect(page.getByTestId('balances-table')).toContainText('CAPITAL · USD');

  await page.mouse.move(0, 0);
  await page.screenshot({ path: shotPath(`${SHOTS}/s5-ledger-1440x900.png`) });
  expect(await axe(page)).toEqual([]);

  await page.getByTestId('journal-filter-grants').click();
  await expect(entries).toHaveCount(1);
  await expect(page.getByTestId('journal-count')).toContainText('1 entry');
  await page.getByTestId('journal-filter-reservations').click();
  await expect(page.getByTestId('journal-empty')).toBeVisible();
  expect(errors).toEqual([]);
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
    await page.goto('/ledger');
    await expect(page.getByTestId('journal-entry')).toHaveCount(2);
    await page.getByTestId('reconcile-run').click();
    await expect(page.getByTestId('reconcile-badge')).toHaveText('BALANCED');
    const over = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth - window.innerWidth,
      panels: [...document.querySelectorAll('.pn')].filter(
        (e) => e.getBoundingClientRect().right > window.innerWidth + 1,
      ).length,
    }));
    expect(over).toEqual({ wide: 0, panels: 0 });
    if (width < 640) {
      // the amounts are on screen without scrolling the journal sideways
      const box = await page.getByTestId('journal-total').locator('td.num').last().boundingBox();
      expect((box?.x ?? width) + (box?.width ?? width)).toBeLessThanOrEqual(width);
    }
    await page.evaluate(() => window.scrollTo(0, 0)); // scrolled controls would sit under the sticky bars
    expect(await axe(page)).toEqual([]);
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: shotPath(`${SHOTS}/s5-ledger-${String(width)}x${String(height)}.png`),
    });
  });
}
