'use client';
// The density switch of the top bar. The attribute on <html> picks the sizes in globals.css.
import { useDensity } from '../lib/use-density';

export function DensityToggle() {
  const { density: shown, choose } = useDensity();
  return (
    <button
      type="button"
      data-testid="density-toggle"
      aria-pressed={shown === 'compact'}
      title={shown === 'compact' ? 'Switch to comfortable sizes' : 'Switch to compact sizes'}
      onClick={() => choose(shown === 'compact' ? 'comfortable' : 'compact')}
      className="min-h-6 whitespace-nowrap border border-line-strong px-1.5 text-[length:var(--fs-label)] uppercase tracking-[0.06em] text-text-1 hover:bg-bg-3 max-md:hidden aria-pressed:border-accent aria-pressed:text-accent"
    >
      Compact
    </button>
  );
}
