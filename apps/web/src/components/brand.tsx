/** The mark (a white V on an ultramarine tile) and the wordmark. */
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="brand-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="[stop-color:var(--mark-hi)]" />
          <stop offset="1" className="[stop-color:var(--mark-lo)]" />
        </linearGradient>
      </defs>
      <rect width="30" height="30" rx="9" fill="url(#brand-mark)" />
      <path
        d="M8 10l7 11 7-11"
        fill="none"
        className="stroke-white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Brand({
  className = '',
  size = 30,
  wordClass = '',
}: {
  className?: string;
  size?: number;
  /** Extra classes for the wordmark (the phone header hides it to make room). */
  wordClass?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark size={size} />
      <span
        className={`text-[15px] font-bold uppercase tracking-[0.14em] text-text-0 ${wordClass}`}
      >
        Vantage
      </span>
    </span>
  );
}
