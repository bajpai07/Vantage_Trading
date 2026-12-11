// Encodes the hero statue of the landing page (M15, D-143) from docs/design/m15/nandi-statue.png into AVIF and WebP in three
// widths, in apps/web/src/assets/nandi/.
//
// TODO (licence): that photo is a PLACEHOLDER from a retail product listing. Replace it with an image we own or are licensed to
// use before the site is shared widely (docs/STATUE_LICENCE_TODO.md), then run this again: node tools/build-statue.mjs
//
// The encoder is the `sharp` that Next installs as an optional dependency: used here, on a developer machine, only; the app
// never loads or ships it (D-116).
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = createRequire(join(root, 'apps/web/package.json'));
const sharp = createRequire(web.resolve('next/package.json'))('sharp');
const source = join(root, 'docs/design/m15/nandi-statue.png');
const out = join(root, 'apps/web/src/assets/nandi');

mkdirSync(out, { recursive: true });
for (const width of [480, 700, 900]) {
  for (const [type, options] of [
    ['avif', { quality: 55, effort: 6 }],
    ['webp', { quality: 80, effort: 6, alphaQuality: 90 }],
  ]) {
    const file = join(out, `statue-${String(width)}.${type}`);
    await sharp(source).resize({ width })[type](options).toFile(file);
    console.log(`${file}  ${String(Math.round(statSync(file).size / 1024))} KB`);
  }
}
