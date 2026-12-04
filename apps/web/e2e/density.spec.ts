// Auto density (M13): compact in a short window until the user chooses; the choice is a cookie the server reads, so the
// first paint is right. Also measures how much of the blotter and Depth is on screen, before and after.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { BUY_AAPL_10, control, placeOrder, register, setQuote, shotPath } from './helpers';

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
});

const open = async (page: Page): Promise<void> => {
  await page.goto('/instruments/AAPL');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('depth-table')).toBeVisible();
};
const bodySize = (page: Page): Promise<string> =>
  page.evaluate(() => getComputedStyle(document.body).fontSize);
const setCookie = (page: Page, value: string) =>
  page.context().addCookies([{ name: 'vantage_density', value, url: page.url() }]);

/** Depth rows and blotter pixels that can be seen without scrolling anything. */
const visible = (page: Page) =>
  page.evaluate(() => {
    const body = document.querySelector('section[data-pane="depth"]')?.getBoundingClientRect();
    const floor = Math.min(body?.bottom ?? 0, window.innerHeight);
    const rows = [
      ...document.querySelectorAll('[data-testid="depth-ask-row"], [data-testid="depth-bid-row"]'),
    ];
    const seen = rows.filter((r) => {
      const b = r.getBoundingClientRect();
      return b.bottom <= floor && b.top >= (body?.top ?? 0);
    }).length;
    const blotter = document
      .querySelector('[data-testid="terminal-bottom"]')
      ?.getBoundingClientRect();
    return {
      depthRows: `${String(seen)} of ${String(rows.length)}`,
      blotterPx: Math.max(
        0,
        Math.round(Math.min(blotter?.bottom ?? 0, window.innerHeight) - (blotter?.top ?? 0)),
      ),
    };
  });

for (const [width, height, auto] of [
  [1366, 768, '12px'],
  [1536, 730, '12px'],
  [1440, 900, '13px'],
] as const) {
  const size = `${String(width)}x${String(height)}`;
  test(`${size}: automatic density, with before and after`, async ({ page, context }) => {
    await page.setViewportSize({ width, height });
    await register(page);
    await placeOrder(context, BUY_AAPL_10);
    await open(page);
    await setCookie(page, 'comfortable'); // "before": what everyone without a choice used to get
    await open(page);
    await page.mouse.move(0, 0);
    expect(await bodySize(page)).toBe('13px');
    const before = await visible(page);
    await page.screenshot({
      path: shotPath(`../../docs/phase-reports/m13/density-${size}-before.png`),
    });
    await context.clearCookies({ name: 'vantage_density' });
    await open(page);
    await page.mouse.move(0, 0);
    expect(await bodySize(page)).toBe(auto);
    const after = await visible(page);
    await page.screenshot({
      path: shotPath(`../../docs/phase-reports/m13/density-${size}-after.png`),
    });
    process.stdout.write(`DENSITY ${size} ${JSON.stringify({ before, after })}\n`);
    expect(after.blotterPx).toBeGreaterThanOrEqual(before.blotterPx);
  });
}

test('a saved choice wins, is a Lax cookie, and is in the HTML the server sends', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await register(page);
  await open(page);
  await expect(page.getByTestId('density-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect((await context.cookies()).map((c) => c.name)).not.toContain('vantage_density');
  await page.getByTestId('density-toggle').click(); // to comfortable, in a short window
  expect(await bodySize(page)).toBe('13px');
  const cookie = (await context.cookies()).find((c) => c.name === 'vantage_density');
  expect([cookie?.value, cookie?.sameSite]).toEqual(['comfortable', 'Lax']);
  const html = await (await context.request.get('/portfolio')).text();
  expect(html).toMatch(/<html[^>]* data-density="comfortable"/);
  await open(page);
  expect(await bodySize(page)).toBe('13px');
  // back to automatic from the settings dialog
  await page.getByTestId('fkey-F9').click();
  await page.getByTestId('settings-density-auto').check();
  expect(await bodySize(page)).toBe('12px');
  await page.getByTestId('settings-close').click();
  expect((await context.cookies()).map((c) => c.name)).not.toContain('vantage_density');
});

test('a phone is not made compact by a short window', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await register(page);
  expect(await bodySize(page)).toBe('13px');
});
