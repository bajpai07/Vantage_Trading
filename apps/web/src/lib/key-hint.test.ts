import { beforeEach, describe, expect, it } from 'vitest';
import { claimKeyHint, resetKeyHint } from './key-hint';

const store = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('claimKeyHint', () => {
  beforeEach(resetKeyHint);

  it('is given once, whatever the key, and remembered for the next visit', () => {
    const s = store();
    expect(claimKeyHint('F5', s)).toBe('F5 opens Portfolio. Use Ctrl+R to reload.');
    expect(claimKeyHint('F3', s)).toBeNull();
    resetKeyHint(); // a new page load
    expect(claimKeyHint('F5', s)).toBeNull();
  });

  it('with blocked storage it still shows once per page load and does not throw', () => {
    const blocked = {
      getItem(): string {
        throw new Error('SecurityError');
      },
      setItem(): void {
        throw new Error('SecurityError');
      },
    };
    expect(claimKeyHint('Ctrl+K', blocked)).toContain('command line');
    expect(claimKeyHint('Ctrl+K', blocked)).toBeNull();
    resetKeyHint();
    expect(claimKeyHint('F5', null)).toContain('Ctrl+R');
  });
});
