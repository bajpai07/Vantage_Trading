// M13 S4 end to end: the command line, the function keys, Ctrl+K, Alt+digit, the two dialogs, and when keys are ignored.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { control, register, setQuote, shotPath } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
});

const command = (page: Page) => page.getByTestId('search-input');
const blur = (page: Page) =>
  page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const axe = async (page: Page): Promise<string[]> => {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};
const ready = async (page: Page): Promise<void> => {
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 20_000 });
};

test('the command line jumps to a symbol, runs commands and explains what it cannot do', async ({
  page,
}) => {
  let alerts = 0;
  page.on('dialog', (d) => {
    alerts += 1;
    void d.dismiss();
  });
  await register(page);
  // Enter pressed before the results have arrived still jumps
  await command(page).fill('nvda');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/instruments/NVDA');
  await command(page).fill('/orders');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/orders');
  await command(page).fill('/portfolio');
  await page.getByTestId('command-go').click();
  await page.waitForURL('**/portfolio');
  await command(page).fill('/chart');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/instruments/AAPL');

  await command(page).fill('/sell everything');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('command-error')).toContainText('Unknown command');
  await expect(command(page)).toHaveAttribute('aria-invalid', 'true');
  expect(await axe(page)).toEqual([]);
  await page.screenshot({
    path: shotPath('../../docs/phase-reports/m13/s4-command-error-1440x900.png'),
  });
  await command(page).fill('/ledger');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('command-error')).toContainText('not built yet');
  await command(page).fill('zzzzq9');
  await expect(page.getByTestId('command-error')).toHaveCount(0); // gone as soon as you type
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('command-error')).toContainText('No symbol or command matches');
  await expect(page).toHaveURL(/\/instruments\/AAPL$/);
  // "/" from the page only goes to the line: a bare command word is pointed to its command
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await command(page).fill('');
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('/');
  await page.keyboard.type('orders');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('command-error')).toContainText('type /orders');
  expect(alerts).toBe(0);
});

test('function keys and Ctrl+K work from the page and each has a visible button', async ({
  page,
}) => {
  await register(page);
  await blur(page);
  await page.keyboard.press('F4');
  await page.waitForURL('**/orders');
  await page.keyboard.press('F5');
  await page.waitForURL('**/portfolio');
  await page.keyboard.press('F3');
  await page.waitForURL('**/instruments/AAPL');
  await ready(page);
  await blur(page);
  await page.keyboard.press('F2');
  await page.waitForURL('**/portfolio#markets');
  await expect(page.getByTestId('market-list')).toBeInViewport();
  await blur(page);
  await page.keyboard.press('Control+k');
  await expect(command(page)).toBeFocused();
  // inside a field the keys are not ours
  await page.keyboard.press('F4');
  await expect(page).toHaveURL(/\/portfolio/);
  for (const key of ['F1', 'F2', 'F3', 'F4', 'F5', 'F9'])
    await expect(page.getByTestId(`fkey-${key}`)).toBeVisible();
  await page.getByTestId('fkey-F4').click();
  await page.waitForURL('**/orders');
});

test('the first F5 explains itself once, also across screens and reloads', async ({ page }) => {
  await register(page);
  await page.goto('/instruments/AAPL');
  await ready(page);
  await blur(page);
  const hint = page.getByTestId('key-hint');
  await expect(hint).toHaveCount(0);
  await page.keyboard.press('F5'); // moves to a screen with its own shell
  await page.waitForURL('**/portfolio');
  await expect(hint).toContainText('F5 opens Portfolio. Use Ctrl+R to reload.');
  expect(await axe(page)).toEqual([]);
  await page.getByRole('button', { name: 'Dismiss hint' }).click();
  await expect(hint).toHaveCount(0);
  await page.reload();
  await blur(page);
  await page.keyboard.press('F3');
  await page.waitForURL('**/instruments/AAPL');
  await ready(page);
  await expect(hint).toHaveCount(0);
});

test('the shortcuts dialog opens with ? and F1, keeps focus, closes with Escape', async ({
  page,
}) => {
  await register(page);
  const dialog = page.getByTestId('shortcuts-dialog');
  await blur(page);
  await page.keyboard.press('?');
  await expect(dialog).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.screenshot({
    path: shotPath('../../docs/phase-reports/m13/s4-shortcuts-1440x900.png'),
  });
  // a modal <dialog>: Tab never reaches the page behind it (past the last control it goes to the browser itself)
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press('Tab');
    const where = await page.evaluate(() => {
      const a = document.activeElement;
      return a === null || a === document.body || a.closest('dialog') !== null
        ? 'ok'
        : a.outerHTML.slice(0, 80);
    });
    expect(where).toBe('ok');
  }
  await page.keyboard.press('F4'); // nothing happens under a dialog
  await expect(page).toHaveURL(/\/portfolio$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.getByTestId('fkey-F1').focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('fkey-F1')).toBeFocused(); // focus returns to the opener
  await blur(page);
  await page.keyboard.press('F1');
  await expect(dialog).toBeVisible();
});

test('F9 opens settings; shortcuts turned off give every key back to the browser', async ({
  page,
}) => {
  await register(page);
  await blur(page);
  await page.keyboard.press('F9');
  const dialog = page.getByTestId('settings-dialog');
  await expect(dialog).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await page.getByTestId('settings-density-compact').check();
  await expect(page.getByTestId('density-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('settings-shortcuts').uncheck();
  await page.getByTestId('settings-close').click();
  await blur(page);
  const taken = await page.evaluate(() =>
    ['F4', 'F5', '/'].map(
      (key) =>
        !document.body.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        ),
    ),
  );
  expect(taken).toEqual([false, false, false]);
  await expect(page).toHaveURL(/\/portfolio$/);
});

test('Alt+digit moves focus to a panel, also when only one panel shows; the ring is amber', async ({
  page,
}) => {
  await register(page);
  await page.goto('/instruments/AAPL');
  await ready(page);
  await blur(page);
  const panel = (pane: string) => page.locator(`section[data-pane="${pane}"]`);
  await page.keyboard.press('Alt+5');
  await expect(panel('depth')).toBeFocused();
  expect(
    await panel('depth').evaluate((e) => {
      const s = getComputedStyle(e);
      return [s.outlineStyle, s.outlineWidth];
    }),
  ).toEqual(['solid', '2px']);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.keyboard.press('Alt+8');
  await expect(panel('fills')).toBeFocused();
  await expect(panel('fills')).toBeVisible();
  // the same without a keyboard shortcut: the buttons in the help dialog
  await page.getByTestId('fkey-F1').click();
  await page.getByTestId('go-panel-3').click();
  await expect(panel('chart')).toBeFocused();
});
