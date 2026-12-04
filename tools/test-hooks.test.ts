// The test-only snapshot route must not be reachable, shipped or switched on outside the end-to-end tests.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { snapshotHookEnabled } from '../apps/api/src/testing/snapshot-hook.js';

const root = join(import.meta.dirname, '..');
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const sources = (dir: string): string[] =>
  readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
    .map((f) => `${dir}/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));

describe('the test-only snapshot hook', () => {
  it('is off by default, and off in production even when asked for', () => {
    expect(snapshotHookEnabled({})).toBe(false);
    expect(snapshotHookEnabled({ E2E_SNAPSHOT_HOOK: 'true' })).toBe(false);
    expect(snapshotHookEnabled({ E2E_SNAPSHOT_HOOK: 'on', NODE_ENV: 'production' })).toBe(false);
    expect(snapshotHookEnabled({ E2E_SNAPSHOT_HOOK: 'on' })).toBe(true);
    expect(read('apps/api/src/testing/e2e-server.ts')).toContain(
      "req.url === '/snapshots' && snapshotHookEnabled(process.env)",
    );
  });

  it('is left out of the compiled build, and no shipped source imports the test folder', () => {
    expect(read('apps/api/tsconfig.build.json')).toContain('"src/testing/**"');
    const shipped = sources('apps/api/src').filter((f) => !f.startsWith('apps/api/src/testing/'));
    expect(shipped.length).toBeGreaterThan(20);
    expect(shipped.filter((f) => /from '[./]+\/testing\//.test(read(f)))).toEqual([]);
    expect(shipped.filter((f) => read(f).includes("'/snapshots'"))).toEqual([]);
  });

  it('is removed from the API image, whose build fails otherwise; no deployment switches it on', () => {
    const docker = read('Dockerfile');
    expect(docker).toContain('rm -rf /out/api/src');
    expect(docker).toContain('test code is still in the api image');
    expect(docker).toContain('CMD ["node", "dist/main.js"]');
    for (const f of ['Dockerfile', 'docker-compose.yml', 'docker-compose.smoke.yml'])
      expect(read(f)).not.toContain('E2E_');
  });
});
