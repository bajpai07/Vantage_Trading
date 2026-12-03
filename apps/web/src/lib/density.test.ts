import { describe, expect, it } from 'vitest';
import { DENSITY_KEY, loadDensity, saveDensity } from './density';

const store = (value: string | null) => {
  const saved = new Map<string, string>(value === null ? [] : [[DENSITY_KEY, value]]);
  return {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
  };
};
const blocked = {
  getItem(): string {
    throw new Error('SecurityError');
  },
  setItem(): void {
    throw new Error('SecurityError');
  },
};

describe('density', () => {
  it('is comfortable by default, for an unknown value and without storage', () => {
    expect(loadDensity(store(null))).toBe('comfortable');
    expect(loadDensity(store('huge'))).toBe('comfortable');
    expect(loadDensity(null)).toBe('comfortable');
    expect(loadDensity(blocked)).toBe('comfortable');
  });
  it('remembers compact, and saving into blocked storage does not throw', () => {
    const s = store(null);
    saveDensity(s, 'compact');
    expect(loadDensity(s)).toBe('compact');
    expect(() => saveDensity(blocked, 'compact')).not.toThrow();
  });
});
