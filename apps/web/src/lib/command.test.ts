import { describe, expect, it } from 'vitest';
import { commandHint, parseCommand } from './command';

describe('parseCommand', () => {
  it('goes to a screen for a known command, in any case', () => {
    expect(parseCommand('/orders', '/portfolio')).toEqual({ type: 'goto', href: '/orders' });
    expect(parseCommand(' /Portfolio ', '/orders')).toEqual({ type: 'goto', href: '/portfolio' });
  });
  it('/chart keeps the symbol on screen, otherwise opens AAPL', () => {
    expect(parseCommand('/chart', '/instruments/NVDA')).toEqual({
      type: 'goto',
      href: '/instruments/NVDA',
    });
    expect(parseCommand('/chart', '/orders')).toEqual({ type: 'goto', href: '/instruments/AAPL' });
  });
  it('explains an unknown command and the ledger that is not there yet', () => {
    expect(parseCommand('/nope', '/')).toMatchObject({ type: 'error' });
    expect(parseCommand('/ledger', '/')).toEqual({
      type: 'error',
      message: 'The ledger screen is not built yet.',
    });
  });
  it('points from a bare command word to the command', () => {
    expect(commandHint('Orders')).toBe(' For the screen, type /orders.');
    expect(commandHint('ledger')).toBe('');
    expect(commandHint('bitcoin')).toBe('');
  });
  it('anything else is a search; blank is nothing', () => {
    expect(parseCommand(' nvda ', '/')).toEqual({ type: 'search', query: 'nvda' });
    expect(parseCommand('  ', '/')).toEqual({ type: 'empty' });
  });
});
