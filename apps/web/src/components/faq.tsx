'use client';

import { useId, useState } from 'react';

export interface Question {
  readonly q: string;
  readonly a: string;
}

/** An accordion with real buttons (aria-expanded, aria-controls). The first question starts open. */
export function Faq({ items }: { items: readonly Question[] }) {
  const uid = useId();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div>
      {items.map((item, i) => {
        const on = open === i;
        return (
          <div key={item.q} className="border-b border-line-soft last:border-0">
            <h3>
              <button
                type="button"
                id={`${uid}-q${String(i)}`}
                aria-expanded={on}
                aria-controls={`${uid}-a${String(i)}`}
                onClick={() => setOpen(on ? null : i)}
                className="flex min-h-8 w-full items-center justify-between gap-4 px-3 py-1 text-left text-[13px] font-semibold text-text-0"
              >
                {item.q}
                <span
                  aria-hidden="true"
                  className={`text-[16px] font-normal ${on ? 'text-accent-hi' : 'text-text-2'}`}
                >
                  {on ? '−' : '+'}
                </span>
              </button>
            </h3>
            <div
              id={`${uid}-a${String(i)}`}
              role="region"
              aria-labelledby={`${uid}-q${String(i)}`}
              hidden={!on}
              className="px-3 pb-2 text-[13px] leading-5 text-text-2"
            >
              {item.a}
            </div>
          </div>
        );
      })}
    </div>
  );
}
