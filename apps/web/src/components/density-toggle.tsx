'use client';
// The density switch of the top bar. The attribute on <html> picks the sizes in globals.css.
import { useEffect, useState } from 'react';
import { loadDensity, saveDensity } from '../lib/density';
import type { Density } from '../lib/density';
import { browserStorageOrNull } from '../lib/shortcuts';

export function DensityToggle() {
  // null until the saved choice has been read, so that the default never overwrites it
  const [density, setDensity] = useState<Density | null>(null);
  useEffect(() => setDensity(loadDensity(browserStorageOrNull())), []);
  useEffect(() => {
    if (density !== null) document.documentElement.dataset.density = density;
  }, [density]);
  const shown = density ?? 'comfortable';
  return (
    <button
      type="button"
      data-testid="density-toggle"
      aria-pressed={shown === 'compact'}
      title={shown === 'compact' ? 'Switch to comfortable sizes' : 'Switch to compact sizes'}
      onClick={() => {
        const next: Density = shown === 'compact' ? 'comfortable' : 'compact';
        saveDensity(browserStorageOrNull(), next);
        setDensity(next);
      }}
      className="min-h-6 whitespace-nowrap border border-line-strong px-1.5 text-[length:var(--fs-label)] uppercase tracking-[0.06em] text-text-1 hover:bg-bg-3 max-md:hidden aria-pressed:border-accent aria-pressed:text-accent"
    >
      Compact
    </button>
  );
}
