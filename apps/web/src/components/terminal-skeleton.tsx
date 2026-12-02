/**
 * The terminal while the server renders it (D-105): every region has its final dimensions, so nothing moves when data arrives.
 * Decoration for sighted users; the live region tells assistive technology that the page is loading.
 */
export function TerminalSkeleton() {
  const block = 'skeleton';
  return (
    <div data-testid="terminal-skeleton" className="term">
      <p role="status" className="sr-only">
        Loading the trading terminal
      </p>
      <div aria-hidden="true" className="h-[22px] border-b border-line" />
      <div aria-hidden="true" className="term-grid">
        <div className="term-col max-[1100px]:hidden">
          <div className={`${block} flex-1`} />
          <div className={`${block} h-[260px]`} />
        </div>
        <div className="term-col">
          <div className={`${block} min-h-[460px] flex-1`} />
        </div>
        <div className="term-col max-[1100px]:hidden">
          <div className={`${block} h-[360px]`} />
          <div className={`${block} flex-1`} />
        </div>
        <div className="term-blot max-[1100px]:hidden">
          <div className={block} />
          <div className={block} />
          <div className={block} />
        </div>
      </div>
    </div>
  );
}
