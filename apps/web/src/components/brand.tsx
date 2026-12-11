/** The mark (a bull's horns over a down stroke, M15 mocks) and the wordmark. */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="stroke-accent"
    >
      <path d="M3 5C4 12 9 14 14 14C19 14 24 12 25 5" />
      <path d="M14 14V24M10 20L14 24L18 20" />
    </svg>
  );
}

export function Brand({
  className = '',
  size = 20,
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
      <span className={`text-[16px] font-semibold tracking-[-0.02em] text-text-0 ${wordClass}`}>
        Nan<span className="text-accent">di</span>
      </span>
    </span>
  );
}
