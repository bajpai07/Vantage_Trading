// Encodes the hero statue of the landing page (M15, D-143) from docs/design/m15/nandi-statue.png into
// apps/web/public/nandi-statue.webp (1280 px wide, transparent background; the 764 KB original PNG is not shipped).
//
// Photo credit: "Black and White Nandi Statue in Chhatikara" by Neel Kamal Tiwari, Pexels (Pexels licence, free for commercial
// use), background removed. See docs/CREDITS.md.
//
// The encoder is the `sharp` that Next installs as an optional dependency: used here, on a developer machine, only; the app
// never loads or ships it (D-116).
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = createRequire(join(root, 'apps/web/package.json'));
const sharp = createRequire(web.resolve('next/package.json'))('sharp');
const file = join(root, 'apps/web/public/nandi-statue.webp');

await sharp(join(root, 'docs/design/m15/nandi-statue.png'))
  .resize({ width: 1280 })
  .webp({ quality: 80, effort: 6, alphaQuality: 90 })
  .toFile(file);
console.log(`${file}  ${String(Math.round(statSync(file).size / 1024))} KB`);
