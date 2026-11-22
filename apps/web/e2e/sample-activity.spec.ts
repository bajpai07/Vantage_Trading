// M11 T5 (D-118, D-119): "Add sample activity", the first-run hint, and the share metadata. The flag-off control lives in
// always-open.spec.ts (that profile runs with DEMO_ACCOUNTS=off).
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { WEB_ORIGIN, apiGet, control, counts, reconcile, register, setQuote } from './helpers';

const OPEN = '2026-11-10T15:00:00.000Z'; // a Tuesday, NYSE open

test.beforeEach(async () => {
  await control('/clock', { iso: OPEN });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

interface Demo {
  email: string;
  password: string;
}

/** Presses "Try the demo" and returns the generated address and password (captured from the request, never printed). */
async function demo(page: Page): Promise<Demo> {
  const got: Demo = { email: '', password: '' };
  page.on('request', (req) => {
    if (req.url().endsWith('/api/v1/auth/register') && req.method() === 'POST') {
      const b = JSON.parse(req.postData() ?? '{}') as { email?: string; password?: string };
      got.email = b.email ?? '';
      got.password = b.password ?? '';
    }
  });
  await page.goto('/login');
  await page.getByTestId('demo-button').click();
  await page.waitForURL('**/portfolio');
  return got;
}

async function serious(page: Page): Promise<string[]> {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

const orders = (context: BrowserContext) =>
  apiGet<{
    orders: Array<{
      symbol: string;
      side: string;
      type: string;
      status: string;
      reservedUsd: string;
    }>;
  }>(context, '/v1/orders');

test.describe('first-run hint (D-119 UI)', () => {
  test('after "Try the demo" the portfolio points at the watchlist and the About page; a normal account has no hint (control)', async ({
    page,
  }) => {
    await demo(page);
    const welcome = page.getByTestId('demo-welcome');
    await expect(welcome).toBeVisible();
    await expect(page.getByTestId('demo-welcome-watchlist')).toHaveAttribute(
      'href',
      '/instruments/AAPL',
    );
    await expect(page.getByTestId('demo-welcome-about')).toHaveAttribute('href', '/about');
    await page.context().clearCookies();
    await register(page); // an ordinary account (example.com): neither the hint nor the sample panel
    await expect(page.getByTestId('demo-welcome')).toHaveCount(0);
    await expect(page.getByTestId('sample-activity')).toHaveCount(0);
  });
});

test.describe('"Add sample activity" (D-118)', () => {
  test('creates exactly five orders through the API (3 filled, 2 resting), the reserved string matches, reconcile is clean, no password leaks, no CSP violation, axe clean', async ({
    page,
    context,
  }) => {
    const consoleText: string[] = [];
    const violations: string[] = [];
    const bodies: string[] = [];
    page.on('console', (m) => consoleText.push(m.text()));
    page.on('response', (res) => {
      if (res.url().includes('/api/'))
        void res.text().then(
          (t) => bodies.push(t),
          () => undefined,
        );
    });
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) =>
        console.error(`CSP: ${e.violatedDirective}`),
      );
    });
    const me = await demo(page);
    await expect(page.getByTestId('sample-activity-button')).toBeVisible();
    expect(await serious(page)).toEqual([]); // before the run, at 1280
    await page.getByTestId('sample-activity-button').click();
    await expect(page.getByTestId('sample-message')).toContainText('Sample activity created');
    const states = await page
      .locator('[data-testid="sample-progress"] li')
      .evaluateAll((els) =>
        els.map((e) => `${e.getAttribute('data-step')}=${e.getAttribute('data-state')}`),
      );
    expect(states).toEqual([
      'stock-buy=filled',
      'btc-buy=filled',
      'btc-sell=filled',
      'btc-limit-buy=resting',
      'btc-limit-sell=resting',
    ]);

    // the orders are real, in the database, with the expected statuses
    expect(await counts(me.email)).toEqual({ orders: '5', executions: '3' });
    const list = (await orders(context)).orders;
    expect(list.map((o) => `${o.symbol} ${o.side} ${o.type} ${o.status}`).sort()).toEqual(
      [
        'AAPL BUY MARKET FILLED',
        'BTC-USD BUY LIMIT ACCEPTED',
        'BTC-USD BUY MARKET FILLED',
        'BTC-USD SELL LIMIT ACCEPTED',
        'BTC-USD SELL MARKET FILLED',
      ].sort(),
    );
    // the resting BUY's reservedUsd is exactly the portfolio's reserved string
    const portfolio = await apiGet<{ exact: { reservedUsd: string } }>(context, '/v1/portfolio');
    const limitBuy = list.find((o) => o.type === 'LIMIT' && o.side === 'BUY');
    expect(limitBuy?.reservedUsd).toBe(portfolio.exact.reservedUsd);
    expect(Number(portfolio.exact.reservedUsd)).toBeGreaterThan(0);
    expect((await reconcile(me.email)).violations).toEqual([]);

    // the label, the page after a reload, and the first-run hint gone now that positions exist
    await expect(page.getByTestId('sample-label')).toHaveText(
      'Sample activity created by the demo button',
    );
    await page.reload();
    await expect(page.getByTestId('sample-label')).toBeVisible();
    await expect(page.getByTestId('sample-activity-button')).toHaveCount(0);
    await expect(page.getByTestId('demo-welcome')).toHaveCount(0);

    // no secret anywhere, no CSP violation, accessible at 1440 and 390
    expect(await page.content()).not.toContain(me.password);
    expect(consoleText.filter((t) => t.includes(me.password))).toEqual([]);
    expect(bodies.filter((t) => t.includes(me.password))).toEqual([]);
    expect(consoleText.filter((t) => t.startsWith('CSP:'))).toEqual(violations);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await serious(page), String(width)).toEqual([]);
    }
  });

  test('a second click creates no extra orders (the button is gone; with the browser flag forgotten the server-side check refuses)', async ({
    page,
  }) => {
    const me = await demo(page);
    await page.getByTestId('sample-activity-button').click();
    await expect(page.getByTestId('sample-message')).toContainText('Sample activity created');
    expect((await counts(me.email)).orders).toBe('5');
    // forget the browser flag (storage cleared) and click again: the server-side check refuses, nothing is added
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId('sample-activity-button')).toBeVisible();
    await page.getByTestId('sample-activity-button').click();
    await expect(page.getByTestId('sample-message')).toContainText('already has orders');
    expect((await counts(me.email)).orders).toBe('5');
  });

  test('a stale price: nothing is placed (nothing half-done), the message says so, and the button works again once the price is fresh (control)', async ({
    page,
    context,
  }) => {
    const me = await demo(page);
    await setQuote('BTC-USD', '89990.00', '90010.00', { ageSeconds: 3600 });
    await page.getByTestId('sample-activity-button').click();
    await expect(page.getByTestId('sample-message')).toContainText('not fresh enough');
    expect((await counts(me.email)).orders).toBe('0');
    await expect(page.getByTestId('sample-activity-button')).toBeVisible();
    await expect(page.getByTestId('sample-progress')).toHaveCount(0);
    await setQuote('BTC-USD', '89990.00', '90010.00');
    await page.getByTestId('sample-activity-button').click();
    await expect(page.getByTestId('sample-message')).toContainText('Sample activity created');
    expect((await orders(context)).orders).toHaveLength(5);
  });

  test('a rejection in the middle is shown honestly: the earlier orders are real, the rest are not placed, and the message says so', async ({
    page,
  }) => {
    const me = await demo(page);
    let posts = 0;
    await page.route(`${WEB_ORIGIN}/api/v1/orders`, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      posts += 1;
      if (posts !== 3) return route.continue();
      // the third order (the partial exit) comes back rejected by the server
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: '00000000-0000-4000-8000-000000000001',
          symbol: 'BTC-USD',
          side: 'SELL',
          type: 'MARKET',
          status: 'REJECTED',
          tif: 'DAY',
          qty: '0.004',
          filledQty: '0',
          limitPrice: null,
          reservedUsd: '0.00',
          expiresAt: null,
          version: 1,
          rejectCode: 'INSUFFICIENT_POSITION',
          createdAt: '2026-11-10T15:00:00.000Z',
          execution: null,
        }),
      });
    });
    await page.getByTestId('sample-activity-button').click();
    await expect(page.getByTestId('sample-message')).toContainText('Stopped at');
    await expect(page.getByTestId('sample-message')).toContainText('You do not own enough shares');
    await expect(page.getByTestId('sample-message')).toContainText('real orders in this account');
    const states = await page
      .locator('[data-testid="sample-progress"] li')
      .evaluateAll((els) =>
        els.map((e) => `${e.getAttribute('data-step')}=${e.getAttribute('data-state')}`),
      );
    expect(states).toEqual([
      'stock-buy=filled',
      'btc-buy=filled',
      'btc-sell=rejected',
      'btc-limit-buy=pending',
      'btc-limit-sell=pending',
    ]);
    expect(posts).toBe(3); // nothing was sent after the rejection
    expect((await counts(me.email)).orders).toBe('2'); // the two earlier orders are real; the mocked one never existed
  });
});

