// What the command line does with its text (M13 S4). Pure decisions: a slash command goes to a screen or explains why it
// cannot; anything else is a symbol or name to search for.
export type Command =
  | { readonly type: 'empty' }
  | { readonly type: 'search'; readonly query: string }
  | { readonly type: 'goto'; readonly href: string }
  | { readonly type: 'error'; readonly message: string };

export const DEFAULT_CHART = '/instruments/AAPL';

/** For a text that matched no symbol: the command it was probably meant to be. "/" from the page only focuses the line. */
export const commandHint = (text: string): string =>
  /^(chart|orders|portfolio)$/i.test(text) ? ` For the screen, type /${text.toLowerCase()}.` : '';

/** `pathname` is the current page: /chart stays on the symbol you are looking at. */
export function parseCommand(text: string, pathname: string): Command {
  const t = text.trim();
  if (t === '') return { type: 'empty' };
  if (!t.startsWith('/')) return { type: 'search', query: t };
  switch (t.toLowerCase()) {
    case '/orders':
      return { type: 'goto', href: '/orders' };
    case '/portfolio':
      return { type: 'goto', href: '/portfolio' };
    case '/chart':
      return {
        type: 'goto',
        href: pathname.startsWith('/instruments/') ? pathname : DEFAULT_CHART,
      };
    case '/ledger':
      return { type: 'error', message: 'The ledger screen is not built yet.' };
    default:
      return {
        type: 'error',
        message: `Unknown command “${t}”. Try /chart, /orders or /portfolio.`,
      };
  }
}
