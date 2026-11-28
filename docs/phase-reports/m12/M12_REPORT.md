# M12 report: pure-dark UI from the approved mocks

Branch `phase/m12-ui-premium`, from `phase/m11-polish` (M11 was not merged). Nothing pushed, nothing merged.
Only `apps/web` and `docs` changed. No new dependency. CSP unchanged. Order, auth, ledger, API and matcher logic unchanged.

The mocks were not in `Downloads\m12-mocks` (no such folder). The files used sit directly in `Downloads`; the terminal one is `Terminal.dc (1).html` (renamed by the browser; confirmed by its colours).

## 1. Per screen

| Screen                | What changed                                                                                                                                                                                                                                                                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens and primitives | New palette in `tokens.css`; shared card, pill, segmented control, tabs, button, input, table, avatar, skeleton, empty state classes (`components.css`); all animation in `motion.css`; inline SVG icons; generated avatar badges; new mark and favicon.                                                                                       |
| Terminal              | 60 px header with Equity, Cash, Total return, SIM badge; watchlist card with avatars and selected rail; instrument header; area chart with crosshair box (candles one click away, D-121); restyled ticket (submit now reads "Buy BTC-USD" and still opens the review step); book with depth bars and mid row; tabbed tables with status pills. |
| Portfolio and orders  | Equity hero with curve; cash (with reserved), invested, unrealised cards; positions table; open-order cards with the existing Cancel; orders and activity tables restyled.                                                                                                                                                                     |
| Sign in and register  | Split layout, headline, chips, tabbed card linking the two routes, example ledger entry, symbol strip without prices.                                                                                                                                                                                                                          |
| Landing (new, `/`)    | All sections of the mock. Signed-in visitors are redirected server-side. The terminal picture has no numbers and a "SIM · ILLUSTRATION" mark.                                                                                                                                                                                                  |
| Phone ticket          | Bottom sheet restyled, same component and logic.                                                                                                                                                                                                                                                                                               |
| Polish                | CSS-only motion, all disabled by reduced motion; 404 and error pages; share image re-shot; scrollbar and focus styling.                                                                                                                                                                                                                        |

## 2. Review rounds (scores out of 10, my own judgement from screenshots)

Columns: H hierarchy, A alignment/grid, S spacing, C colour, T typography, D surface depth, St states, P phone, L honesty labels.
**Motion is not scored: still screenshots cannot show it.** It is covered only by code and a reduced-motion test.

| Screen, round                      | H   | A   | S   | C   | T   | D   | St  | P   | L   | What stopped a line below 9                                                                     |
| ---------------------------------- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ----------------------------------------------------------------------------------------------- |
| Terminal 1                         | 9   | 8   | 7   | 9   | 9   | 9   | 7   | 7   | 10  | two stacked notices; extra header rows; stray volume label; muddy disabled button; crowded book |
| Terminal 2                         | 9   | 9   | 8   | 9   | 9   | 9   | 8   | 7   | 10  | sheet Close on its own row; broken estimate divider; wrapped phone tab                          |
| Terminal 3                         | 9   | 9   | 9   | 9   | 9   | 9   | 8   | 8   | 10  | header wrapped at 768 px; history result column crushed; clipped axis label                     |
| Terminal 4                         | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 10  |                                                                                                 |
| Portfolio 1                        | 8   | 8   | 8   | 9   | 8   | 9   | 9   | 9   | 10  | tall sample-activity card; no `$`; oversized arrow                                              |
| Portfolio 2 (+ order card columns) | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 10  |                                                                                                 |
| Sign in 1                          | 9   | 8   | 8   | 9   | 9   | 9   | 8   | 9   | 10  | tall card; cramped subtitle; wrapped ledger label                                               |
| Sign in 2                          | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 10  |                                                                                                 |
| Landing 1                          | 9   | 8   | 6   | 9   | 7   | 9   | 9   | 8   | 10  | figures and titles overlapping the text below (no line height); missing diamonds                |
| Landing 2                          | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 9   | 10  |                                                                                                 |

What still keeps the screens from 10: the app has two persistent notices (simulated data, demo account) the mocks do not, so content starts lower; the order book shows the server's default depth and runs past the fold; the phone chart controls take two rows.
Hover and pressed states were not screenshotted.

Screenshots: `before/`, `after/`, `rounds/`.

## 3. Verification

All run on commit `4aae123`, 2026-11-28 22:04 to 22:21, with no sleep or clock events in the Windows System log.

| Check                          | Result                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `pnpm typecheck`               | exit 0                                                                                 |
| `pnpm lint`                    | exit 0                                                                                 |
| `pnpm test:unit`               | 60 files, 1,458 tests passed                                                           |
| `pnpm --filter web test:e2e`   | 192 passed (desktop and phone), 3 passed (always-open); includes the axe and CSP tests |
| `pnpm exec prettier --check .` | clean                                                                                  |
| `git status` after the run     | clean                                                                                  |