test.describe('D-119: head tags, icon and share image', () => {
  test('the head carries description, Open Graph, Twitter card, theme colour and the icon; the image and the icon are public and small', async ({
    request,
  }) => {
    const full = await (await request.get('/login')).text();
    // the metadata is resolved before the page is sent (htmlLimitedBots): everything below is inside <head> of the FIRST response
    const headEnd = full.indexOf('</head>');
    expect(headEnd).toBeGreaterThan(0);
    expect(full.indexOf('<title>')).toBeGreaterThan(0);
    expect(full.indexOf('<title>')).toBeLessThan(headEnd);
    const html = full.slice(0, headEnd);
    for (const needle of [
      '<meta name="description"',
      '<meta property="og:title"',
      '<meta property="og:description"',
      '<meta property="og:image"',
      'og-image.png',
      '<meta name="twitter:card" content="summary_large_image"',
      '<meta name="theme-color" content="#0b0e13"',
      'rel="icon"',
    ]) {
      expect(html, needle).toContain(needle);
    }
    expect(html).not.toMatch(/google-analytics|googletagmanager|facebook\.net|hotjar/); // no tracking
    const img = await request.get('/og-image.png', { maxRedirects: 0 });
    expect(img.status()).toBe(200); // public: no redirect to the login page
    expect(img.headers()['content-type']).toContain('image/png');
    expect((await img.body()).length).toBeLessThan(300 * 1024);
    const icon = await request.get('/icon.svg', { maxRedirects: 0 });
    expect(icon.status()).toBe(200);
    expect(icon.headers()['content-type']).toContain('image/svg');
    // control: an address that is not an asset is still protected (redirected to the login page when signed out)
    expect((await request.get('/portfolio', { maxRedirects: 0 })).status()).toBe(307);
  });

  test('the login page makes no request to another origin and has no console error (no favicon 404)', async ({
    page,
  }) => {
    const foreign: string[] = [];
    const errors: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith(WEB_ORIGIN) && !r.url().startsWith('data:')) foreign.push(r.url());
    });
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    expect(foreign).toEqual([]);
    expect(errors).toEqual([]);
  });
});
