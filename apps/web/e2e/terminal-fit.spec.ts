// M13 review: the terminal adapts to the height of the window. At the four sizes no panel overlaps another, no control is
// cut off or covered, the ticket keeps its natural height (the BUY button and its line are never under the book), and the
// page scrolls instead of squeezing. Also the density switch.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { control, enterQty, register, setQuote } from './helpers';

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
  await setQuote('DOGE-USD', '0.22140', '0.22150');
});

async function open(page: Page): Promise<void> {
  await page.goto('/instruments/BTC-USD');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('depth-ready')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('watch-price').first()).toBeVisible();
}

/** Overlapping panels, and controls that stick out of their panel (or of a scrolling area inside it). */
const problems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = [];
    const panels = [...document.querySelectorAll<HTMLElement>('.term-grid [data-pane]')];
    const name = (e: Element): string => e.getAttribute('data-pane') ?? '';
    for (const [i, a] of panels.entries()) {
      const x = a.getBoundingClientRect();
      if (x.width === 0 && x.height === 0) continue; // a panel the blotter tab strip has put away
      if (x.height < 60) out.push(`${name(a)}: only ${String(Math.round(x.height))} px high`);
      for (const b of panels.slice(i + 1)) {
        const y = b.getBoundingClientRect();
        if (
          x.left < y.right - 1 &&
          y.left < x.right - 1 &&
          x.top < y.bottom - 1 &&
          y.top < x.bottom - 1
        )
          out.push(`${name(a)} overlaps ${name(b)}`);
      }
      for (const c of a.querySelectorAll<HTMLElement>('button, a[href], input, select')) {
        const r = c.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1 || c.closest('dialog, .sr-only') !== null) continue;
        // inside a scrolling area the content may be scrolled away: then the area itself has to fit the panel
        let box: HTMLElement = c;
        for (let p = c.parentElement; p !== null && p !== a; p = p.parentElement) {
          if (/(auto|scroll)/.test(getComputedStyle(p).overflow)) box = p;
        }
        const k = box.getBoundingClientRect();
        if (
          k.left < x.left - 1 ||
          k.right > x.right + 1 ||
          k.top < x.top - 1 ||
          k.bottom > x.bottom + 1
        )
          out.push(`${name(a)}: ${c.getAttribute('data-testid') ?? c.tagName} is cut off`);
      }
    }
    for (const t of document.querySelectorAll<HTMLElement>('[data-testid="watch-row"] .truncate'))
      if (t.scrollWidth > t.clientWidth) out.push(`watch: ${t.textContent ?? ''} is truncated`);
    const ticket = document.querySelector<HTMLElement>('[data-pane="ticket"]');
    if (ticket !== null && ticket.scrollHeight > ticket.clientHeight + 1)
      out.push('the ticket does not have its natural height');
    const page_ = document.documentElement;
    if (page_.scrollWidth > page_.clientWidth) out.push('sideways page scroll');
    return out;
  });

async function buyIsClickable(page: Page): Promise<void> {
  const buy = page.getByTestId('review-button');
  await buy.scrollIntoViewIfNeeded();
  await expect(buy).toBeInViewport({ ratio: 1 });
  const onTop = await buy.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  expect(onTop, 'nothing is drawn over the button').toBe(true);
  await expect(page.getByText('IDEMPOTENT · LEDGER-BACKED')).toBeInViewport({ ratio: 1 });
}

for (const [width, height] of [
  [1366, 768],
  [1536, 730],
  [1920, 1080],
  [1440, 900],
] as const) {
  test(`${String(width)}x${String(height)}: nothing overlaps or is cut, and BUY can be clicked`, async ({
    page,
  }) => {
    await register(page);
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await problems(page)).toEqual([]);
    if (height >= 1080)
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight),
        'a tall window does not scroll',
      ).toBeLessThanOrEqual(height);
    await enterQty(page, '0.001');
    await expect(page.getByTestId('estimate-total')).toHaveText('90.14506501');
    // the first screen already shows the button: no scrolling needed to trade
    await expect(page.getByTestId('review-button')).toBeInViewport({ ratio: 1 });
    await buyIsClickable(page);
    // the tallest ticket (a limit order) still has its natural height
    await page.locator('label:has([data-testid="kind-limit"])').click();
    await page.getByTestId('ticket-limit').fill('80000.00');
    await expect(page.getByTestId('review-button')).toBeEnabled();
    expect(await problems(page)).toEqual([]);
    await buyIsClickable(page);
    await page.getByTestId('review-button').click(); // a real click, not intercepted
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('result-accepted')).toBeVisible();
    await page.getByTestId('result-close').click();
    await expect(page.getByTestId('open-order-row')).toHaveCount(1);
    expect(await problems(page)).toEqual([]);
  });
}

