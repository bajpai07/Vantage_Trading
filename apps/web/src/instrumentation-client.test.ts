import { afterEach, describe, expect, it, vi } from 'vitest';

// The browser setting that keeps zod from probing `new Function()` (the CSP has no 'unsafe-eval') is made without importing zod,
// so the first-load script of a page that needs no schema does not contain the library. It relies on zod reading
// `globalThis.__zod_globalConfig` (zod is pinned to an exact version); this test fails if an upgrade changes that.
describe('instrumentation-client', () => {
  afterEach(() => {
    delete (globalThis as { __zod_globalConfig?: unknown }).__zod_globalConfig;
    vi.resetModules();
  });

  it('sets jitless before zod exists, and zod picks it up', async () => {
    vi.resetModules();
    delete (globalThis as { __zod_globalConfig?: unknown }).__zod_globalConfig;
    await import('./instrumentation-client');
    expect(
      (globalThis as { __zod_globalConfig?: { jitless?: boolean } }).__zod_globalConfig?.jitless,
    ).toBe(true);
    const { z } = await import('zod');
    expect(z.config().jitless).toBe(true);
    // a schema made now never asks for code generation
    expect(z.object({ a: z.string() }).safeParse({ a: 'x' }).success).toBe(true);
  });

  it('does not import zod itself', async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL('./instrumentation-client.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from\s+['"]zod/);
  });
});
