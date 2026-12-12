import type { HTMLAttributes, ReactNode } from 'react';

/** Shared form and feedback primitives. Colours come only from the design tokens (Tailwind theme). */

export const inputClass = 'input';

export const primaryButtonClass = 'btn btn-primary';

export const secondaryButtonClass = 'btn btn-ghost btn-sm';

/** A surface: radius 16, hairline border, a faint highlight on top. */
export function Card({
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={`card ${className}`} {...rest}>
      {children}
    </div>
  );
}

export type PillTone = 'gain' | 'loss' | 'neutral' | 'plain';

/** A rounded status or change pill. The text inside always says the thing; the colour only repeats it. */
export function Pill({
  tone = 'plain',
  children,
  className = '',
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: PillTone; children: ReactNode }) {
  const t = tone === 'plain' ? '' : `pill-${tone}`;
  return (
    <span className={`pill ${t} ${className}`} {...rest}>
      {children}
    </span>
  );
}

/** A label above a figure, with an optional line under it. */
export function Stat({
  label,
  children,
  note,
  size = 'md',
  testId,
}: {
  label: string;
  children: ReactNode;
  note?: ReactNode;
  size?: 'md' | 'lg' | 'hero';
  testId?: string;
}) {
  const figure =
    size === 'hero'
      ? 'text-[36px] leading-[44px] tracking-[-0.03em] md:text-[44px] md:leading-[52px]'
      : size === 'lg'
        ? 'text-[26px] leading-8 tracking-[-0.02em]'
        : 'text-[17px] leading-6 tracking-[-0.01em]';
  return (
    <div data-testid={testId} className="min-w-0">
      <div className="lbl">{label}</div>
      <div className={`num mt-0.5 font-semibold text-text-0 ${figure}`}>{children}</div>
      {note === undefined ? null : (
        <div className="mt-0.5 text-[12px] leading-4 text-text-3">{note}</div>
      )}
    </div>
  );
}

export function Field(props: {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: ReactNode;
}) {
  const { id, label, error, hint, children } = props;
  return (
    <div className="mb-4">
      <label htmlFor={id} className="lbl mb-1.5 block">
        {label}
      </label>
      {children}
      {hint === undefined ? null : (
        <p id={`${id}-hint`} className="mt-1 text-[12px] text-text-2">
          {hint}
        </p>
      )}
      {error === undefined ? null : (
        <p id={`${id}-error`} className="mt-1 text-[12px] font-medium text-down">
          <span aria-hidden="true">✕ </span>
          {error}
        </p>
      )}
    </div>
  );
}

/** Error or notice with a text prefix (never colour alone). `support` is the request id as a "support code" line. */
export function Alert(props: {
  kind: 'error' | 'info';
  children: ReactNode;
  support?: string | null | undefined;
  id?: string;
  testId?: string;
}) {
  const { kind, children, support, id, testId } = props;
  const isError = kind === 'error';
  return (
    <div
      id={id}
      role={isError ? 'alert' : 'status'}
      tabIndex={-1}
      data-testid={testId ?? (isError ? 'error-message' : 'notice')}
      className={`toast-in rounded-lg border px-3 py-2 text-[13px] ${
        isError
          ? 'border-down-line bg-down-bg text-text-0'
          : 'border-accent-line bg-accent-bg text-text-0'
      }`}
    >
      <p>
        <strong className={isError ? 'text-down' : 'text-accent-text'}>
          {isError ? 'Error: ' : 'Note: '}
        </strong>
        {children}
      </p>
      {support === null || support === undefined ? null : (
        <p className="num mt-1 text-[12px] text-text-2">{support}</p>
      )}
    </div>
  );
}

/** A fixed-size placeholder row: loading states never shift the layout (DESIGN_SYSTEM section 8). */
export function SkeletonRows({ rows = 5, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" data-testid="loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton mb-1 h-7" />
      ))}
      <span className="sr-only">{label}…</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div data-testid="empty-state" className="empty">
      <svg
        width="72"
        height="72"
        viewBox="0 0 72 72"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mx-auto mb-3 stroke-accent opacity-70"
      >
        <rect x="14" y="18" width="36" height="36" rx="6" />
        <path d="M50 30h8M50 42h8M58 14v40" />
        <circle cx="58" cy="12" r="3" />
      </svg>
      <p className="text-[15px] font-semibold text-text-0">{title}</p>
      {children === undefined ? null : <p className="mt-1 text-[13px] text-text-2">{children}</p>}
    </div>
  );
}
