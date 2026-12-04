'use client';

// The density choice, shared by the top-bar switch and the settings dialog.
import { useEffect, useState } from 'react';
import {
  AUTO_COMPACT_QUERY,
  densityCookie,
  densityFromCookies,
  loadLegacyDensity,
} from './density';
import type { Density } from './density';
import { browserStorageOrNull } from './shortcuts';

const CHANGED = 'vantage:density';

function save(choice: Density | null): void {
  document.cookie = densityCookie(choice, window.location.protocol === 'https:');
  if (choice === null) delete document.documentElement.dataset.density;
  else document.documentElement.dataset.density = choice;
  window.dispatchEvent(new CustomEvent<Density | null>(CHANGED, { detail: choice }));
}

export function useDensity(): {
  /** What is on screen now. */
  density: Density;
  /** What the user chose; null means automatic. */
  choice: Density | null;
  choose: (d: Density | null) => void;
} {
  const [choice, setChoice] = useState<Density | null>(null);
  const [short, setShort] = useState(false);
  useEffect(() => {
    const heard = (e: Event): void => setChoice((e as CustomEvent<Density | null>).detail);
    window.addEventListener(CHANGED, heard);
    const query = window.matchMedia(AUTO_COMPACT_QUERY);
    const sized = (): void => setShort(query.matches);
    sized();
    query.addEventListener('change', sized);
    let saved = densityFromCookies(document.cookie);
    if (saved === null) {
      saved = loadLegacyDensity(browserStorageOrNull());
      if (saved !== null) save(saved);
    }
    setChoice(saved);
    return () => {
      window.removeEventListener(CHANGED, heard);
      query.removeEventListener('change', sized);
    };
  }, []);
  return { density: choice ?? (short ? 'compact' : 'comfortable'), choice, choose: save };
}
