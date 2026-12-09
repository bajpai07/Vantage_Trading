// M11 T1: the S1 and S2 fixes of docs/phase-reports/m11/PUNCH_LIST.md, each with a control that shows the check can fail.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { API_ORIGIN, WEB_ORIGIN, control, placeOrder, register, setQuote } from './helpers';

test.beforeEach(async () => {
  await control('/clock', { iso: '2026-11-10T15:00:00.000Z' });
  await setQuote('AAPL', '189.95', '190.00', { last: '189.97' });
  await setQuote('BTC-USD', '89990.00', '90010.00');
});

test('item 1: the login and register taglines do not claim real market data', async ({ page }) => {
  for (const path of ['/login', '/register']) {
    await page.goto(path);
    const main = page.locator('main');
    await expect(main).toContainText('Virtual money, simulated market data. Not a brokerage.');
    await expect(main).not.toContainText('real market data');
  }
});

test('items 2 and 4: About and the notices have a public header and no wrong invariant count', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.getByTestId('public-header-signin')).toBeVisible();
  const about = page.getByTestId('about-page');
  await expect(about).not.toContainText('ten invariants');
  await expect(about).toContainText('cash never goes negative');
  await page.goto('/third-party-notices');
  await expect(page.getByTestId('public-header-signin')).toBeVisible();
  // control: the app pages have the app header, not the public one
  await register(page);
  await expect(page.getByTestId('public-header-signin')).toHaveCount(0);
});

test('item 3: a resting limit order is "Open", a rejected one is "Rejected" (control), on the instrument page', async ({
  page,
  context,
}) => {
  await register(page);
  await placeOrder(context, {
    symbol: 'BTC-USD',
    side: 'BUY',
    type: 'LIMIT',
    qty: '0.0025',
    limitPrice: '88000.00',
    tif: 'GTC',
  });
  await page.goto('/instruments/BTC-USD');
  await page.getByTestId('blotter-tab-orders').click(); // M13 S7: a window shorter than 900 px has a tabbed blotter
  const open = page.getByTestId('recent-order-open');
  await expect(open).toBeVisible();
  await expect(open).toContainText('Open: resting until filled, cancelled or expired');
  await expect(
    page.locator('[data-testid="recent-order"][data-status="ACCEPTED"]'),
  ).not.toContainText('Rejected');
  // control: a genuinely rejected order still says so, with its message
  const res = await context.request.post(`${API_ORIGIN}/v1/orders`, {
    headers: {
      Origin: WEB_ORIGIN,
      'Idempotency-Key': `m11-${Date.now().toString(36)}`,
      'Content-Type': 'application/json',
    },
    data: {
      symbol: 'BTC-USD',
      side: 'BUY',
      type: 'MARKET',
      qty: '5000',
      referencePrice: '90010.00',
    },
  });
  expect([200, 201]).toContain(res.status());
  await page.reload();
  await page.getByTestId('blotter-tab-orders').click();
  await expect(page.locator('[data-testid="recent-order"][data-status="REJECTED"]')).toContainText(
    'Rejected: You did not have enough cash',
  );
});

test('item 8: an empty portfolio and an empty order list say what to do first', async ({
  page,
}) => {
  await register(page);
  await expect(page.getByTestId('empty-state')).toContainText(
    'Pick a symbol from the watchlist to place your first trade',
  );
  await page.goto('/orders');
  await expect(page.getByTestId('empty-state')).toContainText(
    'Pick a symbol from the watchlist to place your first trade',
  );
  await page.getByRole('link', { name: 'open the terminal' }).click();
  await page.waitForURL('**/instruments/AAPL');
});

