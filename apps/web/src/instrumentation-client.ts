// Runs in the browser before the app's own code (Next.js client instrumentation). Zod 4 otherwise probes `new Function()`
// when a schema is created, to compile faster parsers; our CSP has no 'unsafe-eval', so the browser would report that
// probe as a violation. It must be set before the contract schemas are created, so it cannot live next to the first use.
//
// This file does NOT import zod (M13 close-out): importing it here put the whole library into the first-load script of every
// page, the home page included. Zod keeps its settings in `globalThis.__zod_globalConfig` and creates that object only when
// it is missing, so the flag is set there directly; `instrumentation-client.test.ts` checks that this version of zod reads it.
(globalThis as { __zod_globalConfig?: Record<string, unknown> }).__zod_globalConfig = {
  ...(globalThis as { __zod_globalConfig?: Record<string, unknown> }).__zod_globalConfig,
  jitless: true,
};

export {}; // makes this a module (it has no import now), so the test can import it
