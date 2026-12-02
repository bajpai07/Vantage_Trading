/** The mark (an amber triangle) and the wordmark in condensed capitals (M13 mocks). */
export function BrandMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <path d="M0 0h14L7 14z" className="fill-accent" />
    </svg>
  );
}

export function Brand({
  className = '',
  size = 14,
  wordClass = '',
}: {
  className?: string;
  size?: number;
  /** Extra classes for the wordmark (the phone header hides it to make room). */
  wordClass?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <BrandMark size={size} />
      <span
        className={`font-[family-name:var(--font-cond)] text-[15px] font-semibold uppercase tracking-[0.22em] text-accent ${wordClass}`}
      >
        Vantage
      </span>
    </span>
  );
}