The intermittent phone test in section 8 passed in this run.

Integration tests: not run (nothing outside `apps/web` and `docs` changed). No fresh-clone run.

### Lighthouse (production build in the compose stack, same machine)

Performance, M11 "before" → M12, runs listed in order:

| Page              | M11 today  | M12        | A11y      | CLS before → final            |
| ----------------- | ---------- | ---------- | --------- | ----------------------------- |
| Sign in, desktop  | 98, 99, 99 | 98, 96, 98 | 100 → 100 | 0.001 (one run 0.030) → 0.001 |
| Sign in, phone    | 80, 65, 65 | 75, 73, 73 | 100 → 100 | 0.002 → 0.002                 |
| Terminal, desktop | 100        | 100        | 100 → 100 | 0.027 → 0.003                 |
| Terminal, phone   | 92         | 91         | 100 → 100 | 0.003 → 0.003                 |
| Landing, desktop  | (new)      | 86, 94, 96 | 100       | 0.000                         |
| Landing, phone    | (new)      | 79, 84, 76 | 100       | 0.000 to 0.002                |

- Performance figures are from visible-window runs on both sides. Layout-shift fixes came after, and the final CLS column comes from a **headless** run (the screen was locked, so a visible window could not paint). That headless run scored higher (sign-in phone 83, 87, 97; landing phone 88, 92, 96) and is not used for the comparison.
- The M11 report recorded 84 to 89 for sign-in on a phone; the same M11 build measured 65 to 80 today, so only same-day numbers are compared.
- Best practices 100; SEO 63 (indexing is off by design, D-119).

## 4. Existing tests that were changed

Each follows an intended change; none was loosened.

- `tokens.test.ts`: pins the new palette; contrast now covers more pairs and every button gradient stop. The one control assertion moved from `--bg-3` to `--bg-4`, the surface where the dimmest text is now not allowed.
- `share.test.ts`: the favicon is the new mark. `states.test.tsx`: shimmer replaces pulse, and the test now checks that every animation sits inside the reduced-motion guard.
- e2e: theme-colour literal; search placeholder; chart label (checks both area and candles); chart skeleton height 440 → 230 at that viewport, plus a new check that the drawn chart equals it; `/` no longer redirects to `/login` (D-120); keyboard walk presses past the two new tabs; unit count on the landing page.
- New: `landing.spec.ts`, `landing-facts.test.ts`.

## 5. Defects found and fixed along the way

- The `/` search shortcut could be lost if pressed right after a page change (it was attached after paint; heavier pages widened the window). Reproduced at 5 of 16 runs, 20 of 20 after the fix.
- After sign-in the app opened scrolled under the sticky header.
- Introduced and fixed within M12: a symbol truncated at 1024 px; text below contrast while fading in (the entrance now slides without fading, a departure from "fade-up"); a second link matching "Orders".

## 6. Not done, or different from the mock

- Not returned by the API, so not shown: 24-hour range; a day change for the account (Total return shown); weekly interval (the app has 4h); unrealised P&L percent; asset names in the portfolio table; a "Total" including fee in the ticket (estimated cost and fee shown separately).
- Equity curve: a new account has no line until there are two daily snapshots.
- No account menu popover: avatar, name and a sign-out button.
- Prices removed from the sign-in price chip and symbol strip, and from the landing terminal picture.
- Landing nav "Markets" (no such page) is replaced by "Trust". "Audited ledger" reads "Auditable ledger" (nobody audited it).
- Primitives: table, tabs, segmented control and input are CSS classes, not React components. The tooltip class and the button success style are defined but not used; success is shown by the result dialog. There is no toast system.
- About and third-party-notices pages only inherit the new colours. No theme toggle existed.
- Colour departures for WCAG AA: the primary gradient's light stop ends above the text; the phone Buy/Sell bar uses deeper fills; disabled side buttons are tinted.

## 7. Decisions

- D-120: public landing page at `/` and the pure-dark design.
- D-121 (**PROPOSED, please confirm**): area chart by default with a candles switch.
- D-122: figures set in Inter with tabular numerals.

`docs/FACTS.md`: unit test count updated (1,434 → 1,458) and the decision index rebuilt.

## 8. UNVERIFIED

- Motion, hover and pressed states have not been reviewed by eye.
- Chromium only; no real phone, Safari or Firefox.
- Reduced motion is asserted on `/login` and `/` only.
- One intermittent e2e: "phone cards: holdings, open orders and history" once saw the server-rendered table before the phone cards replaced it (failed in 1 full run; 8 of 8 alone). The table-then-cards swap predates M12; the timing explanation is read from the code, not traced.
- The laptop slept during several runs (event log: lid or button, battery, idle). Those runs were discarded and repeated.
