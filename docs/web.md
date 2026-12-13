# Web app (M6a, M6b): foundation, portfolio screens, search, instrument page and order ticket

`apps/web` is a Next.js (App Router) app: register, sign in, sign out, and read-only screens for the portfolio, orders, fills and account activity. From M6b it also has header search, the instrument page and a market-order ticket. **No watchlist screens and no price charts yet.** Decisions D-64 to D-68 (M6a) and D-69 to D-73 (M6b) are in specs/DECISIONS.md; the API it uses is in [api.md](api.md); the definitions behind the numbers are in [portfolio.md](portfolio.md).

## Structure

```
apps/web/
  next.config.ts            validates the config at startup; static security headers
  postcss.config.mjs        Tailwind v4 (PostCSS plugin)
  playwright.config.ts      e2e configuration (ports, poll interval, web server)
  e2e/                      Playwright specs and helpers
  src/
    proxy.ts                per-request CSP nonce + route protection (Next 16 "proxy", Node runtime)
    app/
      layout.tsx            fonts, the market data banner, the footer
      api/[...path]/route.ts  the same-origin proxy to the API (D-65)
      (auth)/login, register  forms (client components)
      (app)/layout.tsx      private layout: checks the session on the server, header, nav, sign out
      (app)/portfolio, orders, activity   server-rendered first paint, loading.tsx, error.tsx
      (app)/instruments/[symbol]   instrument page (M6b); not-found.tsx for unknown symbols
    instrumentation-client.ts   runs first in the browser: turns off zod's `new Function` probe (the CSP has no unsafe-eval)
    components/             FreshnessBadge, Money, PnlCell, EquityLine, PortfolioView, OrdersList, SearchBox,
                            QuotePanel, InstrumentView, OrderTicket, ...
    lib/
      config.ts             validated configuration (API_BASE_URL, PORTFOLIO_POLL_MS, APP_ENV)
      api-core.ts           interprets every API response: validated against @vantage/contracts or a safe failure
      server-api.ts, client-api.ts  server and browser access (the browser only ever calls /api/*)
      money.ts, format.ts   string-only display helpers (no number conversion)
      freshness.ts, reject-copy.ts  freshness labels and the plain sentence for every reject code
      market.ts             instrument status views (what each status blocks), "x s ago", market line
      use-quote-poll.ts, backoff.ts  quote polling (D-73)
      ticket.ts             the order ticket as a pure state machine + disabled reasons (D-72)
      return-to.ts          safe "come back after sign in" paths
      csp.ts, upstream.ts   CSP builder; proxy path allowlist and header filtering
    styles/tokens.css       the design tokens (the only place raw colours live)
```

## Running

Prerequisites: the repo quickstart (`pnpm install`, `pnpm setup:env`, `pnpm db:up`, `pnpm db:migrate`, `pnpm build`).

```powershell
# terminal 1: the API on port 4000 (PORT=4000 and WEB_ORIGIN=http://localhost:3000 are the .env.example defaults)
node --env-file=.env apps/api/dist/main.js

# terminal 2: the web app on http://localhost:3000
copy apps\web\.env.example apps\web\.env.local      # API_BASE_URL=http://127.0.0.1:4000
pnpm --filter web dev
```

`pnpm --filter web build` and `pnpm --filter web start` serve the production build. Configuration (names, never values, are reported when it is wrong):

| Variable              | Meaning                                                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_BASE_URL`        | Origin of the API (no path, no trailing slash). Default `http://127.0.0.1:4000` in local and test; **required** when `APP_ENV` is staging or production. Read at request time.                                                                |
| `APP_ENV`             | `local` (default), `test`, `staging`, `production`.                                                                                                                                                                                           |
| `PORTFOLIO_POLL_MS`   | Portfolio refresh interval while the tab is visible, 1000 to 300000 (default 15000).                                                                                                                                                          |
| `QUOTE_POLL_MS`       | Instrument quote refresh interval while the tab is visible, 1000 to 60000 (default 5000). D-73.                                                                                                                                               |
| `TRUST_FORWARDED_FOR` | Whether the proxy route forwards the browser's `X-Forwarded-For` to the API (default true in local and test; **required** in staging and production). Set it to true only when this app sits behind a proxy that overwrites the header. D-69. |

`pnpm verify` now includes the web app: format check, ESLint, `tsc` (via `next typegen`), `next build`, and the unit tests (`apps/web/**/*.test.{ts,tsx}`, rendered on the server with `react-dom/server`, no browser).

