// M13 S7: the final accessibility pass. axe on every screen at four sizes, zero violations of any impact (not only serious and
// critical), with the WCAG 2.0, 2.1 and 2.2 AA rules. Signed-out pages first, then the signed-in screens; the terminal also
// with each tab of the short-window blotter open.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { control, register, setQuote } from './helpers';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
] as const;

async function violations(page: Page, where: string): Promise<string[]> {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return r.violations.map(
    (v) =>
      `${where}: ${v.id} (${v.impact ?? '?'}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
  );
}

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

for (const size of SIZES) {
  const at = `${String(size.width)}x${String(size.height)}`;

  test(`axe, signed out, ${at}: home, sign-in, register, about, notices`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // axe measures the finished page, not a fade
    const found: string[] = [];
    for (const path of ['/', '/login', '/register', '/about', '/third-party-notices']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      found.push(...(await violations(page, `${at} ${path}`)));
    }
    expect(found).toEqual([]);
  });

  test(`axe, signed in, ${at}: portfolio, orders, activity, ledger, terminal`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await register(page);
    const found: string[] = [];
    for (const path of ['/portfolio', '/orders', '/activity', '/ledger']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      found.push(...(await violations(page, `${at} ${path}`)));
    }
    await page.goto('/ledger');
    await page.getByTestId('reconcile-run').click();
    await expect(page.getByTestId('reconcile-badge')).toHaveText('BALANCED');
    found.push(...(await violations(page, `${at} /ledger after a run`)));
    await page.goto('/instruments/BTC-USD');
    await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 20_000 });
    // one panel at a time at 1100 px and below: the book is a tab there
    if (size.width > 1100)
      await expect(page.getByTestId('depth-ready')).toBeVisible({ timeout: 20_000 });
    found.push(...(await violations(page, `${at} /instruments/BTC-USD`)));
    for (const tab of ['positions', 'orders', 'fills', 'ticks']) {
      const button = page.getByTestId(`blotter-tab-${tab}`);
      if (!(await button.isVisible())) continue;
      await button.click();
      found.push(...(await violations(page, `${at} terminal, blotter ${tab}`)));
    }
    expect(found).toEqual([]);
  });
}
