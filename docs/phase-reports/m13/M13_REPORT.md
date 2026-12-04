# M13 Terminal Pro: report (in progress, waiting for the S2b review)

Stages S1, S2 and S2b are built. S3 has not been started. Branch `phase/m13-terminal`, not pushed.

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

## Deliberate differences from the mock

- Command line 24 px, not 22 (tap-target rule, approved).
- Only function keys that do something: F3, F4, F5 so far. F1, F2, F9 come with S4, F6 with S5. F7 and F8 are left out (D-127).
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

Not yet run for M13: Lighthouse, the final axe pass and the five-times flaky repeat (all belong to the end of the phase).
