// The example ledger entry of the sign-in and landing pages (M12, M13 S6). It carries its own "Example" label, contains no
// price and no live data.

/** The ledger entry of ONE example trade, with a visible "Example" mark: an illustration, not the visitor's data. */
export function ExampleLedger() {
  const rows = [
    ['CASH', '−90.14506501', 'text-down'],
    ['POSITION_COST', '+90.05501000', 'text-up'],
    ['FEES', '+0.09005501', 'text-up'],
  ] as const;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="lbl">Example entry · BUY 0.0010 BTC-USD</span>
        <span className="pill pill-gain !text-[11px]">Balanced</span>
      </div>
      <div className="mt-3 flex flex-col gap-2 text-[13px]">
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
