// Encodes the hero photograph of the landing page (M15, D-143) from docs/design/m15/hero-bull.jpg into
// apps/web/public/hero-bull.webp (the JPEG itself is not shipped). Source and licence: see docs/CREDITS.md.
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
const file = join(root, 'apps/web/public/hero-bull.webp');

await sharp(join(root, 'docs/design/m15/hero-bull.jpg'))
  .webp({ quality: 82, effort: 6 })
  .toFile(file);
console.log(`${file}  ${String(Math.round(statSync(file).size / 1024))} KB`);
