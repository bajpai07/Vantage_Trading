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
          // a phone has the ticket sheet and the watchlist drawer instead of these two
          className={pane === 'ticket' || pane === 'watch' ? 'max-md:!hidden' : ''}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
