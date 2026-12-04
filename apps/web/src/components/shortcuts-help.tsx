'use client';

import { useEffect, useRef, useState } from 'react';
import { focusPanel, listPanels } from '../lib/panels';
import { SHORTCUT_HELP } from '../lib/shortcuts';
import { secondaryButtonClass } from './ui';

/**
 * The `?` help dialog (D-106): a native modal <dialog> (focus trap, Escape closes, focus returns to the opener) listing every
 * shortcut, with the switch that turns them off. Shortcuts never place orders and are ignored while you type.
 */
export function ShortcutsHelp({
  open,
  onClose,
  enabled,
  onEnabledChange,
}: {
  open: boolean;
  onClose: () => void;
  enabled: boolean;
  onEnabledChange: (on: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const [panels, setPanels] = useState<{ n: string; title: string }[]>([]);
  const goTo = useRef<number | null>(null);
  useEffect(() => {
    if (open) setPanels(listPanels());
    const d = ref.current;
    if (d === null) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      data-testid="shortcuts-dialog"
      aria-labelledby="shortcuts-title"
      onClose={() => {
        onClose();
        // after the dialog has given focus back, move on to the panel that was asked for
        const n = goTo.current;
        goTo.current = null;
        if (n !== null) setTimeout(() => focusPanel(n), 0);
      }}
      className="toast-in m-auto max-h-[92dvh] w-[min(92vw,26rem)] overflow-auto rounded-xl border border-line-strong bg-bg-1 p-5 text-text-1 shadow-[var(--shadow-overlay)] backdrop:bg-scrim"
    >
      <h2 id="shortcuts-title" className="mb-3 text-[16px] font-semibold text-text-0">
        Keyboard shortcuts
      </h2>
      <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
        {SHORTCUT_HELP.map((s) => (
          <div key={s.keys} className="contents">
            <dt>
              <kbd className="num rounded-sm border border-line-strong bg-bg-3 px-1.5 py-0.5 text-text-0">
                {s.keys}
              </kbd>
            </dt>
            <dd>{s.what}</dd>
          </div>
        ))}
      </dl>
      {panels.length === 0 ? null : (
        <div className="mb-3" role="group" aria-label="Go to a panel">
          <p className="mb-1 text-[12px] text-text-2">Go to a panel</p>
          <div className="flex flex-wrap gap-1">
            {panels.map((p) => (
              <button
                key={p.n}
                type="button"
                data-testid={`go-panel-${p.n}`}
                className={secondaryButtonClass}
                onClick={() => {
                  goTo.current = '123456789'.indexOf(p.n) + 1;
                  ref.current?.close();
                }}
              >
                {p.n} {p.title}
              </button>
            ))}
          </div>
        </div>
      )}
      <p className="mb-3 text-[12px] text-text-2">
        Shortcuts only change what you see. They never place, confirm or cancel an order, and they
        are off while you type in a field.
      </p>
      <label className="mb-4 flex items-center gap-2 text-[13px] text-text-0">
        <input
          type="checkbox"
          data-testid="shortcuts-toggle"
          checked={enabled}
          onChange={(e) => onEnabledChange(e.target.checked)}
        />
        Keyboard shortcuts are on
      </label>
      <button
        type="button"
        onClick={onClose}
        className={secondaryButtonClass}
        data-testid="shortcuts-close"
      >
        Close
      </button>
    </dialog>
  );
}
