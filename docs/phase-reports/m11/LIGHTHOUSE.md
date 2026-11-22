# Lighthouse before and after (M11 T3)

**Method (the same as M10, with two corrections noted below).** Lighthouse **13.6.0** (`npx lighthouse@13.6.0`, a one-off, not saved to any `package.json`) with the Chromium that Playwright already has (Chrome 156). The production build runs in the compose stack (project `vantage-lh`, web on port 3577, the SIM feed, the same image the demo uses). Desktop uses `--preset=desktop`; "phone" is Lighthouse's default mobile emulation with its default throttling. The terminal page (`/instruments/BTC-USD`) is audited **signed in**: a persistent headless Chromium with a debugging port holds a fresh demo session (the cookie never leaves the browser; nothing secret is printed) and Lighthouse attaches to it with `--port` and `--disable-storage-reset`. The login page is audited in a **clean, signed-out Chrome**, three runs per device because the shift varies between runs. Single runs on a laptop that is also doing other work: scores move by several points between runs; read them as ranges, not as exact figures.

**Corrections to what M10 reported.** (1) The M10 "login" numbers were taken from a browser that was already signed in, so they audited the page the login address redirected to. The "before" numbers below are of the real signed-out login page. (2) My first M11 attempts at the signed-in terminal also hit the login page (the audit tool reset the session), which the "redirects" finding showed; the numbers below are from the corrected runs. The M10 phone CLS of 0.175 was real, but belonged to the page that redirect led to; the same layout shift is reproduced on the signed-out login page and on the terminal's phone view below.

## Results

Scores are Performance / Accessibility / Best practices / SEO. CLS is cumulative layout shift. "Before" is the code at the start of T3 (after T1 and T2); "after" is the end of T3.

| Page                        | Before                                                                                  | After (indexing off, the default)                                                      | After (`ALLOW_INDEXING=on`)          |
| --------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------ |
| Login, desktop (3 runs)     | 99 / 100 / 96 / 91, 87 / 100 / 96 / 91, 95 / 100 / 96 / 91; CLS 0.035, 0.001, 0.001     | 99 / 100 / 96 / **63**, 99 / 100 / 96 / 63, 99 / 100 / 96 / 63; CLS 0.001 in all three | 100 / 100 / 96 / **100**; CLS 0.001  |
| Login, phone (3 runs)       | 78 / 100 / 96 / 91, 75 / 100 / 96 / 91, 78 / 100 / 96 / 91; **CLS 0.000, 0.000, 0.170** | 84 / 100 / 96 / 63, 89 / 100 / 96 / 63, 85 / 100 / 96 / 63; **CLS 0.002 in all three** | 84 / 100 / 96 / **100**; CLS 0.002   |
| Terminal (BTC-USD), desktop | 100 / 100 / 100 / 100; CLS 0.026; **`td-has-header` failing**                           | 100 / 100 / 100 / 63; CLS 0.015; `td-has-header` gone                                  | 100 / 100 / 100 / **100**; CLS 0.018 |
| Terminal (BTC-USD), phone   | 72 / 100 / 100 / 100; **CLS 0.407**; `td-has-header` failing                            | 93 / 100 / 100 / 63; **CLS 0.003**                                                     | 94 / 100 / 100 / **100**; CLS 0.003  |

## What changed and why

- **Phone layout shift (target < 0.1): fixed.** Cause, reproduced with a layout-shift observer on a slow network: at about 1.6 s the web font arrives and the text is set again in the real font, so the banner gains a line (+18 px) and the footer re-wraps, and the whole page body below moves. The fix declares the same self-hosted Latin font files with a **fallback face whose metrics are adjusted to the real font** (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override`, the technique `next/font` uses), so the lines wrap the same way before and after the font arrives. Phone CLS is now 0.002 on the login page (it was 0.170 in one of three runs) and 0.003 on the terminal (it was 0.407). A first attempt with `font-display: optional` also removed the shift but made the typeface, and so the wrapping, differ from one page load to the next (one end-to-end test became intermittent), so it was replaced.
- **`td-has-header`: gone.** The failing table was not ours: it is the chart library's own layout table around its canvases (`<table style="height: 312px; width: 378px">`). Those tables hold no data and are now marked `role="presentation"`. The depth book's price cell is also a row header (`<th scope="row">`) so that every data cell has a header relationship. axe stays clean (the end-to-end suite checks `td-has-header` explicitly, with a control that makes the rule fire).
- **`robots.txt`: valid.** It was a 404 page before (the "robots.txt is not valid" finding). It is now `User-Agent: *` / `Disallow: /` by default (D-119) and `Allow: /` with `Disallow: /api/` when `ALLOW_INDEXING=on`.

## Why SEO reads 63 with the default settings

This is deliberate and it is the whole of the difference. With the default `ALLOW_INDEXING=off`, `robots.txt` disallows everything (a private demo, D-119), and Lighthouse's `is-crawlable` audit then fails with "page is blocked from indexing", which costs the SEO category 37 points. With `ALLOW_INDEXING=on`, SEO is **100** on all four pages (the second column of the same code). Lighthouse's SEO score therefore measures the founder's choice here, not a defect.

## Not changed

- `errors-in-console` on the login page is a 404 for `/favicon.ico` (Best practices 96); the SVG favicon is part of T5 (D-119).
- Performance on the phone is limited by total blocking time (about 300 to 660 ms of script on a throttled mobile CPU: Next and React). I did not chase it (the prompt says not to). Legacy JavaScript (about 14 KiB), render-blocking CSS, `forced-reflow` and the back/forward cache are unchanged.
