// The example ledger entry of the sign-in and landing pages (M12; a compact proof beside the terminal picture since D-139). It
// carries its own "Example" label, contains no price and no live data.

/** The ledger entry of ONE example trade, with a visible "Example" mark: an illustration, not the visitor's data. */
export function ExampleLedger() {
  const rows = [
    ['CASH', '−90.14506501', 'text-down'],
    ['POSITION_COST', '+90.05501000', 'text-up'],
    ['FEES', '+0.09005501', 'text-up'],
    ['Sum', '0.00000000', 'font-semibold text-text-0'],
  ] as const;
  return (
    <div data-testid="example-ledger" className="border border-line bg-bg-1 px-2 py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="lbl">Example entry · BUY 0.0010 BTC-USD</span>
        <span className="pill pill-gain !text-[11px]">Balanced</span>
      </div>
      <dl className="mt-1 flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-[12px]">
        {rows.map(([account, amount, tone]) => (
          <div key={account} className="flex gap-1.5">
            <dt className="text-text-2">{account}</dt>
            <dd className={`num ${tone}`}>{amount}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
