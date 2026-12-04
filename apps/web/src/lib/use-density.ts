'use client';

// The density choice, shared by the top-bar switch and the settings dialog.
import { useEffect, useState } from 'react';
import { loadDensity, saveDensity } from './density';
import type { Density } from './density';
import { browserStorageOrNull } from './shortcuts';

const CHANGED = 'vantage:density';

export function useDensity(): { density: Density; choose: (d: Density) => void } {
  // null until the saved choice has been read, so that the default never overwrites it
  const [density, setDensity] = useState<Density | null>(null);
  useEffect(() => {
    setDensity(loadDensity(browserStorageOrNull()));
    const heard = (e: Event): void => setDensity((e as CustomEvent<Density>).detail);
    window.addEventListener(CHANGED, heard);
    return () => window.removeEventListener(CHANGED, heard);
  }, []);
  useEffect(() => {
    if (density !== null) document.documentElement.dataset.density = density;
  }, [density]);
  return {
    density: density ?? 'comfortable',
    choose: (d) => {
      saveDensity(browserStorageOrNull(), d);
      window.dispatchEvent(new CustomEvent<Density>(CHANGED, { detail: d }));
    },
  };
}
