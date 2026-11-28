// A generated badge for an instrument: the first two letters on a tinted gradient. Original artwork, no third-party logo.
// Decorative: the symbol is always written next to it.

const NAMED: Readonly<Record<string, string>> = {
  'BTC-USD': 'av-amber',
  'ETH-USD': 'av-indigo',
  'SOL-USD': 'av-violet',
  'XRP-USD': 'av-slate',
  'DOGE-USD': 'av-teal',
  AAPL: 'av-slate',
  MSFT: 'av-teal',
  NVDA: 'av-green',
  TSLA: 'av-red',
  SPY: 'av-blue',
};
const PALETTE = [
  'av-amber',
  'av-indigo',
  'av-violet',
  'av-slate',
  'av-green',
  'av-red',
  'av-blue',
  'av-teal',
] as const;

export function avatarTone(symbol: string): string {
  const named = NAMED[symbol];
  if (named !== undefined) return named;
  let sum = 0;
  for (const ch of symbol) sum += ch.charCodeAt(0);
  return PALETTE[sum % PALETTE.length] ?? 'av-blue';
}

export function Avatar({ symbol, size = 'md' }: { symbol: string; size?: 'sm' | 'md' | 'lg' }) {
  const sized = size === 'sm' ? 'avatar-sm' : size === 'lg' ? 'avatar-lg' : '';
  return (
    <span aria-hidden="true" className={`avatar ${sized} ${avatarTone(symbol)}`}>
      {symbol.slice(0, 2)}
    </span>
  );
}
