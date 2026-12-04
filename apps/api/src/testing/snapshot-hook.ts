// The switch for the test server's /snapshots route, which writes made-up equity rows. OFF unless the end-to-end setup
// turns it on, and never on in a production process. Nothing outside src/testing may import this folder.
export const snapshotHookEnabled = (env: Readonly<Record<string, string | undefined>>): boolean =>
  env.E2E_SNAPSHOT_HOOK === 'on' && env.NODE_ENV !== 'production';
