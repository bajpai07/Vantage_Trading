// M12 (D-120): the public home page for signed-out visitors, the sign-in tabs and the chart style switch.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { LANDING_FACTS } from '../src/lib/landing-facts';
import { register, setQuote } from './helpers';

test('a signed-out visitor sees the home page; a signed-in one is sent to the portfolio by the server', async ({
  page,
}) => {
  const res = await page.request.get('/', { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()['content-security-policy']).toContain("style-src 'self' 'nonce-");
  expect(await res.text()).not.toMatch(/ style="/); // no inline style in the served page
  await register(page);
  const authed = await page.request.get('/', { maxRedirects: 0 });
  expect(authed.status()).toBe(307);
  expect(authed.headers()['location']).toContain('/portfolio');
  // control: a private page is still protected from a signed-out visitor
  await page.context().clearCookies();
  expect((await page.request.get('/portfolio', { maxRedirects: 0 })).status()).toBe(307);
});

for (const [width, height] of [
  [1440, 900],
  [1280, 800],
  [390, 844],
] as const) {
  test(`home page at ${String(width)}x${String(height)}: honest labels, working FAQ, no overflow, no CSP or axe problem`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // axe measures the finished page, not a fade
    await page.goto('/');
    const main = page.locator('main');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Risk nothing.');
    await expect(main).toContainText('Virtual money, not real trading.');
    await expect(main).toContainText(LANDING_FACTS.unitTests);
    await expect(main).toContainText(`${LANDING_FACTS.e2eTests} end-to-end`);
    await expect(main).not.toContainText(/real market data/i);
    const first = page.getByRole('button', { name: 'Is this real money?' });
    const second = page.getByRole('button', { name: 'What if I click Buy twice?' });
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(second).toHaveAttribute('aria-expanded', 'false');
    await second.click();
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(main).toContainText('idempotency key');
    // M13 S6/S6b: no drawn mock; since D-139 the hero is a real screenshot labelled "Simulated data" (hidden on a phone);
    // "Try the demo" is the one primary action, and the page is short
    await expect(page.getByTestId('landing-mockup')).toHaveCount(0);
    await expect(page.getByTestId('example-ledger')).toContainText('Example entry');
    await expect(page.getByTestId('demo-button')).toBeVisible();
    await expect(page.getByTestId('demo-button')).toHaveCSS('background-color', 'rgb(255, 176, 0)');
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    expect(tall).toBeLessThanOrEqual(width >= 1280 ? 2000 : 4200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual(
      [],
    );
    expect(errors).toEqual([]);
  });
}

test('one click on the home page creates a demo account and opens the portfolio; the password is not leaked', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('demo-section')).toContainText('adult');
  await expect(page.getByTestId('demo-section')).toContainText('accept the terms');
  const bodies: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/v1/auth/register')) bodies.push(r.postData() ?? '');
  });
  await page.getByTestId('demo-button').click();
  await page.waitForURL('**/portfolio');
  expect(bodies).toHaveLength(1);
  const sent = JSON.parse(bodies[0] ?? '{}') as { email: string; password: string };
  expect(sent.email).toMatch(/@demo\.invalid$/);
  expect(page.url()).not.toContain(sent.password);
  expect(await page.content()).not.toContain(sent.password);
});

test('the sign-in card has tabs that link the two routes', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByTestId('auth-tab-login')).toHaveAttribute('aria-current', 'page');
  await page.getByTestId('auth-tab-register').click();
  await page.waitForURL('**/register');
  await expect(page.getByTestId('auth-tab-register')).toHaveAttribute('aria-current', 'page');
});