test('density: comfortable by default, the switch makes it compact and the choice survives a reload', async ({
  page,
}) => {
  await register(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  const sizes = (): Promise<string[]> =>
    page.evaluate(() => [
      getComputedStyle(document.body).fontSize,
      getComputedStyle(document.body).lineHeight,
      `${String(document.querySelector('[data-testid="ticket-qty"]')?.getBoundingClientRect().height)}px`,
    ]);
  expect(await sizes()).toEqual(['13px', '18px', '32px']);
  await page.getByTestId('density-toggle').click();
  await expect(page.getByTestId('density-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(await sizes()).toEqual(['12px', '16px', '26px']);
  await page.reload();
  await open(page);
  await expect(page.getByTestId('density-toggle')).toHaveAttribute('aria-pressed', 'true');
  expect(await sizes()).toEqual(['12px', '16px', '26px']);
});

test('control: the check reports an overlap, a cut control and a squeezed ticket', async ({
  page,
}) => {
  await register(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  // the book pulled up over the ticket, the ticket squeezed: what the review found at 722 px
  await page.evaluate(() => {
    const set = (pane: string, prop: string, value: string): void =>
      document
        .querySelector<HTMLElement>(`[data-pane="${pane}"]`)
        ?.style.setProperty(prop, value, 'important');
    set('depth', 'margin-top', '-200px');
    set('ticket', 'height', '150px');
    set('ticket', 'overflow', 'hidden');
  });
  const found = (await problems(page)).join('\n');
  expect(found).toContain('ticket overlaps depth');
  expect(found).toContain('review-button is cut off');
  expect(found).toContain('the ticket does not have its natural height');
});

// M13 S7 (D-137, amended): on a window shorter than 960 px the bottom blotter is one tabbed panel, and the whole terminal, with the
// blotter's own tab strip, fits the first screen.
const BLOTTER = ['positions', 'orders', 'fills', 'ticks'] as const;
for (const [width, height] of [
  [1366, 768],
  [1280, 800],
  [1440, 900],
  [1280, 720],
] as const) {
  test(`${String(width)}x${String(height)}: a tabbed blotter, all four tabs on the first screen, BUY never hidden`, async ({
    page,
  }) => {
    await register(page);
    await page.setViewportSize({ width, height });
    await open(page);
    const tabs = page.getByTestId('blotter-tabs');
    await expect(tabs).toBeVisible();
    for (const pane of BLOTTER)
      await expect(page.getByTestId(`blotter-tab-${pane}`)).toBeInViewport({ ratio: 1 });
    // exactly one blotter panel at a time, and it is fully on the first screen
    for (const pane of BLOTTER) {
      await page.getByTestId(`blotter-tab-${pane}`).click();
      await expect(page.getByTestId(`blotter-tab-${pane}`)).toHaveAttribute('aria-pressed', 'true');
      for (const other of BLOTTER)
        await expect(page.locator(`.term-blot [data-pane="${other}"]`)).toBeVisible({
          visible: other === pane,
        });
      // from 768 px up the whole panel fits the first screen; below that its first rows do and the page scrolls for the rest
      await expect(page.locator(`.term-blot [data-pane="${pane}"]`)).toBeInViewport({
        ratio: height >= 768 ? 1 : 0.5,
      });
      expect(await problems(page), pane).toEqual([]);
    }
    // the ticket and the book are on the first screen too, with their button and line
    await enterQty(page, '0.001');
    await expect(page.getByTestId('estimate-total')).toHaveText('90.14506501');
    await expect(page.getByTestId('review-button')).toBeInViewport({ ratio: 1 });
    await buyIsClickable(page);
    await expect(page.locator('[data-pane="depth"]')).toBeInViewport({ ratio: 1 });
    await page.locator('label:has([data-testid="kind-limit"])').click();
    await page.getByTestId('ticket-limit').fill('80000.00');
    await expect(page.getByTestId('review-button')).toBeEnabled();
    await buyIsClickable(page);
    expect(await problems(page)).toEqual([]);
    // a placed order shows in the Open orders tab, with its count on the tab
    await page.getByTestId('review-button').click();
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('result-accepted')).toBeVisible();
    await page.getByTestId('result-close').click();
    await expect(page.getByTestId('blotter-tab-orders')).toHaveText('Open orders (1)');
    await page.getByTestId('blotter-tab-orders').click();
    await expect(page.getByTestId('open-order-row')).toHaveCount(1);
    // Alt+8 (Recent fills) brings a hidden blotter panel forward
    await page.getByTestId('blotter-tab-positions').click();
    await page.keyboard.press('Alt+8');
    await expect(page.getByTestId('blotter-tab-fills')).toHaveAttribute('aria-pressed', 'true');
  });
}

test('control: at 960 px and taller the blotter is not tabbed, all four panels are side by side', async ({
  page,
}) => {
  await register(page);
  await page.setViewportSize({ width: 1440, height: 960 });
  await open(page);
  await expect(page.getByTestId('blotter-tabs')).toBeHidden();
  for (const pane of BLOTTER)
    await expect(page.locator(`.term-blot [data-pane="${pane}"]`)).toBeVisible();
});
