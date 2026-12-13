// The tab strip of the narrow terminal (1100 px and below): one panel at a time.
import type { Pane } from './panel';

const TABS: ReadonlyArray<readonly [Pane, string]> = [
  ['chart', 'Chart'],
  ['watch', 'Watch'],
  ['account', 'Account'],
  ['ticket', 'Ticket'],
  ['depth', 'Depth'],
  ['positions', 'Positions'],
  ['orders', 'Orders'],
  ['fills', 'Fills'],
  ['ticks', 'Ticks'],
];

export function PaneTabs({ active, onPick }: { active: Pane; onPick: (p: Pane) => void }) {
  return (
    <div className="term-tabs" role="group" aria-label="Terminal panels" data-testid="pane-tabs">
      {TABS.map(([pane, label]) => (
        <button
          key={pane}
          type="button"
          data-testid={`pane-tab-${pane}`}
          aria-pressed={active === pane}
          onClick={() => onPick(pane)}
          // a phone has the ticket sheet and the watchlist drawer instead of Ticket and Watch, and no Fills or Ticks tab
          className={
            pane === 'ticket' || pane === 'watch' || pane === 'fills' || pane === 'ticks'
              ? 'max-md:!hidden'
              : ''
          }
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The bottom blotter on a window shorter than 900 px (M13 S7, D-137): one of the four panels at a time, so that the ticket and the
 *  book keep their room and all four stay one click away on the first screen. Hidden by CSS everywhere else. */
export type BlotterPane = 'positions' | 'orders' | 'fills' | 'ticks';

export function BlotterTabs({
  active,
  onPick,
  openCount,
}: {
  active: BlotterPane;
  onPick: (p: BlotterPane) => void;
  openCount: number | null;
}) {
  const tabs: ReadonlyArray<readonly [BlotterPane, string]> = [
    ['positions', 'Positions'],
    ['orders', openCount === null ? 'Open orders' : `Open orders (${String(openCount)})`],
    ['fills', 'Fills'],
    ['ticks', 'Ticks'],
  ];
  return (
    <div className="blot-tabs" role="group" aria-label="Blotter panels" data-testid="blotter-tabs">
      {tabs.map(([pane, label]) => (
        <button
          key={pane}
          type="button"
          data-testid={`blotter-tab-${pane}`}
          aria-pressed={active === pane}
          onClick={() => onPick(pane)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
