// Regenerates the terminal picture of the home, sign-in and register pages (D-139): a screenshot of the BUILT app, taken from a
// fresh temporary demo account after "Load sample activity". Every price and figure in it is simulated.
//
// usage: start the app with demo accounts on (docker compose ... up), then
//   node tools/build-hero-shot.mjs [base URL, default http://localhost:3000]
//
// It writes AVIF and WebP files in three widths to apps/web/src/assets/hero/. The encoder is the `sharp` that Next installs as
// an optional dependency: it is used here, on a developer machine, only; the app itself never loads or ships it (D-116).
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = createRequire(join(root, 'apps/web/package.json'));
const sharp = createRequire(web.resolve('next/package.json'))('sharp');
const { chromium } = web('@playwright/test');

const base = process.argv[2] ?? 'http://localhost:3000';
const out = join(root, 'apps/web/src/assets/hero');
const VIEW = { width: 1440, height: 900 };
const WIDTHS = [720, 1080, 1440];

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: VIEW, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}/login`);
  await page.getByTestId('demo-button').click();
  await page.waitForURL('**/portfolio');
  await page.getByTestId('sample-activity-button').click();
  await page.getByTestId('sample-message').waitFor();
  await page.goto(`${base}/instruments/BTC-USD`);
  await page.getByTestId('chart-ready').waitFor({ timeout: 30_000 });
  await page.getByTestId('depth-ready').waitFor({ timeout: 30_000 });
  await page.getByTestId('position-strip').waitFor({ timeout: 30_000 });
  await page.waitForTimeout(3000); // trade markers and the first quote updates
  await page.mouse.move(0, 0);
  const png = await page.screenshot();

  mkdirSync(out, { recursive: true });
  for (const width of WIDTHS) {
    const resized = sharp(png).resize({ width });
    for (const [type, image] of [
      ['avif', resized.clone().avif({ quality: 55, effort: 6 })],
      ['webp', resized.clone().webp({ quality: 78, effort: 6 })],
    ]) {
      const file = join(out, `terminal-${String(width)}.${type}`);
      await image.toFile(file);
      console.log(`${file}  ${String(Math.round(statSync(file).size / 1024))} KB`);
    }
  }
} finally {
  await browser.close();
}
