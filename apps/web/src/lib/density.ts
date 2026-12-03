// Display density (M13 review): "comfortable" is the default, "compact" keeps the mock's sizes. The choice is kept in
// localStorage when there is one; without it (blocked storage) it lasts as long as the page.
export type Density = 'comfortable' | 'compact';
export const DENSITY_KEY = 'vantage.density.v1';

export function loadDensity(storage: { getItem(k: string): string | null } | null): Density {
  try {
    return storage?.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

export function saveDensity(
  storage: { setItem(k: string, v: string): void } | null,
  density: Density,
): void {
  try {
    storage?.setItem(DENSITY_KEY, density);
  } catch {
    // storage is blocked: the choice still holds on this page
  }
}
