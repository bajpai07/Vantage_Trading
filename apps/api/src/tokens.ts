// Dependency-injection tokens. Every injection in this app uses an explicit @Inject(token), so nothing
// depends on emitted decorator metadata (esbuild/Vitest does not emit it).
export const CONFIG = Symbol('CONFIG');
export const CLOCK = Symbol('CLOCK');
export const LOGGER = Symbol('LOGGER');
export const POOL = Symbol('POOL');
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
export const LOGIN_LIMITER_PAIR = Symbol('LOGIN_LIMITER_PAIR');
export const LOGIN_LIMITER_IP = Symbol('LOGIN_LIMITER_IP');
export const REGISTER_LIMITER = Symbol('REGISTER_LIMITER');

export interface Clock {
  now(): Date;
}
export const systemClock: Clock = { now: () => new Date() };

export const PROVIDER = Symbol('PROVIDER');
export const QUOTE_STORE = Symbol('QUOTE_STORE');

/** Per-user limiter for POST /v1/orders (in memory). */
export const ORDER_LIMITER = Symbol('ORDER_LIMITER');
/** Test seams for order execution ({} in production). */
export const ORDER_HOOKS = Symbol('ORDER_HOOKS');

/** Per-user limiter for POST /v1/orders/preview (in memory). */
export const ORDER_PREVIEW_LIMITER = Symbol('ORDER_PREVIEW_LIMITER');
export const CANDLE_PROVIDER = Symbol('CANDLE_PROVIDER');
/** D-117: the worker-thread pool that computes candles (null = inline). */
export const CANDLE_POOL = Symbol('CANDLE_POOL');
export const CANDLES_LIMITER = Symbol('CANDLES_LIMITER');
/** M11 T4: the per-user limiter of the batch instrument-name lookup (a fixed, documented allowance). */
export const INSTRUMENT_NAMES_LIMITER = Symbol('INSTRUMENT_NAMES_LIMITER');
export const DEPTH_LIMITER = Symbol('DEPTH_LIMITER');