## End-to-end tests (Playwright) on Windows

The e2e suite is **not part of `pnpm verify` and not in CI yet**. It drives a real Chromium against the real production build of the web app, the real API (Nest, as `vantage_app`) and a real throwaway Postgres database, with the simulated (SIM) feed in demo mode (stocks and crypto) and the API's injected clock (Tuesday 2026-11-10 10:00 New York, market open, so quote times are deterministic). A small test-only control server (`apps/api/src/testing/e2e-server.ts`) lets a test set quotes and the clock; nothing like it exists in the real API.

```powershell
pnpm install --frozen-lockfile
pnpm db:up ; pnpm db:migrate
pnpm --filter web exec playwright install chromium      # once: downloads the browser (about 120 MB)
pnpm --filter web build                                  # the e2e server runs the production build
pnpm --filter web test:e2e                               # runs both profiles: 80 tests, about 3.5 minutes
```

Ports used (so a running dev server is not disturbed): web 3100, API 4100, control 4101. `test:e2e` runs two profiles one after the other (`e2e/run-all.mjs`): the default NYSE session, and `E2E_PROFILE=always-open` (`SIM_SESSION=ALWAYS_OPEN`, ports 3200, 4200, 4201, only `always-open.spec.ts`: the "Simulated 24/7 session" banner and a stock traded at a weekend instant; its NYSE control is in `sim-feed.spec.ts`). `pnpm --filter web test:e2e:default` runs only the default profile. The run creates one `t_*` database and drops it at the end (`pnpm test:cleanup` removes strays after a crash). Failure traces and screenshots go to `apps/web/test-results/` (git-ignored); the screenshots in `docs/phase-reports/m6a/` and `m6b/` are written by the specs. The test API also has two test-only control endpoints, `POST /reconcile` (the API's own zero-tolerance reconciliation) and `POST /counts` (orders and executions of a user), used to prove "exactly one order" and clean books.

## Search, instrument page and order ticket (M6b)

**Search** (header, every private page): type to search `/v1/instruments/search` (250 ms debounce, newest answer wins); `/` focuses the box, Up/Down/Enter choose, Escape closes then clears. Each result shows symbol, name, exchange, type and a badge when the instrument is not ACTIVE. "No results" is a normal answer worded as one; a failed search says so and offers "Try again".

**Instrument page** (`/instruments/AAPL`): name, symbol, exchange, status (HALTED, SELL_ONLY and DELISTED are explained in a sentence), the quote panel (bid, ask, last and the server-computed spread as strings, freshness badge, source, as-of in UTC and "x s ago", the exchange's open/closed line from `/v1/market/status`), your position in this symbol, your recent orders in it, and the ticket. An unknown or malformed symbol shows the not-found page (the HTTP status stays 200 because the loading state streams first; the page is marked `noindex`). The quote refreshes itself (D-73).

**Order ticket** (market orders; whole shares for stocks and ETFs, decimals up to the instrument's step for crypto since M8):

1. Choose Buy or Sell and type a quantity. The field (`inputmode="decimal"`) takes digits and one dot (letters, signs and exponents never get in; a paste that is not digits with at most one dot is refused), at most 7 integer digits and no more decimals than the instrument's step allows (up to 8 for crypto). Under it: "Steps of 0.00000001 · minimum 0.00000001" (crypto) or "Whole shares only · minimum 1" (stocks and ETFs), from the instrument's `qtyStep` and `minQty`. A whole-share instrument keeps a typed dot and decimals (never silently turned into another number) and blocks the order with "This instrument trades in steps of 1."; the server rejects it too (`QTY_STEP_VIOLATION`). **Max** asks the server for `maxQty` (a preview request, D-90) and fills that exact string; with nothing to fill it says why ("Your cash does not cover even the smallest order.", or it is disabled with the reason, for example "You do not own any BTC-USD to sell"). The page does no arithmetic on any of it: every check on the text is a string operation.
2. After 300 ms the ticket asks `POST /v1/orders/preview` and shows the estimate: estimated price, cost or value, fee, estimated proceeds (sell) and cash after, labelled "Estimate — final price is decided when the order executes." The estimate is the server's; the browser adds nothing up.
3. **Review** opens a modal dialog: side, quantity, estimated price, cost, fee, cash after, the quote's time and source. Confirm reads "Buy 10 AAPL" or "Sell 4 AAPL". The estimate is frozen while you review.
4. **Confirm** sends `POST /v1/orders`. A fill shows price, quantity, value, fee and cash now (from `/v1/account`) and a link to Orders; the position and recent orders on the page update without a reload. A reject shows the plain sentence for its code and says nothing was changed. `PRICE_MOVED` also shows the current price and offers "Review again": nothing is resubmitted automatically (D-71).

**A disabled button always says why**, in this order: request in flight; the instrument cannot be traded (no MVP gate: "This instrument is not tradable yet: its prices are shown, but trading it arrives in a later update.", no estimate is requested; crypto is tradable since M8, so its Buy and Sell are enabled whenever the quote is usable); instrument status (HALTED blocks both sides, SELL_ONLY blocks buying, DELISTED both); quote UNAVAILABLE, CLOSED or STALE; no bid or ask; a failed price refresh; no (complete) quantity; quantity above the maximum; more decimals than the step ("This instrument trades in steps of 0.00001."); below the minimum ("The smallest order for ETH-USD is 0.01."); selling with no position; the estimate still calculating or failed; and finally the reject sentence of whatever the preview says would happen (not enough cash, not enough shares, trading paused, and so on).

### Idempotency key lifecycle (D-72)

| Event                                               | Key                                                                                                                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Review opened                                       | a new key (`crypto.randomUUID()`), kept in memory only                                                                                           |
| Network error, timeout, 5xx, 429, unreadable answer | **kept**: "Retry safely" resends with the same key; the dialog says the order may or may not have been placed and links to Orders                |
| Fill, reject, or a 4xx answer                       | discarded                                                                                                                                        |
| Edit side or quantity, or cancel the review         | discarded (the review closes and the estimate is dropped)                                                                                        |
| Second click while a request is in flight           | nothing happens (a synchronous guard, not only a disabled button)                                                                                |
| 401                                                 | the user is sent to sign in and returned to the same instrument page (only a short list of our own paths is ever accepted as the return address) |

The state machine is `lib/ticket.ts` (pure, unit-tested); `components/order-ticket.tsx` only renders it.

### Keyboard, focus and motion

Everything works with the keyboard: `/` to search, Enter to review and to confirm. The dialogs are native `<dialog>` elements opened with `showModal()`: focus moves to the dialog heading, Tab stays inside, Escape closes, and results are announced (`aria-live`). Buttons are 44 px high on a phone. Pulses respect `prefers-reduced-motion`.

## Day change (M7b, D-82)

The quote panel has a **Change** card and each search result a compact percentage. Both are the API's strings (`change`, `changePct`, `changeBasis`); `lib/change.ts` only assembles text with string operations (ESLint bans number conversion and arithmetic there and in `change-cell.tsx`): "+3,364.25 (+4.67%)", "−3.61 (−1.89%)" (a real minus sign), "0.00 (0.00%)". Sign, a ▲ or ▼ glyph and a screen-reader word accompany the colour (never colour alone); zero has no arrow. The basis is shown as a label and a tooltip: **"vs previous close"** (stocks on the real calendar) or **"24h"** (crypto and the simulated 24/7 session). No prior data renders "—" with "no prior close yet", never 0. Search results ask `/v1/quotes` once per search for the visible symbols; if that fails the percentage is simply left out.

## Honesty rules (and where each is enforced)

- **Money is displayed exactly as the API sent it.** Every amount, price and quantity is a string; `money.ts` and `format.ts` use string operations only (thousands separators, a real minus sign U+2212, an explicit `+` for gains). ESLint bans `Number()`, `parseInt`, `parseFloat`, `Math.*`, unary `+` and decimal literals in those files; a property test proves that the digits that go in are the digits that come out (negative, zero, huge, 8 dp, beyond float range). The browser never adds up money: totals come from the API. The equity line is drawn from exact BigInt values (only pixel positions are numbers); its labels are the original strings.
- **Rounded and exact.** The API sends 2 dp amounts and an `exact` companion; the screen shows the 2 dp value and the exact value on hover and in the "Exact amounts" detail.
- **Every valuation shows its freshness badge** (`REAL-TIME`, `DELAYED`, `STALE`, `CLOSED`, `UNAVAILABLE`: a dot and a word, never colour alone) and the quote time in UTC. A test proves the mapping is exhaustive against the contract.
- **No usable price is never a number.** An `UNAVAILABLE` position is flagged ("No price: excluded from totals"), its value cells show a dash, the "Incomplete valuation" notice appears, equity says it excludes it, and **total return `null` shows a dash, never 0**.
- **The market data bar comes from the API** (`GET /v1/market/feed`) and is non-dismissible. Since D-124 it is not shown while every active source is simulated (the DEMO chip, the footer and the sign-in tagline say so; D-144); it appears for any other state. It is built from the per-class `sources` (M7a, D-75): simulated stocks and crypto say "Simulated market data — not real prices"; a live class (a future adapter) says "live public exchange data — demo" with its source name; a mix says each class's own truth; the simulated 24/7 stock session adds "Simulated 24/7 session"; and demo mode (`DEMO_MODE=true`, D-77) adds "Demo mode — virtual money, no real trading". The footer also says "This is a demo" in demo mode. A feed that should be publishing but is not gets its own notice ("The stock price feed is not publishing right now") in a separate element, so the banner text itself stays about what the data is. If the API cannot be asked, the banner says the status is unavailable instead of assuming real data.
- **Footer.** The signed-in screens have one line, "Virtual money · demo account", and a link to About (D-144). The public, sign-in and About pages keep "Virtual money — not real trading. Nandi is a simulator, not a brokerage." and the full disclaimer is on About.
- **P&L is never colour alone:** a sign, a ▲ or ▼ glyph and a screen-reader word ("gain", "loss") accompany the colour.
- **Responses are validated:** a success body that does not match its `@vantage/contracts` schema becomes a safe error ("We received an unexpected answer from the server, so nothing was shown"), never rendered.
- **Errors are friendly:** the API's message is never shown; each failure kind has its own sentence, and the request id appears only as a "Support code" line.

## Copy for every reject code

Shown on the Orders screen (`src/lib/reject-copy.ts`; a unit test checks that this list equals the contract's 13 codes). An unknown code gets the generic sentence.

| Code                        | Sentence                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| `TRADING_PAUSED`            | Trading is paused right now, so the order was not placed.                                    |
| `ACCOUNT_NOT_ACTIVE`        | Your account is not active, so orders cannot be placed.                                      |
| `INSTRUMENT_NOT_TRADABLE`   | This instrument cannot be traded at the moment.                                              |
| `INSTRUMENT_HALTED`         | Trading in this instrument is halted.                                                        |
| `QTY_BELOW_MIN`             | The quantity is below the minimum allowed for this instrument.                               |
| `QTY_STEP_VIOLATION`        | The quantity is not a multiple of the size this instrument trades in.                        |
| `NO_ELIGIBLE_QUOTE`         | There was no usable price for this instrument, so the order was not filled.                  |
| `MARKET_CLOSED`             | The market was closed, so the order was not filled.                                          |
| `STALE_QUOTE`               | The latest price was too old to trade against, so the order was not filled.                  |
| `PRICE_MOVED`               | The price moved more than 1% against you since you last saw it, so the order was not filled. |
| `INSUFFICIENT_BUYING_POWER` | You did not have enough cash to cover this purchase, including fees.                         |
| `INSUFFICIENT_POSITION`     | You do not own enough shares to sell that quantity.                                          |
| `FEE_EXCEEDS_PROCEEDS`      | The fee would have been larger than the sale proceeds, so the sale was not made.             |
| (anything else)             | The order was rejected. If this keeps happening, contact support.                            |

## Security

- **Cookie:** `vantage_session` is set by the API, httpOnly and SameSite=Lax, and only ever travels through the same-origin proxy; script cannot read it, and nothing is stored in localStorage, sessionStorage, IndexedDB or readable cookies (tested).
- **CSP** (set per request in `src/proxy.ts`): `script-src 'self' 'nonce-…' 'strict-dynamic'` (a fresh nonce each request, no `unsafe-inline`, no `unsafe-eval` in production), `style-src 'self' 'nonce-…'`, `default-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`; `upgrade-insecure-requests` in staging and production. Also `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, a restrictive `Permissions-Policy`, and HSTS in staging and production. The e2e suite fails on any console error, which includes CSP violations.
- **Proxy:** only `/v1/*` and `/health` reach the API; `..`, encoded slashes and other prefixes are refused; hop-by-hop headers are dropped; every `Set-Cookie` is passed through as its own header; nothing is cached or logged.
- **Passwords** are sent as a JSON body (the forms use `method="post"`), never in a URL, and nothing logs them.

## Accessibility and responsiveness

Labelled fields with inline errors tied by `aria-invalid` and `aria-describedby`, a skip link, visible 2 px focus rings, tables with captions and header cells, a focusable scroll region for wide tables, `prefers-reduced-motion` respected, links in text underlined. Below 768 px the navigation is a bottom tab bar with 44 px targets; at 375 px there is no horizontal page scroll (wide tables scroll inside their own region). axe-core reports no serious or critical violation on any page in the e2e run (WCAG 2.2 AA tags).

## Limit orders (M8b-1)

The ticket has an order-type choice (Market or Limit). A limit order takes a limit price (a string, validated against the price step on the page and again by the server) and a time in force (Day or Good till cancelled). The estimate and review show the cash reserved (a BUY) or the quantity held (a SELL) and when the order expires; every figure is a string from the preview endpoint, with no arithmetic in the browser. A limit on a price that would not fill yet rests: the dialog says so and the Orders page lists it under Open orders with a Cancel button (one idempotency key per attempt, as for Confirm). History shows a status chip (glyph and word) per order. The Portfolio shows Reserved next to Cash, the equity identity, and the quantity reserved per position. Stale, closed or unavailable quotes do not block a limit order (it rests); they still block a market order.

## Known limits

- Tables scroll sideways on a phone instead of turning into two-line cards (DESIGN_SYSTEM section 5); the terminal layout is not built.
- Shared per-IP limits are fixed by the trusted-proxy setting (D-69, api.md): set `TRUSTED_PROXY_CIDRS` on the API and `TRUST_FORWARDED_FOR` on the web app in staging and production.
- No watchlist screens and no charts (they need M3b data). Stop orders, partial fills, order-book depth and streaming prices are out of scope.
- The idempotency key is memory-only: reloading the page during an uncertain order loses it, and the dialog points the user to the Orders page to check.
- Not-found instrument pages answer HTTP 200 (the streamed loading state commits the status first); they are marked `noindex`.
- No Storybook, visual regression or Lighthouse budget yet (DESIGN_SYSTEM section 10); the e2e suite is not in CI.

## Dependency notes

- Next.js is pinned to 16.4.5 (N1, D-84): the lowest 16.x release fixing GHSA-mfr8-8qww-v76h and GHSA-vc7v-qv4w-wrv8. Older 16.2.0 to 16.4.4 builds stop with a SecurityFatalError advisory notice. This app uses none of the affected features (no `use cache`, `unstable_cache`, root params or Cache Components).

## Simulated order book (M8b-2)

`DepthBook` (`apps/web/src/components/depth-book.tsx`) sits on the instrument page under the quote panel, for stocks, ETFs and crypto. It shows the API's simulated depth (`GET /v1/market/depth`, [api.md](api.md)): asks on top with the lowest ask nearest the spread, a spread row (the server's `spread` and `mid` strings), bids below. The sentence "Simulated depth: informational. Fills use the simulated execution model (QBX-1), not this book." is visible text next to the book in every state, and the "Simulated market data" banner stays.

- **No browser arithmetic.** Prices, sizes, spread, mid and the bar widths (`cumPct`, an integer percent from the server) are strings and integers as received. The caller's own open limit orders come from `GET /v1/market/depth/my-orders`: a row shows "Your order" when the server's `level` for an order of that side equals the row's level; an order the server says is off the ladder is listed under "Your orders outside the visible book".
- **Price click.** Each price is a button. In Limit mode it copies the row's price string into the ticket's limit price (string copy). In Market mode it is `aria-disabled` and the hint under the book says to switch to Limit.
- **States.** Loading, error (no levels kept), and no-levels (stale, closed, unavailable: "Depth unavailable: quote is stale.", and so on) render no price at all.
- **Polling** (`use-depth-poll.ts`): the same interval and visibility rule as the quote feed (paused while the tab is hidden, refreshed when it returns), exponential backoff after errors, one cycle in flight at a time, abort on unmount; the book is re-read when the order result is shown.
- **Accessibility.** A real table with a caption and column headers; bars are `aria-hidden`; the marker has text; prices are keyboard-reachable buttons; no horizontal page scroll at 375 px.

## The trading terminal (M9a, D-103 to D-106)

The instrument page (`/instruments/[symbol]`, route group `(terminal)`) is a full-width trading terminal built from the founder's `Terminal.dc.html`. The group has its own layout (`TerminalChrome`): the persistent "SIMULATED MARKET DATA" banner (root layout, non-dismissible, amber `--sim-bg` on `--sim-fg`), then a sticky header with logo, nav (Portfolio, Trade, Orders, Activity), the global search (`/` focuses it), Equity and sign out. Equity (a string from `GET /v1/portfolio`) comes from the terminal's ONE portfolio poll, shared with the bottom panel. The other private pages keep the existing `(app)` layout; they take the new tokens.

**Layout.** `>= 1280 px`: three columns, watchlist rail 270 px | centre | right column 330 px (ticket, "You hold", book), with the bottom panel full width under them. `1024 to 1279 px`: a narrow rail (symbol and freshness dot only), the ticket and the book side by side under the chart. `< 1024 px`: one column; the phone layout is M9b (only "no horizontal scroll, nothing broken" is guaranteed). The book stays stacked under the ticket at every width (the optional collapse into a tab below 1440 px was not built).

**Design tokens** (`src/styles/tokens.css`, dark only): the mock's values (`--bg-0 #0B0E13`, panel `--bg-1`, raised `--bg-2`, selected `--bg-3`, borders, text `#E8ECF2` / muted `#98A2B3`, up `#3DDC97`, down `#FF7A7A` with a lighter `--down-text`, accent `#4F7CFF`, primary `#2F5FE3`, amber banner). Where the mock and DESIGN_SYSTEM section 2 differ, the mock wins for look; DESIGN_SYSTEM still rules contrast (every text/background pair is tested at 4.5:1 in `tokens.test.ts`) and "raw colours live in tokens.css only". Inter and JetBrains Mono are the existing self-hosted fonts (no CDN).

**Watchlist (D-104).** `WatchlistRail`: rows from one `/v1/quotes` request (paused while the tab is hidden, one in flight, aborted on unmount), freshness dot with a text alternative, day change from `ChangeCell`, selected row = current route, every row is a link, stars add and remove, "Saved in this browser".

**Chart (D-103, D-105).** `ChartPanel` (interval tablist `1m 5m 15m 1h 4h 1d`, arrow keys, Home/End) and `PriceChart` (the library, loaded with `next/dynamic` on the instrument page only). One `/v1/market/candles?limit=200` request per interval switch, then a bounded refresh of the latest two candles every 5 s while the tab is visible and the quote is live. The chart is created once per mount and never on a tick. The legend and the header show exact server strings (looked up by candle time); the volume strip plots the candle contract's synthetic `v`. Stale or unavailable quotes replace the chart with a message; a closed market shows the closed candles and says the forming candle is not updating. A summary `aria-label` and a visually hidden table of the latest 8 candles serve screen readers. The in-chart logo is off (D-103 amendment); attribution is in the chart footer, the page footer and `/third-party-notices` (also `THIRD_PARTY_NOTICES.md`).

**Bottom panel.** Positions (from the portfolio poll), Open orders (with Cancel) and History reuse the existing `OrdersList` (`view` prop), so the idempotent cancel flow is unchanged; tab counts are server data; a position row opens that instrument.

**Shortcuts (D-106).** `/` search, `b` / `s` side, `[` / `]` interval, `j` / `k` watchlist, `Enter` open, `?` help, `Esc` close. Inactive while typing, with modifiers, and while a dialog is open; they never place an order; the help dialog can switch them off (remembered in the browser).

**Number rule.** Number conversion of price, size or money values happens only in `src/lib/chart-data.ts` (not importable outside the chart components). A lint rule bans `Number()`, `parseInt`, `parseFloat`, `Math.*`, decimal literals and unary `+` in every other source file except eight older files that use them for time, geometry or configuration (listed, with reasons, in `eslint.config.mjs` and pinned by `number-guard.test.ts`).

**Screenshots.** The e2e suite writes documentation screenshots under `apps/web/test-results/screenshots/` (git-ignored); `UPDATE_SCREENSHOTS=1` writes the committed copies under `docs/phase-reports/`.

## The phone layout (M9b, D-107 to D-109)

**Breakpoints.** Phone = under 768 px. 768 to 1023 px (the tablet layout, which also serves a phone in landscape, 844 px wide) and 1024 px and up are the M9a layouts, unchanged.

**Shell.** The amber simulated-data bar stays at the top and is sticky (it wraps to three lines at 360 px). The header is compact (logo, Equity, sign out, then the search box) and scrolls away. The fixed bottom tab bar (Portfolio, Trade, Orders, Activity) has the safe-area inset; the footer keeps `4rem + env(safe-area-inset-bottom)` free for it. On the instrument page a sticky **Buy / Sell** bar sits in the page flow at the end of the page (so it can never hide content) and sticks directly above the tab bar while the page scrolls.

**Instrument page.** One column: header and price, a horizontally scrollable interval tablist (the selected tab scrolls into view), the chart (`clamp(220px, 38dvh, 320px)` high; a tap on a candle pins its exact strings in the legend; a vertical swipe that starts on the chart scrolls the page, a horizontal drag pans it), "You hold / Buying power", then one segmented control **Book | Positions | Orders | History** (one panel at a time; the book starts with 8 levels and "Show more" asks the API for 15 and then 25). The watchlist is a "Watchlist" button that opens a full-screen native modal dialog (rows, stars, day change; choosing a row navigates and closes it). `useIsPhone()` (a `matchMedia` store, `null` until the browser has been asked) chooses between phone and wider variants of the book, the rail and the segmented control; it renders a reserved-size placeholder until known.

**The sheet (D-108).** `OrderTicket` is ONE element at every width. Below 768 px `TicketSheet` moves it to the bottom of the screen with CSS classes (it is never unmounted, so a rotation or closing the sheet cannot lose a submitting order, an uncertain "Retry safely" state or the idempotency key). While open on a phone it is `role="dialog" aria-modal="true"` labelled by the ticket title, focus moves in and Tab is trapped, Esc / Close / a backdrop tap close it (not while an order is being sent: Close is disabled and says why), focus returns to the control that opened it, the sheet is at most 92 dvh high and scrolls inside. After a result is closed the sheet closes. With `window.visualViewport` (resize and scroll, rAF-throttled, removed on close) the sheet is lifted above the soft keyboard and the focused field is scrolled into view; the numbers are written as `--vv-h` and `--vv-bottom` custom properties through the CSSOM (no style attribute, CSP unchanged). The ticket's four optional props added in M9b: `kindCommand` (a tap on a book price opens the sheet in Limit mode), `onPhaseChange` (read-only status), `keepAttemptOnDismiss` and `reopenSignal` (on a phone Esc on the review dialog after an UNCERTAIN outcome only hides it; opening the sheet again shows "Retry safely" with the same key; an explicit Cancel still discards).

**Touch rules (D-109).** Primary actions are at least 44 x 44 px, text inputs are 16 px on a phone, the viewport meta is `width=device-width, initial-scale=1, viewport-fit=cover` (pinch-zoom allowed), `dvh` and `env(safe-area-inset-*)` replace `100vh`, and the sheet and drawer animate with the `sheet-anim` class only under `prefers-reduced-motion: no-preference`.

**Orders polling (M9b T0b).** The orders lists refresh every `ORDERS_POLL_MS` (default 10 000 ms, 1 000 to 300 000; e2e uses 3 000), paused while the tab is hidden, at once when it returns and right after the user places or cancels an order, never two at a time, aborted on unmount. The terminal's idle request rate for the orders lists fell from 40 to 12 a minute at the defaults.

**Phone e2e.** `playwright.config.ts` has a `phone` project (default profile only) that runs only `e2e/phone.spec.ts`, with touch emulation and five viewports set inside the spec; the desktop project ignores it. Real soft keyboards, real touch hardware and iOS Safari are not covered (see the M9b report).

## Final polish (M11, D-117 to D-119)

What changed in the web app in M11 (the punch list that drove it, with before and after images, is in [phase-reports/m11/](phase-reports/m11)):

- **Honest copy.** The sign-in tagline says "simulated market data"; the About page no longer states a count of ledger invariants; the "Recent orders" list on an instrument page shows an accepted limit order as **Open**, a cancelled or expired one as such, and only a real reject as "Rejected".
- **First run.** An empty portfolio and an empty order list say what to do first. A temporary demo account (an address ending in `@demo.invalid`, only when `DEMO_ACCOUNTS=on`) sees a welcome note and **Add sample activity** (D-118): it places the small `demo:seed` order set through the normal order API with the user's own session. It checks first (no orders yet; a fresh BTC-USD quote; the order book), keys derive from one run id per account, progress is shown per order and the first rejection stops the run and says so. The limit prices are levels of the server's simulated ladder, so the browser does no arithmetic on money.
- **Watchlist names** come from the server: `GET /v1/instruments?symbols=` once when the list is known and once when it changes (api.md). The saved list holds symbols only.
- **Candle worker pool (D-117).** The API computes candles in `node:worker_threads` (`CANDLE_WORKERS`); the web app is unchanged. A busy queue answers 429 with `Retry-After`, a stuck job 503; the chart shows its normal "could not load" state with a retry.
- **Phone cards.** Under 768 px holdings, open orders, order history and the terminal's Positions panel are stacked cards with the same strings and test ids (`useIsPhone`); wider screens keep the tables.
- **Layout shift.** The fonts are declared with metric-matched fallback faces (`Inter Fallback`, `JetBrains Mono Fallback` in `globals.css`), so a late font does not re-wrap the page (phone CLS 0.17 and 0.41 before, 0.002 and 0.003 after; see [phase-reports/m11/LIGHTHOUSE.md](phase-reports/m11/LIGHTHOUSE.md)).
- **Accessibility.** The chart library's layout tables are `role="presentation"`; the depth price is a row header.
- **Indexing and sharing (D-119).** `/robots.txt` disallows everything unless `ALLOW_INDEXING=on`; an SVG favicon; description, Open Graph and Twitter-card tags with a committed 1200 x 630 image (a real screenshot of the terminal with the simulated-data banner); `theme-color` read from a JSON file that a test keeps equal to the `--bg-0` token. `htmlLimitedBots` makes the metadata blocking so `<title>` is in the head of the first response. No tracking and no third-party request.

**M11 e2e.** `e2e/polish.spec.ts` (punch-list items, robots, td-has-header, the fonts and the phone layout shift on a slow network, the watchlist lookups), `e2e/sample-activity.spec.ts` (sample activity, the hint, the head tags), three tests in `phone.spec.ts` (cards). `e2e/m11-screens.spec.ts` takes the full-page screenshots and runs only with `M11_SHOTS=before|after` (images go to the git-ignored `test-results/` unless `UPDATE_SCREENSHOTS=1`).

## The pure-dark design (M12, D-120 to D-122)

Presentation only: no API, order, ledger, matcher or sign-in logic changed.

- **Tokens and primitives.** `src/styles/tokens.css` is still the only file with raw colours. `src/styles/components.css` defines the shared card, pill, segmented control, tabs, button, input, table, avatar, skeleton, empty state and tooltip classes; `src/styles/motion.css` holds every animation, each inside `prefers-reduced-motion: no-preference`. Icons are inline SVG in `src/components/icons.tsx`; avatars are generated badges (initials on a gradient), no third-party logos.
- **CSP unchanged.** No `style` attribute is written in markup. The two moving numbers (the chart tooltip position and the phone sheet height) are CSS custom properties set through the CSSOM.
- **Public home page** (`/`, D-120): static, no account data, no price. A signed-in visitor is redirected to `/portfolio` by `src/proxy.ts`. The stats strip reads `src/lib/landing-facts.ts`; `landing-facts.test.ts` fails if it disagrees with `docs/FACTS.md`. Lines about the demo button and about simulated prices render only when the server says they are true.
- **Chart** (D-123, which changes the default of D-121): candlesticks by default, a "Line" switch for the area of closing prices; same data and number rule. The choice is kept in memory for the visit, not stored. On a phone each candle gets 7 px (the library's `barSpacing`) and older candles are a swipe away.
- **Not shown because the API does not return it:** a 24-hour range, a day change for the whole account (the header shows total return), a weekly candle interval.

### Portfolio as a wallet (2026-11-29, follow-up to D-124)

`/portfolio` opens with a wallet card (balance, shortcuts to the terminal, orders and history, and a "where your money is" bar), three stat tiles, a market list, then positions, open orders and the performance curve. The bar's widths come from `shareWidths` in `src/lib/chart.ts` (exact BigInt shares, pixels only); the figures beside it are the server's strings. The market list asks `GET /v1/quotes` once per portfolio poll for a fixed list (`src/lib/market-symbols.ts`); the names are read once by the server with the page. There is no deposit or withdraw control: there is no real money. The terminal chart is taller on wide screens: at least 360 px, up to 540 px.
