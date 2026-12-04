'use client';

// F9: the settings this browser keeps. A native modal <dialog>: focus stays inside, Escape closes, focus returns.
import { useEffect, useRef } from 'react';
import { useDensity } from '../lib/use-density';
import { secondaryButtonClass } from './ui';

export function SettingsDialog(props: {
  open: boolean;
  onClose: () => void;
  shortcutsOn: boolean;
  onShortcutsChange: (on: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const { choice, choose } = useDensity();
  useEffect(() => {
    const d = ref.current;
    if (d === null) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);
  return (
    <dialog
      ref={ref}
      data-testid="settings-dialog"
      aria-labelledby="settings-title"
      onClose={props.onClose}
      className="toast-in m-auto w-[min(92vw,24rem)] border border-line-strong bg-bg-1 p-5 text-text-1 shadow-[var(--shadow-overlay)] backdrop:bg-scrim"
    >
      <h2 id="settings-title" className="mb-3 text-[16px] font-semibold text-text-0">
        Settings
      </h2>
      <fieldset className="mb-3">
        <legend className="mb-1 text-[12px] text-text-2">Text and row size</legend>
        {(
          [
            [null, 'Automatic: compact when the window is under 800 px high'],
            ['comfortable', 'Comfortable'],
            ['compact', 'Compact'],
          ] as const
        ).map(([value, label]) => (
          <label key={label} className="flex min-h-6 items-center gap-2 text-[13px] text-text-0">
            <input
              type="radio"
              name="density"
              data-testid={`settings-density-${value ?? 'auto'}`}
              checked={choice === value}
              onChange={() => choose(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label className="mb-3 flex min-h-6 items-center gap-2 text-[13px] text-text-0">
        <input
          type="checkbox"
          data-testid="settings-shortcuts"
          checked={props.shortcutsOn}
          onChange={(e) => props.onShortcutsChange(e.target.checked)}
        />
        Keyboard shortcuts are on
      </label>
      <p className="mb-3 text-[12px] text-text-2">These choices are kept in this browser only.</p>
      <button
        type="button"
        onClick={props.onClose}
        className={secondaryButtonClass}
        data-testid="settings-close"
      >
        Close
      </button>
    </dialog>
  );
}
