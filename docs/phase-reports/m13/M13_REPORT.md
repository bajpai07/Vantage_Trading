# M13 Terminal Pro: report (S1 to S7 built, waiting for the S3b, S5b, S6 and S7 reviews)

Stages S1 to S7 and S3b are built. Branch `phase/m13-terminal`, not pushed. See "S7: the end of the phase" and "M13 summary" at the end.

## S2 review fixes

1. **Density.** Comfortable is the default: body 13/18 px, labels 11 px, table rows 24 px, panel headers 24 px, ticket inputs 32 px. The top-bar button switches to Compact (12/16, 10, 20, 22, 26) and is kept in `localStorage` inside try/catch. The button is hidden on phones. A compact user sees the comfortable sizes for a moment on load, because the CSP allows no inline script to apply the choice before first paint.
2. **Height.** The upper columns are at least 560 px; the page scrolls when the window is shorter. The blotter is `clamp(160px, 26vh, 260px)` and its panels scroll inside. The ticket keeps its natural height; Depth takes the rest (at least 260 px) and the watchlist scrolls inside.
3. **Check.** `e2e/terminal-fit.spec.ts`: at 1366x768, 1536x730, 1920x1080 and 1440x900 no panels overlap, no control is cut off, no watchlist symbol is truncated, and BUY is fully visible, on top and clickable, for a market and a limit ticket. A control test proves the check catches an overlap, a cut button and a squeezed ticket.
4. **Screenshots** below, each beside the mock.

### What the first screen does not show

- At 1366x768, 1536x730 and 1440x900 the page scrolls: part or all of the blotter (positions, orders, fills, ticks) is below the first screen. This follows from the 560 px minimum and the full-height ticket. 1920x1080 does not scroll.
- Depth shows about three levels on each side of the spread; the rest scroll.
- In the blotter, positions and open orders have room for about two rows each before scrolling. The open-orders table can also scroll sideways; its Cancel button stays in view.

### 1366x768

![1366x768](s2r-side-1366x768.png)

Whole page: [s2r-terminal-1366x768-fullpage.png](s2r-terminal-1366x768-fullpage.png)

### 1536x730

![1536x730](s2r-side-1536x730.png)

Whole page: [s2r-terminal-1536x730-fullpage.png](s2r-terminal-1536x730-fullpage.png)

### 1920x1080

![1920x1080](s2r-side-1920x1080.png)

### 1440x900

![1440x900](s2r-side-1440x900.png)

Whole page: [s2r-terminal-1440x900-fullpage.png](s2r-terminal-1440x900-fullpage.png)

## S2b: your trades and P&L on the chart

- **Fill markers** from `GET /v1/executions` for the selected instrument, in the candle that contains the fill, at the fill price (a green arrow under it for a buy, a red arrow over it for a sell) with "qty @ price". Fills older than the loaded candles are skipped.
- **Position line** at the average cost: "LONG qty P&L amount (percent)", green, red, or amber at zero; grey with a dash when there is no price.
- **Open limit orders**: dashed amber line, with the reserve in a legend under the chart.
- **Position strip** under the instrument header, shown while a position exists. "As of" is the time of the quote that priced it.
- **Trades** toolbar button (on by default, kept in `localStorage` inside try/catch) hides markers, lines and the order legend. The strip stays.
- **Live**: refreshed at once after an order or a cancel, then on the existing intervals. The position comes from the terminal's one portfolio poll. Fills and open orders for the one instrument are a new read of two existing endpoints on the orders interval.
- **Screen readers**: the position strip, the order legend and a hidden list of the latest ten fills.
- **Numbers**: no money arithmetic in the browser and no API change (D-129). Strings become numbers only in `lib/chart-data.ts`, to place markers, lines and the axis range.

Limits:

- A line or marker more than one visible price range from the candles does not stretch the axis, so it is out of view; the strip and legend still show it.
- At most 500 fills are read for one instrument.
- Markers on the same candle can overlap, and a line label can cover part of a marker near it.
- The arrows are placed at the fill price, not under or over the whole candle.
- The accessibility scan in the new test runs from the top of the page. With the page scrolled, the sticky bar covers part of the watchlist "add" button and the scan reports its target size.
- The screenshots use test quotes chosen to sit on the test candles.

Long position in profit:

![profit](s2b-profit-1440x900.png)

Long position in loss:

![loss](s2b-loss-1440x900.png)

Resting limit order:

![limit](s2b-limit-1440x900.png)

### A request loop found and fixed (it was already on `main`)

While a finished order's result was on screen, the page re-read the book, the portfolio and the order lists in a loop: 1,147 requests in 3 seconds, measured before the fix. The ticket's "order finished" effect depended on a callback that is new on every render and that itself re-renders the page. It now runs once per finished order. A new test counts the requests. `main` and `phase/m12-ui-premium` have the same code, so any deployment built from them has this loop. The first S2b full run failed three tests (196 of 199); two of them came from this.

Changed in an existing test: the phone accessibility scan of a stale instrument now scrolls the interval tabs clear of the fixed Buy / Sell bar first, because the position strip moved them partly under it.

### S2b full suite

One uninterrupted run from a clean build on 2026-12-04 (13:10 to 13:38, no sleep or clock events), commit `b522daa`: format, lint, typecheck and build pass; unit 1,493 passed (65 files); integration 560 passed, 5 skipped (44 files passed, 4 skipped); end to end 200 of 200, plus 3 of 3 in the always-open configuration.

## Four fixes before S3

- The header chip reads "SIM STREAM", not "REAL-TIME" (D-130).
- 24h high and low now come from the server for every instrument: `GET /v1/market/day-range`, computed from stored 15-minute candles with the decimal helpers (D-131). The browser calculates nothing.
- The ticket says "Enter a quantity" only after you have typed or pressed the submit button.
- The panel headers show counts. "Open orders N" sits in the Positions header, because the Open orders header itself is below the fold on short screens.

These went in as two commits (`59adbfc`, `5d6ea6c`), not the one asked for.

## S3: Portfolio

Numbered panels: equity curve (amber columns, one per stored daily snapshot; 1W, 1M, 3M, 1Y), allocation, performance, open lots, P&L contribution. Positions, Markets and Open orders stay as panels 6 to 8, with the exact amounts below.