test('items 7 and 9: at 1024 px no watchlist symbol is cut off and the header keeps one row', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await register(page);
  await page.goto('/instruments/AAPL');
  await page.getByTestId('pane-tab-watch').click(); // M13: one panel at a time at this width
  await expect(page.getByTestId('watch-row').first()).toBeVisible();
  // measure only once the quotes (and so the freshness dots) are in: the dot is part of the row's width
  await expect(page.getByTestId('watch-dot').first()).toBeVisible();
  await expect.poll(() => page.getByTestId('watch-dot').count()).toBeGreaterThanOrEqual(9);
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="terminal-rail"] .truncate')]
      .filter((e) => e.scrollWidth > e.clientWidth)
      .map((e) => e.textContent),
  );
  expect(cut).toEqual([]);
  const headerHeight = await page
    .locator('header')
    .first()
    .evaluate((e) => e.getBoundingClientRect().height);
  expect(headerHeight).toBeLessThan(48); // one row (M13: the top bar is 32 px)
  // control: the checks are measuring something (the rail has symbols, the header has height)
  expect(await page.getByTestId('watch-row').count()).toBeGreaterThan(3);
  expect(headerHeight).toBeGreaterThanOrEqual(32);
});

test('T3 (b): robots.txt is public, valid and disallows everything by default (D-119)', async ({
  request,
}) => {
  const res = await request.get('/robots.txt', { maxRedirects: 0 });
  expect(res.status()).toBe(200); // not a redirect to the login page
  expect(res.headers()['content-type']).toContain('text/plain');
  const lines = (await res.text())
    .trim()
    .split('\n')
    .map((l) => l.trim());
  expect(lines).toEqual(['User-Agent: *', 'Disallow: /']);
  // control: a page that is not robots.txt is not served as plain text rules
  const login = await request.get('/login');
  expect(await login.text()).not.toContain('Disallow: /');
});

test('T3 (a): no table cell without a header relationship on the terminal (axe td-has-header), and the depth price is a row header', async ({
  page,
}) => {
  await register(page);
  await page.goto('/instruments/BTC-USD');
  await expect(page.getByTestId('chart-ready')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('depth-ready')).toBeVisible({ timeout: 15_000 });
  const r = await new AxeBuilder({ page }).withRules(['td-has-header']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
  const first = page.locator('[data-testid="depth-ask-row"][data-level="1"]');
  await expect(first.locator('th[scope="row"]')).toHaveCount(1);
  await expect(first.getByTestId('depth-price')).toBeVisible();
  // control: the rule really fires for a data table with cells and no headers
  await page.evaluate(() => {
    const t = document.createElement('table');
    t.innerHTML =
      '<tbody>' +
      '<tr><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td></tr>'.repeat(5) +
      '</tbody>';
    t.id = 'headerless';
    document.body.append(t);
  });
  const bad = await new AxeBuilder({ page })
    .withRules(['td-has-header'])
    .include('#headerless')
    .analyze();
  expect(bad.violations.length).toBeGreaterThan(0);
});

test('T3 (c): the web fonts have metric-matched fallback faces, and the phone login page does not shift on a slow network', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as Array<{
        value: number;
        hadRecentInput: boolean;
      }>) {
        if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/login', { waitUntil: 'load' });
  await page.waitForTimeout(3500);
  const faces = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((s) => [...s.cssRules])
      .filter((r) => r instanceof CSSFontFaceRule)
      .map((r) => (r as CSSFontFaceRule).style.getPropertyValue('font-family').replaceAll('"', '')),
  );
  expect(faces).toContain('IBM Plex Mono Fallback');
  expect(faces).toContain('IBM Plex Sans Condensed Fallback');
  const stack = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(stack).toContain('IBM Plex Mono Fallback');
  const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
  expect(cls).toBeLessThan(0.1);
  // control: the observer does record a real shift
  await page.evaluate(() => {
    const m = document.querySelector('main');
    if (m) m.style.paddingTop = '120px';
  });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeGreaterThan(
    cls,
  );
  await context.close();
});

