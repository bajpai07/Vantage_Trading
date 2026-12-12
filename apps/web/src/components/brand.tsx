/** The mark (a bull's head with horns) and the wordmark (NANDI, white with a gold end). */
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
      <path d="M9 11C5 11 3 8 3 4M19 11C23 11 25 8 25 4" />
      <path d="M9 11L11 8H17L19 11L18 17C18 20 16 23 14 24C12 23 10 20 10 17Z" />
      <path d="M12 19H12.01M16 19H16.01" />
    </svg>
  );
}

/** NANDI in capitals: white with the last two letters in the accent. The size comes from the caller's classes. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-bold uppercase tracking-[0.06em] text-text-0 ${className}`}>
      Nan<span className="text-accent">di</span>
    </span>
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
      <Wordmark className={`text-[20px] ${wordClass}`} />
    </span>
  );
}