test('the chart opens with candles; the switch goes to Line and back with the same legend, and is kept between symbols', async ({
  page,
}) => {
  await setQuote('BTC-USD', '89990.00', '90010.00');
  await setQuote('ETH-USD', '3000.00', '3001.00');
  await register(page);
  await page.goto('/instruments/BTC-USD');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 20_000 });
  const candles = page.getByTestId('chart-kind-candles');
  const line = page.getByTestId('chart-kind-line');
  await expect(candles).toHaveText('Candles');
  await expect(line).toHaveText('Line');
  await expect(candles).toHaveAttribute('aria-pressed', 'true');
  await expect(line).toHaveAttribute('aria-pressed', 'false');
  const close = await page.getByTestId('legend-c').textContent();
  // every timeframe opens with candles
  for (const interval of ['1m', '5m', '1h', '4h', '1d', '15m']) {
    await page.getByTestId(`interval-${interval}`).click();
    await expect(page.getByTestId('chart-ready')).toHaveAttribute(
      'aria-label',
      /^Candlestick chart/,
    );
  }
  await line.click();
  await expect(line).toHaveAttribute('aria-pressed', 'true');
  await expect(candles).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('chart-ready')).toHaveAttribute('aria-label', /^Line chart/);
  await expect(page.getByTestId('legend-c')).toHaveText(close ?? '');
  // the choice lasts for the visit: another symbol, reached inside the app, keeps it
  await page.locator('[data-testid="watch-row"][data-symbol="ETH-USD"] a').click();
  await page.waitForURL('**/instruments/ETH-USD');
  await expect(line).toHaveAttribute('aria-pressed', 'true');
  await candles.click();
  await expect(candles).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('chart-ready')).toHaveAttribute('aria-label', /^Candlestick chart/);
  // control: nothing is stored, a reload starts with candles
  await line.click();
  await page.reload();
  await expect(candles).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
});

test('reduced motion stops every animation; without it the page does animate (control)', async ({
  page,
}) => {
  const running = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => a instanceof CSSAnimation && a.playState === 'running').length,
    );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/login');
  await expect.poll(running).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of ['/login', '/']) {
    await page.goto(path);
    await page.waitForTimeout(300);
    expect(await running(), path).toBe(0);
  }
});

// M13 S7: the home page does not shift while it loads (budget: below 0.1), at the three sizes of the brief
for (const [width, height] of [
  [1440, 900],
  [1280, 800],
  [390, 844],
] as const) {
  test(`home page at ${String(width)}x${String(height)}: cumulative layout shift is below 0.1`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByTestId('demo-button')).toBeVisible();
    await page.waitForLoadState('networkidle');
    const cls = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let sum = 0;
          const po = new PerformanceObserver((list) => {
            for (const e of list.getEntries() as unknown as {
              value: number;
              hadRecentInput: boolean;
            }[])
              if (!e.hadRecentInput) sum += e.value;
          });
          po.observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve(sum), 1500);
        }),
    );
    expect(cls).toBeLessThan(0.1);
  });
}

// M13 S6b (D-139): the real terminal screenshot on the home, sign-in and register pages
for (const path of ['/', '/login', '/register']) {
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
  ] as const) {
    test(`${path} at ${String(width)}x${String(height)}: the terminal picture is loaded, labelled and on the first screen`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const shot = page.getByTestId('hero-shot');
      await expect(shot).toContainText('Simulated data');
      const img = shot.getByRole('img', { name: /VANTAGE terminal with simulated data/ });
      await expect(img).toHaveAttribute('width', '1440');
      await expect(img).toHaveAttribute('height', '900');
      await expect
        .poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth >= i.width))
        .toBe(true);
      expect(await img.evaluate((i: HTMLImageElement) => i.currentSrc)).toMatch(
        /\/_next\/static\/.*\.avif$/,
      );
      await expect(shot).toBeInViewport({ ratio: path === '/' ? 0.9 : 1 });
      await expect(page.getByTestId('example-ledger')).toBeInViewport({ ratio: 1 });
    });
  }
  test(`${path} on a phone: no terminal picture is shown or downloaded`, async ({ page }) => {
    const images: string[] = [];
    page.on('request', (r) => /terminal-\d+.*\.(avif|webp)/.test(r.url()) && images.push(r.url()));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('hero-shot')).toBeHidden();
    expect(images).toEqual([]);
  });
}
