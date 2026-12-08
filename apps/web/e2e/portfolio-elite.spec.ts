// M13 S3b: the portfolio's hero, compact first-run bar and layout; screenshots of an empty demo account and one with
// sample activity; no overflow, no accessibility violations and little layout shift at three sizes.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { control, setQuote, shotPath } from './helpers';

const SHOTS = '../../docs/phase-reports/m13';
const WHEN = process.env.SHOT_STAGE ?? 'after';

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

test('screenshots: an empty demo account, then the same account with sample activity', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByTestId('demo-button').click();
  await page.waitForURL('**/portfolio');
  await expect(page.getByTestId('sample-activity-button')).toBeVisible();
  await expect(page.getByTestId('lots-empty')).toBeVisible();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: shotPath(`${SHOTS}/s3b-empty-1440x900-${WHEN}.png`) });

  await page.getByTestId('sample-activity-button').click();
  await expect(page.getByTestId('sample-message')).toContainText('Sample activity created');
  await page.reload();
  await expect(page.getByTestId('lot-row').first()).toBeVisible();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: shotPath(`${SHOTS}/s3b-sample-1440x900-${WHEN}.png`) });
});

const violations = async (page: Page): Promise<string[]> => {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
  [1024, 768],
] as const) {
  test(`hero, first-run bar and layout at ${String(width)}x${String(height)}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number };
      w.cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as unknown as { value: number; hadRecentInput: boolean };
          if (!shift.hadRecentInput) w.cls += shift.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/login');
    await page.getByTestId('demo-button').click();
    await page.waitForURL('**/portfolio');
    await page.reload();
    await expect(page.getByTestId('sample-activity-button')).toBeEnabled();
    await expect(page.getByTestId('lots-empty')).toBeVisible();

    // total equity is the largest text on the screen
    const sizes = await page.getByTestId('portfolio').evaluate((root) => {
      const px = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
      const hero = root.querySelector('.pf-hero');
      const others = [...root.querySelectorAll('*')].filter((el) => !hero?.contains(el));
      return { hero: hero === null ? 0 : px(hero), next: Math.max(...others.map(px)) };
    });
    expect(sizes.hero).toBe(48);
    expect(sizes.next).toBeLessThan(sizes.hero);
    // one compact bar, not two cards
    expect((await page.getByTestId('demo-welcome').boundingBox())?.height).toBeLessThanOrEqual(64);
    // the screen uses the window: at most the page padding on each side
    const box = await page.getByTestId('portfolio').boundingBox();
    expect(box?.x).toBeLessThanOrEqual(8);
    expect(width - ((box?.x ?? 0) + (box?.width ?? 0))).toBeLessThanOrEqual(24);

    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(over).toBeLessThanOrEqual(0);
    expect(await violations(page)).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.1);
    // the panel keys still work
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Alt+2');
    await expect(page.locator('#allocation')).toBeFocused();
  });
}
