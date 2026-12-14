'use client';

// Bid, ask and the day's high and low of the instrument header. At 768 px and above they are always in the row; on a phone they
// sit behind one small button (closed by default) so the chart gets the room.
import { useState } from 'react';
import type { ReactNode } from 'react';

export function StatsRow({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-testid="stats-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1 text-[length:var(--fs-label)] text-text-2 md:hidden"
      >
        Bid · Ask · High · Low <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      <span className="term-stats-row" data-open={open} tabIndex={open ? 0 : undefined}>
        {children}
      </span>
    </>
  );
}
