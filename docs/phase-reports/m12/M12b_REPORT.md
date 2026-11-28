# M12b report: candles are the default chart

Branch `phase/m12-ui-premium` (M12 is not merged). Nothing pushed, nothing merged. Only `apps/web` and docs changed.
No new dependency, CSP unchanged, no new storage, no change to `chart-data.ts` or the number allowlist.

**Decision number:** the request named D-122, but D-122 already existed (M12, "numbers are set in Inter"). The file is
append-only, so this change is **D-123**. D-121 and D-122 are untouched.

## What changed

- Every timeframe (1m, 5m, 15m, 1h, 4h, 1d) opens with candlesticks. The switch reads `Candles` / `Line`; Line is the
  gradient area from M12.
- The choice is kept in memory for the visit, so it follows you to another symbol and resets on reload. No chart
  preference was stored before, so none was added.
- Candles: bodies, 1 px borders and wicks in `#22C58B` / `#F0586B`. The dashed last-price line keeps the M12 look (the
  colour of the day change). Grid, crosshair, tooltip, axis text, volume strip and attribution are unchanged.
- Phone (below 768 px): 7 px per candle through the library's `barSpacing`, newest candle in view, older ones a swipe
  away. **This applies to Line too:** on a phone both styles now open on roughly the latest 35 candles instead of
  squeezing all 200 into the width.

## Candle data (checked before the change)

200 candles on every timeframe for BTC-USD, ETH-USD, DOGE-USD, AAPL and SPY on the demo stack. Flat candles: 1 in
DOGE-USD 1m, 6 in AAPL 1m. Nothing was missing or too sparse.

## Verification

Run on commit `9168fc9`'s content, 2026-11-28.

| Check                          | Result                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------- |
| `pnpm typecheck`               | exit 0                                                                       |
| `pnpm lint`                    | exit 0                                                                       |
| `pnpm test:unit`               | 60 files, 1,458 tests passed (includes `tools/facts.test.ts`)                |
| `pnpm exec prettier --check .` | clean                                                                        |
| `pnpm --filter web test:e2e`   | 192 passed, 3 passed (always-open); 22:45 to 23:01, no sleep or clock events |

The known intermittent phone test passed; no rerun was needed. Integration tests were not run (no backend change).

## Tests changed

`e2e/terminal.spec.ts`: same two checks, order swapped to match the new default.

```diff
-      /^Area chart of closing prices of BTC-USD, 15m candles, simulated data, last price/,
+      /^Candlestick chart of BTC-USD, 15m candles, simulated data, last price/,
     );
-    await page.getByTestId('chart-kind-candles').click();
+    await page.getByTestId('chart-kind-area').click();
     await expect(page.getByTestId('chart-ready')).toHaveAttribute(
       'aria-label',
-      /^Candlestick chart of BTC-USD, 15m candles, simulated data, last price/,
+      /^Area chart of closing prices of BTC-USD, 15m candles, simulated data, last price/,
```

`e2e/landing.spec.ts`, the chart switch test (strengthened): it now expects candles pressed and Line not pressed at the
start, checks the two labels, checks every timeframe draws candles, switches to Line and back with the same legend value,
checks the choice survives a change of symbol, and checks a reload returns to candles. The old assertion that the area
button starts pressed is replaced by its opposite. Full diff: `git show 9168fc9 -- apps/web/e2e/landing.spec.ts`.

## Screenshots

In `after-candles/`: `terminal-candles-1440.png`, `terminal-line-1440.png`, `terminal-candles-390.png`,
`terminal-line-390.png`. The phone shots use a taller viewport (390 x 1200) so the fixed bars do not cover the chart.
No console errors and no horizontal overflow while capturing.

## Not verified or not changed

- No real phone: touch panning is covered only by the existing emulated phone e2e test.
- The 7 px phone spacing is judged from the screenshot; no test asserts it. Rotating a phone does not reapply it until
  the symbol or timeframe changes.
- Candle colours and the last-price line were checked by eye, not by test.
- Lighthouse was not rerun.
- The share image (`og-image.png`) and the M12 screenshots still show the area chart. The landing page's terminal
  drawing is a line illustration and was left as it is.
