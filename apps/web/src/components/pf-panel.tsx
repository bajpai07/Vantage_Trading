// A numbered panel of the portfolio screen (M13 S3): the terminal's panel look without its pane switching.
import type { ReactNode } from 'react';

export function PfPanel(props: {
  n: number;
  id: string;
  title: string;
  meta?: ReactNode;
  testId?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={props.id}
      tabIndex={-1}
      className={`pn ${props.className ?? ''}`}
      data-testid={props.testId}
      aria-labelledby={`pf-${props.id}-title`}
    >
      <div className="ph">
        <span className="ph-n" aria-hidden="true">
          {props.n}
        </span>
        <h2 id={`pf-${props.id}-title`}>{props.title}</h2>
        {props.meta === undefined ? null : <span className="ph-meta">{props.meta}</span>}
      </div>
      {props.children}
    </section>
  );
}
