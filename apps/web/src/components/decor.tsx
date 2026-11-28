// Decorative artwork of the sign-in and landing pages (M12). Everything here is aria-hidden, contains no price and no
// live data, and is drawn with SVG attributes and classes only (the CSP allows no style attribute).

/** A rising run of candlesticks, a drawing, not a chart of anything. */
export function CandleBackdrop({ className = '' }: { className?: string }) {
  const up = [
    [40, 260, 340, 280, 40],
    [100, 240, 320, 258, 44],
    [220, 210, 300, 224, 52],
    [340, 160, 260, 180, 56],
    [460, 120, 210, 136, 52],
    [580, 80, 180, 100, 58],
    [700, 48, 140, 66, 52],
  ] as const;
  const down = [
    [160, 220, 310, 236, 48],
    [280, 200, 280, 214, 40],
    [400, 150, 240, 166, 46],
    [520, 110, 190, 126, 40],
    [640, 100, 170, 114, 36],
  ] as const;
  const candle = (c: readonly [number, number, number, number, number]) => (
    <g key={c[0]}>
      <line x1={c[0]} y1={c[1]} x2={c[0]} y2={c[2]} />
      <rect x={c[0] - 6} y={c[3]} width="12" height={c[4]} rx="2" />
    </g>
  );
  return (
    <svg aria-hidden="true" viewBox="0 0 760 420" className={className}>
      <defs>
        <linearGradient id="candle-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="[stop-color:var(--white)]" stopOpacity="0.85" />
          <stop offset="1" className="[stop-color:var(--white)]" stopOpacity="0" />
        </linearGradient>
        <mask id="candle-mask">
          <rect width="760" height="420" fill="url(#candle-fade)" />
        </mask>
      </defs>
      <g mask="url(#candle-mask)">
        <g className="candle-rise fill-gain stroke-gain opacity-50">{up.map(candle)}</g>
        <g className="candle-rise delay-2 fill-loss stroke-loss opacity-45">{down.map(candle)}</g>
      </g>
    </svg>
  );
}

/** The ledger entry of ONE example trade, with a visible "Example" mark: an illustration, not the visitor's data. */
export function ExampleLedger({ large = false }: { large?: boolean }) {
  const rows = [
    ['CASH', '−90.14506501', 'text-down'],
    ['POSITION_COST', '+90.05501000', 'text-up'],
    ['FEES', '+0.09005501', 'text-up'],
  ] as const;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="lbl">Example ledger entry · BUY 0.0010 BTC-USD</span>
        <span className="pill pill-gain !text-[11px]">Balanced</span>
      </div>
      <div
        className={`flex flex-col ${large ? 'mt-5 gap-4 text-[15px]' : 'mt-3 gap-2 text-[13px]'}`}
      >
        {rows.map(([account, amount, tone]) => (
          <div key={account} className="flex justify-between gap-3">
            <span className="text-text-2">{account}</span>
            <span className={`num ${tone}`}>{amount}</span>
          </div>
        ))}
        <div className="h-px bg-line-strong" />
        <div className="flex justify-between gap-3 font-semibold text-text-0">
          <span>Sum</span>
          <span className="num">0.00000000</span>
        </div>
      </div>
    </>
  );
}

/** A little rising line for the floating chip: no scale, no price. */
export function Sparkline({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 72 28" className={className}>
      <path
        d="M2 22L12 18L20 21L30 13L40 16L50 8L60 11L70 4"
        fill="none"
        className="stroke-gain"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
