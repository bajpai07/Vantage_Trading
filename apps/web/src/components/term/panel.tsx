// One terminal panel (M13, D-125): a numbered amber tag, an uppercase title, a meta text on the right and a body that
// scrolls inside itself. `pane` is its name in the one-panel-at-a-time tab strip used at 1100 px and below.
import type { ReactNode } from 'react';

export type Pane =
  'chart' | 'watch' | 'account' | 'ticket' | 'depth' | 'positions' | 'orders' | 'fills' | 'ticks';

export function Panel(props: {
  n: number;
  title: ReactNode;
  meta?: ReactNode;
  pane: Pane;
  active: Pane;
  className?: string;
  testId?: string;
  children: ReactNode;
}) {
  const id = `panel-${props.pane}-title`;
  return (
    <section
      className={`pn ${props.className ?? ''}`}
      data-pane={props.pane}
      data-active={props.active === props.pane}
      data-testid={props.testId}
      aria-labelledby={id}
      tabIndex={-1}
    >
      <div className="ph">
        <span className="ph-n" aria-hidden="true">
          {props.n}
        </span>
        <h2 id={id}>{props.title}</h2>
        {props.meta === undefined ? null : <span className="ph-meta">{props.meta}</span>}
      </div>
      {props.children}
    </section>
  );
}