test.describe('T4: watchlist names come from the server (GET /v1/instruments?symbols=)', () => {
  const isLookup = (url: string): boolean => /\/api\/v1\/instruments\?symbols=/.test(url);

  test('the rail shows the names the server sends, not a table in the browser (a name the test rewrites appears)', async ({
    page,
  }) => {
    await register(page);
    await page.route(
      (u) => isLookup(u.toString()),
      async (route) => {
        const res = await route.fetch();
        const body = (await res.json()) as { instruments: Array<{ symbol: string; name: string }> };
        for (const i of body.instruments) if (i.symbol === 'AAPL') i.name = 'Server Says Apple';
        await route.fulfill({ response: res, json: body });
      },
    );
    await page.goto('/instruments/MSFT');
    const aapl = page.locator('[data-testid="watch-row"][data-symbol="AAPL"]');
    await expect(aapl).toContainText('Server Says Apple');
    // control: the others show the real server names
    await expect(page.locator('[data-testid="watch-row"][data-symbol="MSFT"]')).not.toContainText(
      'Server Says',
    );
  });

  test('exactly one lookup on load, one more only for a symbol added later, and none while idle (no polling)', async ({
    page,
  }) => {
    await register(page);
    const lookups: string[] = [];
    page.on('request', (r) => {
      if (isLookup(r.url()))
        lookups.push(decodeURIComponent(new URL(r.url()).searchParams.get('symbols') ?? ''));
    });
    await page.goto('/instruments/AAPL');
    await expect(page.getByTestId('watch-row').first()).toBeVisible();
    await page.waitForTimeout(1500);
    expect(lookups).toHaveLength(1);
    expect(lookups[0]?.split(',').sort()).toEqual(
      [
        'AAPL',
        'BTC-USD',
        'DOGE-USD',
        'ETH-USD',
        'MSFT',
        'NVDA',
        'SOL-USD',
        'SPY',
        'XRP-USD',
      ].sort(),
    );
    // idle: still one (the quotes poll runs, the name lookup does not)
    await page.waitForTimeout(7000);
    expect(lookups).toHaveLength(1);
    // add a symbol that is not in the default list: one more request, for that symbol only
    await setQuote('TSLA', '250.00', '250.10', { last: '250.05' });
    await page.goto('/instruments/TSLA');
    await expect(page.getByTestId('watch-add-current')).toBeVisible();
    const before = lookups.length;
    await page.getByTestId('watch-add-current').getByRole('button').click();
    await expect(page.locator('[data-testid="watch-row"][data-symbol="TSLA"]')).toBeVisible();
    await expect.poll(() => lookups.length).toBeGreaterThan(before);
    expect(lookups[lookups.length - 1]).toBe('TSLA');
    await expect(page.locator('[data-testid="watch-row"][data-symbol="TSLA"]')).toContainText(
      'Tesla',
    );
  });

  test('a failed lookup shows tickers only, does not break the rail, and is not retried in a loop', async ({
    page,
  }) => {
    await register(page);
    let n = 0;
    await page.route(
      (u) => isLookup(u.toString()),
      (route) => {
        n += 1;
        return route.fulfill({ status: 500, json: { error: { code: 'INTERNAL', message: 'x' } } });
      },
    );
    await page.goto('/instruments/AAPL');
    await expect(page.getByTestId('watch-row').first()).toBeVisible();
    await expect(page.locator('[data-testid="watch-row"][data-symbol="MSFT"]')).toContainText(
      'MSFT',
    );
    await page.waitForTimeout(4000);
    expect(n).toBe(1);
  });
});

test('T4 follow-up: server names are longer than the old static ones, yet every watchlist row keeps one height and the price stays on one line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await register(page);
  await page.goto('/instruments/AAPL');
  await expect(page.locator('[data-testid="watch-row"][data-symbol="SPY"]')).toContainText('SPDR');
  const heights = await page
    .locator('[data-testid="watch-row"]')
    .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(heights.length).toBeGreaterThan(8);
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(2);
  // control: a row really is measured (non-zero heights)
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(24); // M13: one 24 px line per symbol
});