![portfolio](s3-portfolio-1440x900.png)

Mock for comparison: [Portfolio.png](../../design/m13/Portfolio.png). Full page: [s3-portfolio-1440x900-fullpage.png](s3-portfolio-1440x900-fullpage.png). Also captured at 1280x800, 1024x768 and 390x844.

The equity rows in the screenshot are made up by a test-only control hook, so the columns have something to draw; the headline figures and lots come from real simulated orders. A real new account shows a short note until two daily snapshots exist.

New read-only endpoint: `GET /v1/portfolio/lots` (D-132), the open lots with cost remaining. A sell consumes the oldest lot first (D-11), which the end-to-end test checks. No write path changed.

Differences from the mock:

- No fill count in Performance: no endpoint returns it exactly.
- 1Y instead of ALL, because the history endpoint returns at most 366 days.
- Positions, Markets, Open orders and Exact amounts are kept; the mock does not have them.
- The footnote says only what the system does. The mock's "reconciled on every fill" and the "reconciled" status line are left out.
- Each lot row is rounded on its own, so rows may differ from the total by a cent; the footnote says so.
- The page refreshes on its interval, not the instant a fill happens elsewhere.

Checks: `e2e/portfolio-terminal.spec.ts` covers the panel figures, a round lot cost, the ranges, FIFO after a sale, no sideways overflow at 1280, 1024 and 390, and axe with 0 violations at all four sizes.

## S3b: Portfolio, elite pass

| State           | Before                                    | After                                   |
| --------------- | ----------------------------------------- | --------------------------------------- |
| Empty account   | ![before](s3b-empty-1440x900-before.png)  | ![after](s3b-empty-1440x900-after.png)  |
| Sample activity | ![before](s3b-sample-1440x900-before.png) | ![after](s3b-sample-1440x900-after.png) |

Frontend only (D-135, **proposed**). Total equity is the hero beside the equity curve; realised, unrealised and fees are a thin strip; the demo's two cards are one bar; allocation is a ring with its table; position rows are 24 px; the screen is no longer capped at 1440 px (cap 2200).

**Removed or moved, as agreed before the work:** Performance's Start balance, Held for orders and Cash weight; the equity panel's large Equity figure and Start/Now text; the "N open positions" note. Allocation keeps its Value column and Total row.

To check:

- **No day P&L:** the server sends none. The hero shows total return (founder's choice), so total return is not repeated in the strip.
- The small bar inside each allocation row went; the ring replaces it.
- The long sample-activity paragraph is now the button's tooltip and screen-reader description. A phone has no tooltip.
- With exactly one snapshot the label still reads "Awaiting first daily snapshot", as specified.
- Incomplete days are marked on the curve and named in words and in the data table ("Marked days", was "Hollow columns").
- #6f7782 labels pass contrast only on the two darkest surfaces, so they are used only there.
- The request cites D-129 for "no money arithmetic in the browser"; that rule is D-103.

Assertions changed: the equity curve is a canvas chart, so column counts became the chart's point count; the SVG equity-line tests became tests of the summary and data table; the "low empty panel" and "one equity figure when narrow" test now checks the dashed baseline and its fixed height; allocation colours are read from ring strokes.

Lighthouse 13.6.0 on `/portfolio`, signed in to a demo account in the local compose stack, one run each:

| Account         | Preset  | Performance | Accessibility | Best practices | CLS   |
| --------------- | ------- | ----------- | ------------- | -------------- | ----- |
| Empty           | desktop | 100         | 100           | 100            | 0.009 |
| Empty           | mobile  | 100         | 100           | 100            | 0.000 |
| Sample activity | desktop | 100         | 100           | 100            | 0.023 |
| Sample activity | mobile  | 99          | 100           | 100            | 0.007 |

These demo accounts have no daily snapshots, so the runs do not include the loaded equity chart. `e2e/portfolio-elite.spec.ts` checks axe, layout shift, overflow and the Alt panel keys at 1440x900, 1280x800 and 1024x768.

**Full suite:** one uninterrupted run from a clean build on 2026-12-08 (22:59 to 23:31, no sleep or clock events): format, lint, typecheck and build pass; unit 1,521 passed (70 files); integration 573 passed, 5 skipped (46 files passed, 4 skipped); end to end 225 of 225, plus 3 of 3 in the always-open configuration.

## S4: command line and keyboard

- The command line takes a symbol or name (Enter jumps, even before the results have appeared) and `/chart`, `/orders`, `/portfolio`. Anything it cannot do is said under the line; there is no browser alert.
- F1 help, F2 markets, F3 chart, F4 orders, F5 portfolio, F9 settings (text size and shortcuts on or off), Ctrl+K and `/` for the command line, Alt+1..9 for panels, `?` for help. One handler in the shell; ignored in fields and under dialogs.
- Every key has something to click: the F-key bar, the command line, and "Go to a panel" buttons in the help dialog.
- Focus ring: 2 px amber, drawn inside a focused panel.

![shortcuts](s4-shortcuts-1440x900.png) ![command error](s4-command-error-1440x900.png)

To check, or differences:

- **Plain F1, F3, F5, F6 and Ctrl+K have browser meanings.** The spec asks for them, so VANTAGE takes F1, F3, F5 and Ctrl+K while shortcuts are on (and F6 since S5). Ctrl+R and Shift or Ctrl+F5 still reload (D-133).
- F6 and `/ledger` came with S5 (below).
- F2 opens the Markets panel of the portfolio; F9 opens a small settings dialog, since there is no settings screen.
- The dialogs are native modal `<dialog>`: Tab never reaches the page behind them, but can pass to the browser's own controls.
- The `/` key now obeys the shortcuts off switch.
- **Typing a command:** `/` from the page only moves to the command line, so type the slash again for a command. A bare "orders", "chart" or "portfolio" that matches nothing says which command to type. A `/` typed in the line is part of the text.
- Changed in an existing test (`change.spec.ts`): after Escape the test no longer presses `/` again, which now types a slash.
- Not checked with a screen reader.

After the S4 review (D-133 approved): the first press of F5, F3 or Ctrl+K shows a one-time hint under the command line ("F5 opens Portfolio. Use Ctrl+R to reload."). It is remembered in the browser. With shortcuts off, every browser key works as usual.

## Automatic density

Without a saved choice, a window under 800 px high is compact. The choice is a cookie the server reads, so there is no flash and no inline script (D-134).

| Window   | Depth rows visible, before → after   | Blotter visible, before → after |
| -------- | ------------------------------------ | ------------------------------- |
| 1366x768 | 8 → 9 of 30                          | 90 → 108 px                     |
| 1536x730 | 8 → 9 of 30                          | 52 → 70 px                      |
| 1440x900 | 8 → 8 of 30 (comfortable, unchanged) | 222 → 222 px                    |

**The gain is small.** One more Depth row and 18 px of blotter; the Orders panel is still below the fold on the short sizes. Getting much more would mean changing the layout, not the density.

1366x768: [before](density-1366x768-before.png), [after](density-1366x768-after.png). 1536x730: [before](density-1536x730-before.png), [after](density-1536x730-after.png). 1440x900: [before](density-1440x900-before.png), [after](density-1440x900-after.png).

Choices to check: phones are left out (their touch sizes are their own and they have no switch), and the settings dialog has an "Automatic" option so a saved choice can be undone.

## S3 polish (screenshot review)

- With fewer than two snapshots the equity panel is a low strip on its own row: "Start X · Now Y" and the note. Allocation and Performance share the next row.
- At 1100 px and below, panel 1 no longer repeats the equity or total P&L shown in the summary strip.
- The header reads "Updated … · oldest price …", both values from the server (no new field). "Updated" is when the server calculated the answer, not the age of the prices. The dates in these screenshots come from the tests' fixed clock; the demo uses the real one.

![empty equity](s3-equity-empty-1440x900.png)

## S5: Ledger

F6, `/ledger` and the phone's More menu open it. It has three panels: the journal (filters, debit and credit lines, totals), reconciliation, and balances.

**What the API had:** history titles only; no journal lines, no balances by ledger account, and no way for a user to run a reconciliation. I added three read-only routes (D-126, **proposed**; the instructions say D-123, which was already taken): `GET /v1/ledger/journal` (paginated), `/balances` and `/reconciliation`. They need a session, read only that user's account, and run in a read-only database transaction. No write path, trigger, migration, matching or fee logic changed. The database does every sum.

**Reconciliation:** the existing `reconcileAccount` runs when the user presses the button. Nothing is stored, so each visit starts at "NOT RUN", and the time shown is that run's time. Limit: 10 runs a minute per user.

![ledger](s5-ledger-1440x900.png)

[1280x800](s5-ledger-1280x800.png), [1024x768](s5-ledger-1024x768.png), [390x844](s5-ledger-390x844.png). The journal times in these screenshots come from the database clock and "Run at" from the tests' fixed clock; in the demo both are real time.

To check:

- **The check names say only what is checked**, so some are shorter than the spec statement. Not checked by `reconcileAccount`: I5's "never more than the order quantity", and I6's duplicate (order, sequence) and quote-time clauses.
- Two checks have no invariant number in the spec ("Cost" and "P&L"). They are shown because the function runs them.
- A failed check shows how many violations, not their messages.
- I8 and I9 are not implemented and not shown.

Differences from the mock: the real account types and short transaction ids instead of the mock's names and entry numbers; balances are signed (positive is debit); no "RECONCILED hh:mm:ss" in a status bar; below 640 px the entry id and time move into each entry's title row so that debit and credit fit.

F6 is also a browser key (address bar). It is taken while shortcuts are on; the one-time hint covers only F5, F3 and Ctrl+K, as asked.

## S5b: Ledger review fixes

**Was the "BALANCED" badge from a real run?** Yes, `reconcileAccount` really ran. The two dates came from two clocks: journal times are the database's, while "Run at" and "As of" were the application's, which the end-to-end tests freeze at 2026-11-10. In the demo both were real time, but the screen should not depend on that, and it had no way to say a run was out of date.

- "Run at" and "As of" are now the database's time, the same clock as the journal.
- **STALE** replaces BALANCED (or NOT BALANCED) once the ledger has more transactions than the run saw. The count is compared, not times: the ledger only grows, and a count is not misled by clocks or commit order. The screen looks again on the portfolio's refresh interval while the tab is visible, and journal and balances move together.
- Footnote under the checks: "I8, I9 specified, not yet implemented."
- One-line check names, with the full statement as a tooltip and for screen readers. A phone has no tooltip.
- Between 900 and 1100 px the journal scrolls inside itself and reconciliation and balances sit side by side. At 1280x800 and 1024x768 the balances and the immutability note are on the first screen.
- One spelling: "Realised". The terminal panels said "Realized"; the ledger account `REALIZED_PNL` is shown as `REALISED_PNL` (the stored code is unchanged).
- Found with real demo data and fixed: a long memo pushed the Credit column out of sight, and eight-decimal amounts were clipped at 390 px.

Not covered by STALE: a change that adds no ledger transaction (for example reserving shares for a resting sell). A new run checks it.

Screenshots from a demo account with sample activity, after a real run in the local demo: [1440x900](s5b-ledger-demo-1440x900.png), [1280x800](s5b-ledger-demo-1280x800.png), [1024x768](s5b-ledger-demo-1024x768.png), [390x844](s5b-ledger-demo-390x844.png), and [STALE after cancelling the resting orders](s5b-ledger-demo-stale-1440x900.png). The pictures under S5 above are from before these fixes.

Assertions changed: "Run at" is no longer the frozen test time; the ledger answers carry `ledgerEntryCount`.

**Full suite:** one uninterrupted run from a clean build on 2026-12-09 (00:13 to 00:42, no sleep or clock events): format, lint, typecheck and build pass; unit 1,523 passed (70 files); integration 574 passed, 5 skipped (46 files passed, 4 skipped); end to end 232 of 232, plus 3 of 3 in the always-open configuration.

## S6: Landing and sign-in alignment

**Deliberate step beyond the brief (D-136, PROPOSED):** the M13 brief said "do not redesign". The founder asked for "Try the demo" as the clear primary action and a short, dense page, and chose a one-click demo on the landing page. That is a larger change than colours and fonts, so it is recorded as D-136 and waits for approval.

- **Primary action.** One amber button "Try the demo · no sign-up" on the landing page, above the fold at 1440x900, 1280x800 and 390x844. One click creates the temporary account through the normal registration endpoint (generated `demo-<hex>@demo.invalid`, random password, never shown, stored or put in a URL) and opens the portfolio. The adult-and-terms line sits under it. On /login and /register the demo button comes first, then "or sign in" / "or create an account"; the email-form buttons are now secondary (ghost). With DEMO_ACCOUNTS off the hero shows Create account and Log in, and no demo button anywhere (control test).
- **Short and dense.** Landing height at 1440 px: 1,062 px (one screen and a bit); at 1280: 1,100 px; at 390: 2,329 px. Before: 3,639 px at 1440. Removed: the tilted mock terminal, the aurora, stars and grid effects, the repeated closing "Start with $10,000" band, and the duplicate footer link column. Kept as compact terminal panels: how the ledger works (example entry), order types, trust points, the four counted facts, the FAQ (same four questions and answers), and the same copy rules (no "real money" claims, no false numbers).
- **Same system as the app.** Panels use the `pn` header with a numbered amber tag, square corners, the same tokens and mono font; the sign-in card has a square border and an amber top edge (the old stray rounded ring is gone).
- **Dead code removed.** CandleBackdrop, Sparkline and Avatar use in the auth pages; CSS for the aurora, stars, grid texture, ring card, mock slot, tilt, feature cards, icon tile and CTA band.
- **Facts line.** `LANDING_FACTS` still says 1,461 unit and 559 integration tests, as `docs/FACTS.md` does (a test compares them). The suite now has more (1,523 and 574). The numbers are old but true as a lower bound; I did not change FACTS in this stage.

Screenshots (before and after) in `docs/phase-reports/m13/`: `s6-landing-{1440x900,1280x800,390x844}-{before,after}.png`, `s6-landing-1440-fullpage-{before,after}.png`, and the same for `s6-signin-*` and `s6-register-*`. No console errors on any of the nine after pages.

Assertions changed:

- `landing.spec.ts`: the `landing-mockup` checks (aria-hidden, contains SIM) are replaced by: no mock terminal, the demo button is visible and amber, and the page height has a ceiling (2,000 px at 1440, 4,200 at 390). New test: one click on the home page creates a demo account, lands on the portfolio, and the password is in no URL or page.
- `a11y-security.spec.ts`: the Tab order on /login has one more stop, the demo button, between the tabs and the email field.
- `demo.spec.ts` and `always-open.spec.ts`: the home page joins /login and /register in the "present" and "absent when the flag is off" checks.

## Deliberate differences from the mock

- Command line 24 px, not 22 (tap-target rule, approved).
- Only function keys that do something: F1 to F6 and F9. F7 and F8 are left out (D-127).
- Interactive rows are 24 px (tap-target rule).
- No CUM column in Depth and no "Cash" total in Account: the server sends neither and the browser does no money or quantity arithmetic.
- "Quote ticks" instead of Time & Sales: there are no trade prints.
- VWAP removed: no defined session. 24h high/low only for markets that trade around the clock.
- IBM Plex is downloaded at build time, so building needs internet.

## Assertions changed in existing tests

- At 1100 px and below, one panel shows at a time: tests open the panel's tab first; the 1024 and 768 layout tests check each tab; the phone "Book | Positions | Orders | History" test is rewritten for the tab strip.
- "Open orders (n)" replaces "Orders (n)" on the phone.
- Chart styles: "Line" is a real line series; the filled chart is "Area".
- Watchlist rows: at least 24 px (was more than 40).
- Chart skeleton: reserves at least 220 px (was exactly 360); the drawn chart must still equal it.
- The 401 mid-order test holds the page's polls so that only the order request can meet the expired session.
- Phone cards: the holdings, positions and open-orders checks wait for the switch from table to list (a race).

- S3: the equity chart is columns, so `<polyline` became `<rect` and "Hollow points" became "Hollow columns" in the display test.
- Four fixes: "REAL-TIME" became "SIM STREAM" in label tests; an untouched ticket no longer shows a reason; the browser-side 24h high/low test was replaced by engine and endpoint tests.

- S5: `/ledger` now opens the screen (it said "not built"); F6 moved from the keys left to the browser to the keys taken.

## Test results

See "Full suite" below. Several long runs were spoiled by the laptop sleeping; they are not counted.

### Full suite

One uninterrupted run from a clean build on 2026-12-04 (10:21 to 10:49, no sleep or clock events), commit `16e1e37`:

| Step                                  | Result                                             |
| ------------------------------------- | -------------------------------------------------- |
| Format, lint, typecheck, build        | pass                                               |
| Unit                                  | 1,485 passed (64 files)                            |
| Integration                           | 560 passed, 5 skipped (44 files passed, 4 skipped) |
| End to end                            | 198 of 198 passed                                  |
| End to end, always-open configuration | 3 of 3 passed                                      |

### S3 full suite

One uninterrupted run from a clean build on 2026-12-04 (22:03 to 22:31, no sleep or clock events), on the S3 code as committed: format, lint, typecheck and build pass; unit 1,498 passed (66 files); integration 565 passed, 5 skipped (45 files passed, 4 skipped); end to end 204 of 204, plus 3 of 3 in the always-open configuration.

The run before it is not counted: the laptop slept during it, and one test timed out. It also caught a real fault of mine: the S3 account strip had moved and reworded "Excludes positions without a price" and dropped the "Virtual money … Prices are simulated" line. Both were restored; no test was changed for this.

### The test-only snapshot route (asked after S3)

`POST /snapshots` exists only in the test server (`apps/api/src/testing/e2e-server.ts`), which the end-to-end setup starts by hand. It was not in the compiled build, but the API container image did copy the sources, `src/testing` included (it already did before M13). Changed:

- The route needs `E2E_SNAPSHOT_HOOK=on` (off by default; only the end-to-end setup sets it) and is refused when `NODE_ENV=production`.
- The `Dockerfile` removes the API sources from the image and fails the build if test server files remain. This is the one change to a deployment file in M13.
- `tools/test-hooks.test.ts` checks the switch, the build exclusion, that no shipped source imports the test folder, and the Dockerfile step.

Checked on the rebuilt demo: no test server file in the image; `POST /snapshots` on the API answers 404; nothing listens on the control port. Run for this change: lint, typecheck, build, unit (1,501 passed), the portfolio end-to-end spec (4 of 4). The full suite was not repeated.

**Deliberate exception, approved:** the M13 instructions say not to touch deploy files. This `Dockerfile` change is an exception, approved after S3.

### Allocation colours (after the S3 review)

Cash has its own neutral colour, money held for orders another, the five largest positions by market value one each, and all further positions share an "Other" colour. In the bar "Other" is one segment; the table, which is the legend, lists those positions under an "Other (N positions)" heading with the same colour. It shows no summed value for "Other", because the server sends none and the browser does no money arithmetic.

![allocation](s3-allocation-1440x900.png)

## Merge checklist

- [ ] The `Dockerfile` fix (commit `71dd345`: test sources are not shipped in the API image) must be on `main` before any deploy.
- [ ] The request-loop fix (see S2b) is not on `main` either; a deploy from `main` as it is has the loop.

## S4, density and polish: test results

On commit `624fa41`, 2026-12-05. **Not one uninterrupted run:** the laptop slept during the full run.

| Step                           | Result                                             | When                                            |
| ------------------------------ | -------------------------------------------------- | ----------------------------------------------- |
| Format, lint, typecheck, build | pass                                               | full run from a clean build, before the sleep   |
| Unit                           | 1,514 passed (68 files)                            | same run, before the sleep                      |
| Integration                    | 565 passed, 5 skipped (45 files passed, 4 skipped) | rerun alone, 13:25 to 13:39, no sleep           |
| End to end                     | 216 of 216, plus 3 of 3 always-open                | full run, 13:05 to 13:24, after the laptop woke |

In the full run the integration step contained the sleep (12:07 to 12:59) and one benchmark exceeded its 600 s limit; that step's result is replaced by the rerun. An earlier run on `13e8bd5` is not counted (slept overnight); it also caught a real fault from S4, the `change.spec.ts` step described above, which my targeted runs had missed.

## S5: test results

One run from a clean build on 2026-12-05 (22:08 to 22:40, no sleep or clock events), on the S5 code as committed. **It did not pass:** drive C: filled up during it.

| Step                                  | Result                                             |
| ------------------------------------- | -------------------------------------------------- |
| Format, lint, typecheck, build        | pass                                               |
| Unit                                  | 1,521 passed (70 files)                            |
| Integration                           | 573 passed, 5 skipped (46 files passed, 4 skipped) |
| End to end                            | **219 of 221 passed, 2 failed**                    |
| End to end, always-open configuration | 3 of 3 passed                                      |

Both failures reported `ENOSPC: no space left on device`: "no sideways overflow at 1280x800" (ledger) and the stale-quote chart test.

Rerun afterwards with the disk still nearly full (about 256 MB free): the stale-quote test passed; the ledger 1280x800 test did not run to completion (the test worker crashed, exit code 134). A third test caught by the same filter (portfolio, 1280x800) timed out while typing into the sign-up form; it had not failed in the full run.

The ledger 1280x800 test passed in the ledger spec run alone (4 of 4, 22:08) just before the full run. That does not replace a clean run: **the suite has to be repeated once there is disk space.**

**Repeated with disk space, and passed:** one uninterrupted run from a clean build on 2026-12-08 (22:01 to 22:39, no sleep or clock events): format, lint, typecheck and build pass; unit 1,521 passed (70 files); integration 573 passed, 5 skipped (46 files passed, 4 skipped); end to end 221 of 221, plus 3 of 3 in the always-open configuration.

## S6: test results

One uninterrupted run from a clean build on 2026-12-09 (13:33 to 14:01, no sleep or clock events): format, lint, typecheck and build pass; unit 1,523 passed (70 files); integration 574 passed, 5 skipped (46 files passed, 4 skipped); end to end 233 of 233, plus 3 of 3 in the always-open configuration. An earlier attempt was cut off when the session ended and also failed the format check (the regenerated `docs/FACTS.md` was not formatted); it is not counted.

## S7: the end of the phase

### 1. Landing page counts

`landing-facts.ts` and `docs/FACTS.md` now say 1,524 unit tests, 574 integration tests and 249 end-to-end tests (3 more in the always-open configuration). The landing page shows all three ("unit tests, plus 574 integration and 249 end-to-end"). `landing-facts.test.ts` still compares the page with FACTS.md and has a new test for the end-to-end row. The landing end-to-end test reads the number from `landing-facts.ts` instead of the literal "1,461".

### 2. Keep-awake processes

The keep-awake script ran only during the long test runs. It was stopped after the runs and a process listing showed none left (see the end of this section).

### 3. Tabbed bottom blotter on a short window (D-137, PROPOSED)

From 1101 px wide and under 900 px high, the four bottom panels (Positions, Open orders, Fills, Ticks) share one 168 px strip with a tab bar; Alt+6 to Alt+9 open the matching tab. The upper area keeps at least 490 px, so the order ticket, the BUY button and the depth are on the first screen at 1366x768, 1280x800 and 1280x720 (the original 722 px problem). At 900 px and above nothing changes. New end-to-end checks in `terminal-fit.spec.ts` for the three sizes, and a control test at 1440x900.

Cost: at these heights the depth shows about 2 to 3 levels per side and the watchlist about 4 symbols before they scroll.

### 4. Landing at 1280x800

`landing.spec.ts` now runs at 1440x900, 1280x800 and 390x844: no horizontal overflow, axe, height limit, and a layout-shift test (CLS below 0.1) at each size.

### 5. Lighthouse (production build in the demo containers, simulated throttling)

| Page                 | Desktop (perf / a11y / best practices, CLS)     | Mobile (perf / a11y / best practices, CLS)   |
| -------------------- | ----------------------------------------------- | -------------------------------------------- |
| Landing              | 100 / 100 / 100, 0                              | 72, then 96, 86, 95 on repeat / 100 / 100, 0 |
| Sign-in              | 81, then 100, 100, 100 on repeat / 100 / 100, 0 | 99 / 100 / 100, 0                            |
| Portfolio, empty     | 100 / 100 / 100, 0.019                          | 86 / 100 / 100, 0                            |
| Portfolio, with data | 100 / 100 / 100, 0.041                          | 90, then 82, 81, 95 on repeat / 100 / 100, 0 |
| Terminal             | 100 / 100 / 100, 0.012                          | **82, 82, 83, 83** / 100 / 100, 0.012        |
| Ledger               | 100 / 100 / 100, 0.002                          | 94 / 100 / 100, 0                            |

Accessibility 100, best practices 100 and CLS below 0.1 everywhere. **Below the 90 target:**

- **Terminal, phone: 82 to 83, every run.** Total blocking time is about 700 ms. The cause is the shared client script (zod, the contracts schemas and the framework): about 1.1 s of scripting under the 4x CPU slowdown, 11 long tasks. The M11 figure was 93 to 94, so this is a regression I did not fix; it needs the contracts validation split out of the first-load bundle.
- **Portfolio, phone: 81 to 95, mean about 86.** Same cause.
- Landing phone and sign-in desktop were 72 and 81 on the first run, right after the containers restarted (cold start); the repeats were 86 to 96 and 100. Landing phone still dips under 90 on one of three repeats.

### 6. Final axe pass

New `axe-all.spec.ts`: axe (WCAG 2 A and AA, 2.1 and 2.2 AA, best practice rules, all impacts) on /, /login, /register, /about, /third-party-notices, /portfolio, /orders, /activity, /ledger (also after a reconcile), the terminal and each blotter tab, at 1440x900, 1280x800, 1024x768 and 390x844. 8 tests, 0 violations. It found two real faults, both fixed: duplicate landmark names on /portfolio (open orders) and on the terminal (order ticket); both sections are now `role="group"`.

### 7. Flaky check: the suite five times

Five runs of the default end-to-end suite, one after the other, on the final code (22:07 to 23:50):

| Run | Default suite         | Always-open |
| --- | --------------------- | ----------- |
| 1   | 249 passed (20.5 min) | 3 passed    |
| 2   | 249 passed (19.0 min) | 3 passed    |
| 3   | 249 passed (20.0 min) | 3 passed    |
| 4   | 249 passed (20.5 min) | 3 passed    |
| 5   | 249 passed (20.8 min) | 3 passed    |

**No test failed in any run.** No retries were used.

### 8. Screenshots against the mocks

Before (the S6 state) and after, at 1440x900 and 1280x800: `s7-terminal-*`, `s7-portfolio-*`, `s7-ledger-*`, `s7-landing-*` (each `-before.png` and `-after.png`). My scores (out of 10, against the mocks; Landing has no mock): Terminal 8, Portfolio 8, Ledger 8 to 9, Landing 9.

Gaps still visible:

- **Terminal:** the mock has a status footer line and chart range buttons that are not built (no feature behind them). At 1280x800 the depth book and watchlist are cramped (D-137 trade-off). At exactly 900 px high the Orders panel is clipped at the bottom; the tabbed mode could be extended to 900 to 959 px (needs your decision). Time & Sales is "Quote ticks" (no trade prints).
- **Portfolio:** the range buttons of the mock's equity curve are not built; "Cash" total and CUM columns are absent by design (no browser money arithmetic).
- **Ledger:** the status footer is not built; invariants I8 and I9 are not implemented.
- **Landing:** no mock; checked against the app's terminal style only.

### Decisions D-125 to D-137

| D     | Subject                                                    | Status       |
| ----- | ---------------------------------------------------------- | ------------ |
| D-125 | Terminal Pro replaces the M12 look                         | approved     |
| D-126 | Read-only routes for the ledger screen                     | approved     |
| D-127 | Function-key bar shows only keys that do something         | approved     |
| D-128 | The server computes the display figures the terminal needs | approved     |
| D-129 | The chart shows the user's own trades                      | approved     |
| D-130 | Freshness label "SIM STREAM", not "REAL-TIME"              | approved     |
| D-131 | The server gives the 24 hour high and low                  | approved     |
| D-132 | Read-only open lots for the portfolio                      | approved     |
| D-133 | Command line and keyboard                                  | approved     |
| D-134 | Automatic density, remembered in a cookie                  | approved     |
| D-135 | Portfolio hero and equity curve                            | **PROPOSED** |
| D-136 | Landing and sign-in: "Try the demo" is the primary action  | **PROPOSED** |
| D-137 | Tabbed bottom blotter on a short window                    | **PROPOSED** |

### Assertions changed in S7

- `polish.spec.ts` item 3: clicks the "Open orders" blotter tab first (the default 1280x720 window now has the tabbed blotter).
- `terminal-fit.spec.ts`: the overlap check skips panels that are put away (width and height 0).
- `landing.spec.ts`: the number comes from `LANDING_FACTS`; the height ceiling is 2000 px from 1280 wide.
- `landing-facts.test.ts`: one new test (end-to-end row). Existing ones unchanged.
- The landmark fixes (`role="group"`) changed no test.

### Open items

1. Terminal and portfolio phone Lighthouse below 90 (client bundle, see 5).
2. Depth and watchlist are short under 800 px high (D-137).
3. Orders panel clipped at exactly 900 px high.
4. Not built: chart and equity range buttons, status footer, ledger invariants I8 and I9.
5. D-135, D-136 and D-137 wait for your approval.
6. The counts on the landing page (1,524 / 574 / 249) are tied to the final run below; they must be updated with FACTS.md whenever tests are added.
7. Merge checklist above (Dockerfile fix, request-loop fix) still applies. Nothing was pushed or merged.

### Two final runs that failed, and the fix

Two full runs (00:29 to 01:07 and 01:07 to 02:00) each had one failure in 249: `terminal.spec.ts` "3. watchlist … stars persist across reload". Neither run is counted. The cause is a flaw in the test, not in the page. The test opened `/instruments/NVDA` and clicked `getByTestId('watch-star').first()`, meaning the header star. Once the watchlist rows are drawn, the first star in the page is the AAPL row's star, so that click removed AAPL and never added NVDA. The test had passed (six full runs) only because the click came before the rows had drawn. The runs were slower in the end, so the rows were in time. My first fix (waiting for the rows) made it fail every time (6 of 6 alone); the second fix clicks the NVDA star by `data-symbol` and passed 5 of 5 alone. **Changed assertion:** that line of the test, and the test now waits for the watchlist and the NVDA header and checks the NVDA row appears before the reload. The full suite was run again (next section).

## S7: test results

One uninterrupted run from a clean build on 2026-12-10 (02:03 to 02:34, no sleep or clock events), on the S7 code as committed: format, lint, typecheck and build pass; unit 1,524 passed (70 files); integration 574 passed, 5 skipped (46 files passed, 4 skipped); end to end 249 of 249, plus 3 of 3 in the always-open configuration. These are the numbers on the landing page and in `docs/FACTS.md`.

Runs that are not counted: a first run (format check failed on `polish.spec.ts`; the unit count was 1,524, not the 1,523 first written on the page) and two runs with the one watchlist-star failure described above. The five repeat runs (all green) were made on the code before the changes that followed them: the one test line, the formatting of `polish.spec.ts` and the unit count on the landing page and in FACTS. The final run above covers all of them.

The keep-awake processes were stopped after the final run; a process listing showed none left.

## Close-out

D-135, D-136 and D-137 are approved (statuses and the decision index updated).

### 1. Tabbed blotter up to 959 px high (D-137, amended)

The tabs now apply from 1101 px wide and below 960 px high (was 900), so the Orders panel is no longer cut off at exactly 900 px. Checked by end-to-end tests at 1440x900, 1366x768, 1280x800 and 1280x720: all four tabs, the ticket, BUY and the book are on the first screen, one blotter panel at a time. A 960 px high window keeps the four panels side by side (control test at 1440x960). **Changed assertions:** the control test moved from 1440x900 to 1440x960; `chart-trades.spec.ts` and `terminal.spec.ts` (bottom panel) open the Open orders or Positions tab first, because 1440x900 now has the tabbed blotter.

### 2. Mobile performance

**What I found.** `instrumentation-client.ts` imported zod only to call `z.config({ jitless: true })` (the CSP has no `eval`). That import runs on every page, so the whole library (a 105 KB script, 30 KB gzip) was in the first-load script of every route, the signed-out home page included. Two more imports (the error schema in `api-core`, the sign-up answer schema in the demo button) kept it there. The first guess in the S7 section (zod and the contracts cost most of the blocking time) was only partly right: in the Lighthouse trace the library cost about 80 ms of the terminal's blocking time; most of the rest is React rendering.

**What I changed (D-138, PROPOSED).** The flag is set on `globalThis.__zod_globalConfig` (the object zod reads, and creates only when it is missing), so zod is no longer imported at start-up; a unit test checks that this version of zod reads it and that the file does not import zod. `api-core` loads the error schema when a request fails; the demo button loads its answer schema when clicked. Every response is still validated against the contracts; nothing in the contracts or the API changed.

**JavaScript sent to the browser (production build in Docker, decoded / gzip):**

| Route             | Before          | After               |
| ----------------- | --------------- | ------------------- |
| Home (signed out) | 584 KB / 174 KB | **463 KB / 139 KB** |
| Portfolio         | 686 KB / 206 KB | 687 KB / 206 KB     |
| Terminal          | 958 KB / 288 KB | 960 KB / 288 KB     |
| Ledger            | 627 KB / 189 KB | 628 KB / 189 KB     |

The signed-in screens still use the schemas to check every answer, so their size is unchanged (the zod script moved from the start-up bundle into the route's own chunk, 122 KB).

**Lighthouse, mobile (4x CPU slowdown), three runs each, same demo build, before and after:**

| Page              | Before        | After                                                                      | Accessibility, best practices, CLS after |
| ----------------- | ------------- | -------------------------------------------------------------------------- | ---------------------------------------- |
| Terminal          | 82, 83, 83    | **90, 99, 97**                                                             | 100, 100, 0 to 0.005                     |
| Portfolio         | 82, 81, 95    | **100, 100, 98**                                                           | 100, 100, 0.007                          |
| Landing           | 96, 86, 95    | **89, 94, 100** (nine runs in all: 89, 94, 100, 92, 99, 100, 100, 99, 100) | 100, 100, 0                              |
| Sign-in (desktop) | 100, 100, 100 | 92, 100, 100                                                               | 100, 100, 0                              |

Total blocking time on the terminal fell from about 700 ms to 110 to 400 ms. **One run is under 90:** the first landing run (89), the first run after the rebuild with a cold server; the other eight landing runs were 92 or higher. (The first sign-in run, 92, is above the target.) I did not tune anything further and did not use any trick to reach the numbers. The cause of why a bundle that size was so slow on the terminal before is not proved: it moved with the removal of the early zod import, but I measured the effect, not the mechanism.

### 3. Selector hardening in the end-to-end tests

**Why.** The star test that failed twice in the final runs picked an element by position (`getByTestId('watch-star').first()`) among repeated elements. The first star in the page was the AAPL row, not the NVDA header. I searched every spec in `apps/web/e2e` for `.first()`, `.last()`, `.nth()`: about 100 uses in 27 files.

**What I found, and what I did.**

| Group                                                                                | Where                                                                                                                                                                                                                                                                                               | Result                                                                                                                         |
| ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Click or tap on an element chosen by position                                        | `ticket` (search result), `depth-book` (two cancel buttons, bid level 3, best ask), `phone` (bid level 3)                                                                                                                                                                                           | **Changed:** search results by `data-symbol`, depth rows by `data-level`, the two cancel buttons by the order's own price text |
| Assertion on a repeated element by position, where the test knows which one it means | search results in `change`, `search-instrument`, `sim-feed`; the newest order row in `limit-orders`, `terminal`, `sim-feed`; recent orders and the first ask row in `polish`                                                                                                                        | **Changed:** by `data-symbol`, `data-status` or `data-level`                                                                   |
| Position is the thing under test                                                     | `depth-book` (asks listed from the worst to the best, bids from the best), `orders-activity` (newest first, five rejections in a row), `portfolio-terminal` (lots oldest first), `ledger` (entries and totals), `fractional-crypto`, `search-instrument` ("the first result is the latest query's") | **Kept:** the order is the requirement; the tests say so                                                                       |
| Existence only ("at least one row is there")                                         | `watch-row`, `watch-price`, `lot-row`, `canvas`, `main`, `search-option` with `toBeVisible()`, phone filled-card checks                                                                                                                                                                             | **Kept**                                                                                                                       |
| Already stable                                                                       | star clicks by `filter({ hasText })` or `data-symbol`, all tab test ids                                                                                                                                                                                                                             | none needed                                                                                                                    |

**Source change (attributes only).** The order rows (cards and table, open and history), the cancel buttons and the instrument page's recent orders now carry `data-order-id`, and the order rows also `data-symbol` and `data-side` (`data-status` was already there). The ids are the ones the API already sends; no behaviour or text changed.

**Assertions changed:** the selectors in the sites marked "Changed" above; each test still checks the same text, counts and URLs. Searches for `data-symbol` and `data-status` are exact, so a test fails if the wrong row would have been picked.

### Close-out: final test results

One uninterrupted run from a clean build on 2026-12-10 (12:56 to 13:24, no sleep or clock events), started only after `prettier --check .` passed: format, lint, typecheck and build pass; **unit 1,526 passed (71 files); integration 574 passed, 5 skipped (46 files passed, 4 skipped); end to end 250 of 250, plus 3 of 3 in the always-open configuration.** The landing page and `docs/FACTS.md` carry these numbers.

Runs after the close-out commits that are not counted: one stopped after the laptop slept (lid or power button); one that failed the format check on `docs/FACTS.md` (an edit after formatting; every test passed); one with every step passing but a 75 second sleep (low battery) in the middle.

### Open items after the close-out

These replace the S7 list above (its items 1, 3 and 5 are done).

1. D-138 (PROPOSED) waits for approval.
2. One cold-start Lighthouse run of the landing page scored 89; the other eight were 92 to 100.
3. The signed-in screens still ship the schema library, because they check every answer against the contracts (by design).
4. The depth book and watchlist are short on windows under 960 px high (D-137 trade-off).
5. Not built: chart and equity range buttons, status footer, ledger invariants I8 and I9.
6. The counts on the landing page must be updated together with `docs/FACTS.md` whenever tests are added.
7. The merge checklist above still applies. Nothing was pushed or merged.

## S6b: the terminal picture on sign-in, register and the home page (D-139, PROPOSED)

Feedback after S6: the left side of the sign-in page was mostly empty. A real screenshot of the terminal (sample-activity demo account: candles, fill markers, position line, depth, positions) now fills it, in a thin frame labelled "Simulated data", with the example ledger entry as a small proof directly under it. The home page has the same picture beside the headline; its "How it works: the ledger" panel moved to the row of panels below. "Try the demo" stays the amber primary action.

- **Image:** `tools/build-hero-shot.mjs` regenerates it from a running build. AVIF (37, 78, 108 KB) and WebP (48, 92, 145 KB) in 720, 1080 and 1440 px, with real width and height, high priority on the home page. Below 1024 px it is hidden and not downloaded.
- **Not `next/image`:** image optimisation is off so that `sharp` is never shipped (D-116), and without it `next/image` makes no responsive sizes; a `<picture>` does.
- **D-139 amends D-120 too:** D-120 said the home page holds no price; the picture shows the simulated prices and figures of a throwaway demo account.

**Text (no claim left the site):**

| Where             | Before                                                                                                                                                  | After                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sign-in paragraph | "Start with $10,000 of virtual cash. Every trade is posted to an exact, auditable ledger, so your balance always adds up."                              | "Every trade posts to an exact, auditable ledger: balances always add up." (one line)                                                                                                      |
| Sign-in chips     | Virtual $10,000, Auditable ledger, Prices labelled SIM                                                                                                  | one line: Virtual $10,000, Prices labelled SIM ("auditable ledger" is in the paragraph)                                                                                                    |
| Home paragraph    | "Start with $10,000 of virtual cash and trade crypto, stocks and ETFs at market and limit prices. Every trade is posted to an exact, auditable ledger." | "Trade crypto, stocks and ETFs with $10,000 of virtual cash." Market and limit orders stay in "Order types"; the ledger claim stays in the line above the headline and in the ledger panel |
| Home ledger panel | "An illustration of one trade. Reconcile compares …"                                                                                                    | the reconcile sentence is in the panel text; the entry keeps its "Example entry" label                                                                                                     |

Screenshots: `s6b-signin-*`, `s6b-register-*`, `s6b-landing-*` (`-before.png`, `-after.png`) at 1440x900, 1280x800 and 390x844.

**Lighthouse, mobile (production build in Docker).** Accessibility 100 and CLS 0 in every run. Performance:

| Runs                                                                       | Landing                                | Sign-in                                |
| -------------------------------------------------------------------------- | -------------------------------------- | -------------------------------------- |
| First set of 3                                                             | 80, 100, 100                           | 92, 76, 79                             |
| Second set of 3                                                            | 87, 96, 96                             | 82, 98, 91                             |
| Alternating with the build before S6b, 7 each, after a warm-up: **before** | 83, 94, 98, 99, 92, 96, 87 (median 94) | 93, 92, 83, 89, 93, 81, 92 (median 92) |
| the same, **after**                                                        | 90, 94, 98, 99, 97, 96, 94 (median 96) | 89, 88, 93, 89, 92, 90, 92 (median 90) |

**Sign-in is not reliably 90 or more** (4 of 7 runs, before and after S6b alike): total blocking time of the sign-in form's script (hydration and the schema library for field checks), with the machine's own noise on top. S6b adds no script to it and the phone downloads no picture. Loading the form's schemas on submit, as D-138 does elsewhere, is the likely fix; not done here.

**Changed assertions:** `landing.spec.ts` also checks the example entry; new tests for the picture (loaded, labelled, on the first screen at 1440x900 and 1280x800; neither shown nor downloaded on a phone), 9 in all.

### S6b: test results

One uninterrupted run from a clean build on 2026-12-10 (20:57 to 21:31, no sleep or clock events), started only after `prettier --check .` passed: format, lint, typecheck and build pass; **unit 1,526 passed (71 files); integration 574 passed, 5 skipped (46 files passed, 4 skipped); end to end 259 of 259, plus 3 of 3 in the always-open configuration.** An earlier attempt is not counted: the laptop slept (lid or power button) a few minutes in, and two timing benchmarks failed because of it.
