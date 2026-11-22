# API (M2)

Backend only. JSON, camelCase. **All money fields are canonical decimal strings** (at least two decimals, e.g. `"10000.00"`, `"8099.5985"`), never numbers. Every error uses one envelope:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password",
    "requestId": "…"
  }
}
```

No stack trace, SQL or internal text is ever returned or logged. Each response carries `x-request-id` (an incoming `x-request-id` is reused only if it matches `^[A-Za-z0-9._-]{8,64}$`, otherwise a UUIDv7 is generated).

## Endpoints

| Method and path          | Auth    | Success                       | Notes                                                                                    |
| ------------------------ | ------- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /health`            | none    | `200 {"status":"ok"}`         | Liveness. Touches nothing.                                                               |
| `GET /health/ready`      | none    | `200 {"status":"ready"}`      | Runs `SELECT 1`. `503 NOT_READY` if the database is unreachable.                         |
| `POST /v1/auth/register` | none    | `201` + `MeResponse` + cookie | One database transaction: user, MAIN account, ledger accounts, GRANT, session.           |
| `POST /v1/auth/login`    | none    | `200` + `MeResponse` + cookie | Always creates a new session.                                                            |
| `POST /v1/auth/logout`   | cookie  | `204` + cleared cookie        | Revokes the current session if valid. Always clears the cookie.                          |
| `GET /v1/me`             | session | `200` `MeResponse`            |                                                                                          |
| `GET /v1/account`        | session | `200` `AccountResponse`       | The caller's own MAIN account only (no account id is accepted). Needs `status = ACTIVE`. |

### Shapes (schemas live in `@vantage/contracts`)

- `RegisterRequest`: `email` (trimmed, valid, max 254; stored as given), `password` (10 to 128 characters, must not equal the email), `displayName` (2 to 40 characters after trimming), `countryCode` (ISO 3166-1 alpha-2 from the bundled list, upper-cased), `confirmAdult: true`, `acceptTerms: true`. Unknown fields are rejected.
- `LoginRequest`: `email`, `password`.
- `MeResponse`: `id`, `email`, `displayName`, `countryCode`, `role`, `status`.
- `AccountResponse`: `currency: "USD"`, `cash`, `equity` (equals cash until positions exist), `initialCapital`, `asOf` (server time, ISO 8601).

## Error codes

| HTTP | code                  | When                                                                    |
| ---- | --------------------- | ----------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`    | Body failed validation. The message names the fields, never the values. |
| 400  | `BAD_REQUEST`         | Malformed JSON.                                                         |
| 401  | `UNAUTHENTICATED`     | Missing, tampered, expired, idle or revoked session.                    |
| 401  | `INVALID_CREDENTIALS` | Wrong password **or** unknown email (identical response).               |
| 403  | `CSRF_REJECTED`       | State-changing request without the right `Origin`/`Referer`.            |
| 403  | `ACCOUNT_NOT_ACTIVE`  | `/v1/account` for a user whose status is not `ACTIVE`.                  |
| 404  | `NOT_FOUND`           | Unknown route or missing account.                                       |
| 409  | `EMAIL_TAKEN`         | Registration with an existing email (case-insensitive).                 |
| 413  | `PAYLOAD_TOO_LARGE`   | JSON body over 100 KB.                                                  |
| 429  | `RATE_LIMITED`        | A rate limit was hit. `Retry-After` gives the seconds to wait.          |
| 500  | `INTERNAL_ERROR`      | Anything unexpected. Nothing is leaked.                                 |
| 503  | `NOT_READY`           | Readiness check failed.                                                 |

## Session cookie

`vantage_session`: 32 random bytes, base64url. Only its SHA-256 is stored. Attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` = `SESSION_ABSOLUTE_DAYS` (default 7 days), `Secure` when `COOKIE_SECURE=true` (the default; `false` is accepted only for `APP_ENV` `local` or `test`).

A session is rejected when it is revoked, past `expires_at` (absolute limit), or idle for more than `SESSION_IDLE_MINUTES` (default 480). `last_seen_at` is written at most once a minute, so activity slides the idle window. The client IP and user agent are stored with the session.

## CSRF

Every `POST`, `PUT`, `PATCH` and `DELETE` must carry an `Origin` header equal to `WEB_ORIGIN`; if `Origin` is absent, the origin of the `Referer` must equal it. Otherwise `403 CSRF_REJECTED`. Together with `SameSite=Lax` this is the CSRF defence. CORS allows only `WEB_ORIGIN`, with credentials.

## Rate limits (in memory)

| What          | Limit             | Key                    |
| ------------- | ----------------- | ---------------------- |
| Failed logins | 5 per 15 minutes  | (IP, normalised email) |
| Failed logins | 20 per 15 minutes | IP                     |
| Registrations | 10 per hour       | IP                     |

Exceeding a limit returns `429` with `Retry-After`. **Limitations:** counters live in the memory of one API process (several processes each count separately, a restart clears them), and the IP is the client address as resolved by the trusted-proxy rule below (M6b, D-69): by default the socket peer address, and `X-Forwarded-For` is believed only from a proxy you name.

### Trusted proxy (M6b, D-69)

`TRUSTED_PROXY_CIDRS` (comma-separated IP addresses or CIDR ranges; empty or `none` trusts nobody; **required in staging and production**, where `none` must be written explicitly) lists the proxies whose `X-Forwarded-For` header the API may believe. The client address of a request is resolved once and used by every IP-keyed limiter (login, registration) and by the audit log:

- If the socket peer is **not** in the list (the default for everyone), the header is **ignored completely** and the client address is the socket address. Anyone can send that header, so a spoofed value from an untrusted source changes nothing.
- If the peer is a trusted proxy, the header is read **from the right**: the first entry that is not itself a trusted proxy is the client. Entries a client put on the left cannot choose its identity, and a missing or malformed header falls back to the proxy's own address (never a guess). IPv4-mapped IPv6 addresses (`::ffff:1.2.3.4`) match IPv4 ranges.
- Order placement and preview limits stay **per user** (not per address).

When the web app (`apps/web`) proxies to the API, the API sees the web server's address. List it (and any reverse proxy in front of it) in `TRUSTED_PROXY_CIDRS`, and set `TRUST_FORWARDED_FOR=true` in the web app **only** if a reverse proxy you control appends the real peer address to `X-Forwarded-For` (Next passes an existing header through unchanged and only adds one when none is present). With `TRUST_FORWARDED_FOR=false` the web app drops the header and every web user shares the web server's address.

## Login and registration behaviour worth knowing

- Wrong password and unknown email return the same status, code and message, and both run one Argon2id verification (unknown emails verify a dummy hash), so neither the response nor the work reveals which case it was.
- Registration with an existing email returns `409 EMAIL_TAKEN` (an accepted trade-off until email verification exists).
- Passwords are hashed with Argon2id (19 MiB memory, time cost 2, parallelism 1; one constant in `password.hasher.ts`). Hashes are stored as the encoded `$argon2id$…` string.
- D-42: new users are `ACTIVE` with `email_verified_at = NULL`; verification arrives in M8.
- Audit rows (`audit_logs`, append-only): `USER_REGISTERED`, `LOGIN_SUCCEEDED`, `LOGIN_FAILED` (email only as a 12-character SHA-256 prefix), `LOGOUT`. A failed audit write is logged and never blocks the request.

## Running locally

See the README quickstart: `node --env-file=.env apps/api/dist/main.js` after `pnpm build`. `--check` validates the configuration only (exit 0 ok, 2 invalid, 64 usage error).

## Instruments, quotes, market status and watchlists (M3a)

All of these need a valid session. Prices are canonical decimal strings. **A quote is never a bare price:** every quote item carries `source` and `freshness`. In local and test the source is `FIXTURE` (synthetic data); see [market-data.md](market-data.md).

| Method and path                                        | Success                                                                 | Notes                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/instruments/search?q=`                        | `200 { results }`                                                       | `q` 1 to 40 characters after trimming, at most 20 results. Exact symbol first, then prefix, then typo-tolerant trigram similarity.                                                                                                                                                                                                                                                                                     |
| `GET /v1/instruments?symbols=A,B`                      | `200 { instruments }`                                                   | **Batch name lookup (M11 T4), read-only.** 1 to 50 symbols (upper-cased, de-duplicated; `400` otherwise); each item is `{ symbol, name, assetClass }` and nothing else; a symbol the instrument master does not know is absent from the answer. Needs a session. Cost-limited per user: 60 a minute, then `429 RATE_LIMITED` with `Retry-After`. The watchlist asks once when it loads and once when its list changes. |
| `GET /v1/instruments/:symbol`                          | `200` instrument                                                        | `404 INSTRUMENT_NOT_FOUND`; `400` for a malformed symbol.                                                                                                                                                                                                                                                                                                                                                              |
| `GET /v1/quotes?symbols=A,B`                           | `200 { quotes }`                                                        | 1 to 50 symbols, upper-cased and de-duplicated, one item per symbol in request order. Unknown symbols are reported with `known: false`.                                                                                                                                                                                                                                                                                |
| `GET /v1/market/status`                                | `200 { asOf, exchanges }`                                               | Per exchange: `state` OPEN or CLOSED, `session`, `reason`, holiday `note`, `nextOpen`, `nextClose`.                                                                                                                                                                                                                                                                                                                    |
| `GET /v1/market/candles?symbol&interval&from&to&limit` | `200 { symbol, interval, source, synthetic, truncated, candles }`       | **Session-only** like `/v1/quotes` (the feed description is the public one). OHLCV candles of the simulated feed (M7b, see below).                                                                                                                                                                                                                                                                                     |
| `GET /v1/market/feed`                                  | `200 { source, entitlement, delaySeconds, enabled, demoMode, sources }` | **Public (no session).** Which market data source is active and how each asset class is fed (M7a, see below), so a client can say so honestly: the web app's banner and footer are driven by it. Carries no user data.                                                                                                                                                                                                 |
| `GET /v1/watchlists`                                   | `200 { watchlists }`                                                    | The caller's lists with their items (symbols only; ask `/v1/quotes` for prices).                                                                                                                                                                                                                                                                                                                                       |
| `POST /v1/watchlists`                                  | `201` watchlist                                                         | `{ name }`, 1 to 40 characters, unique per user (`409 WATCHLIST_NAME_TAKEN`); at most 20 lists (`409 WATCHLIST_LIMIT`).                                                                                                                                                                                                                                                                                                |
| `PATCH /v1/watchlists/:id`                             | `200` watchlist                                                         | `{ name? , position? }` (at least one): rename or reorder lists.                                                                                                                                                                                                                                                                                                                                                       |
| `DELETE /v1/watchlists/:id`                            | `204`                                                                   | Deletes the list and its items.                                                                                                                                                                                                                                                                                                                                                                                        |
| `POST /v1/watchlists/:id/items`                        | `201` or `200`                                                          | `{ symbol }`. **201** when added, **200** when it was already there (idempotent). At most 100 items (`409 WATCHLIST_FULL`).                                                                                                                                                                                                                                                                                            |
| `PUT /v1/watchlists/:id/items/order`                   | `200` watchlist                                                         | `{ symbols }` must be exactly the current symbols in the new order (`400 ORDER_MISMATCH`).                                                                                                                                                                                                                                                                                                                             |
| `DELETE /v1/watchlists/:id/items/:symbol`              | `204`                                                                   | Idempotent: removing a symbol that is not in the list is also `204`.                                                                                                                                                                                                                                                                                                                                                   |

A user can only see and change their own lists. Another user's list, an unknown list and a malformed list id all return `404 WATCHLIST_NOT_FOUND` (never 403). The CSRF Origin rule applies to every POST, PUT, PATCH and DELETE.

### Instrument item

`symbol`, `name`, `assetClass`, `exchange` (MIC, e.g. `XNAS`; `CRYPTO` for the simulated crypto market), `currency`, `status`, `tickSize`, `entitlement` (`REAL_TIME` or `DELAYED`), `delaySeconds`, `source` (e.g. `SIM`), `tradable` (`false` when the instrument has no MVP gate in `tradable_in`: orders are rejected, its prices are still shown; crypto is tradable since M8), `qtyStep` and `minQty` (M8: plain decimal strings; `"1"` and `"1"` for stocks and ETFs, `"0.00000001"` for crypto).

### Quote item

`symbol`, `known`, `freshness` (`REAL_TIME`, `DELAYED`, `STALE`, `CLOSED`, `UNAVAILABLE`), `source`, `entitlement`, `delaySeconds`, `ageSeconds`, `asOf` (provider timestamp), and, **unless the freshness is `UNAVAILABLE`**, `bid`, `ask` and `last` (canonical strings). An `UNAVAILABLE` item has no price fields at all. `gapConfirmed: true` marks a price that jumped more than 10% and was confirmed by a second tick. `CLOSED` means the market is closed and the price is the last close.

### Candles (M7b, D-79 to D-81)

`GET /v1/market/candles` (session cookie; no CSRF needed for a GET).

| Query        |                                                                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `symbol`     | required, upper-cased                                                                                                                                                                         |
| `interval`   | required: `1m`, `5m`, `15m`, `1h`, `4h`, `1d`                                                                                                                                                 |
| `from`, `to` | optional ISO 8601 instants in UTC (`2026-11-10T15:00:00Z`); they bound the candle's **open time**, inclusive. Without them: the latest `limit` candles ending now. `from` after `to` is `400` |
| `limit`      | optional whole number 1 to **500** (default **200**)                                                                                                                                          |

Response: `{ symbol, interval, source: "SIM", synthetic: true, truncated, candles: [{ t, o, h, l, c, v, closed }] }`. `t` is the ISO open time, prices and `v` are decimal strings (`v` is synthetic), candles are ascending, `closed: false` marks the forming candle. When more candles match than `limit`, the **newest** `limit` are returned and `truncated` is `true` (exactly `limit` candles is not truncation). Nothing after "now" is ever served; an empty range (a weekend on the NYSE session) is `200` with `candles: []`. A response is never served without a `source` label.

| Status                     | When                                                                                                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `400 VALIDATION_ERROR`     | unknown interval, missing or malformed symbol, a date that is not an ISO UTC instant, `from` after `to`, `limit` outside 1 to 500 or not a whole number, an unknown parameter                                |
| `401 UNAUTHENTICATED`      | no session                                                                                                                                                                                                   |
| `404 INSTRUMENT_NOT_FOUND` | unknown symbol                                                                                                                                                                                               |
| `404 CANDLES_UNAVAILABLE`  | the instrument exists but no candle source serves it right now: the source is not SIM (fixture mode), the crypto feed is off for a crypto instrument, or the feed kill switch is on                          |
| `429 RATE_LIMITED`         | the per-user allowance of cost points is used up; `Retry-After` says when. A request costs 1 (1m, 5m, 15m), 2 (1h, 4h at 500) or up to 8 (1d at 500) points of `CANDLES_RATE_LIMIT_PER_MINUTE` (default 120) |

Worker pool (M11, D-117): candles are computed in worker threads. A full queue answers `429 RATE_LIMITED` with `Retry-After: 1`, a job that runs longer than 5 s answers `503 CANDLES_TIMEOUT`, a crashed worker `503 CANDLES_FAILED`; the cache, the ETag and the cost limiter behave as before, and the answer bytes are identical to inline computation.

Caching: an answer whose range is entirely in the past and whose candles are all closed can never change, so it carries a **strong `ETag`** (`If-None-Match` gives `304` with no body) and `Cache-Control: private, max-age=3600` (private because the endpoint needs a session; one hour because a deployment may change the seed). An answer that includes the forming candle is `Cache-Control: no-store` and has no ETag. The server also keeps a bounded cache of such immutable answers. Why session-only: it follows `/v1/quotes`; only the feed description is public.

### Day change on quotes (M7b, D-82)

A quote item that has a price also carries `prevClose`, `change`, `changePct`, `changeBasis` (`PREV_SESSION_CLOSE` or `ROLLING_24H`) and `changeOf` (`LAST`, or `MID` only when there is no last): decimal strings computed by the server, `changePct` with exactly two decimals. They are all `null` when there is no prior data (the fixture feed, or before 2026-01-01): **never 0**. An UNAVAILABLE quote has none of them, like it has no price. The order preview's embedded `quote` carries the same fields from the same function. (The instrument item has no quote, so it has none; the web search asks `/v1/quotes` for its results.) Definitions: market-data.md.

### Portfolio history marks (M7b, D-83)

`GET /v1/portfolio/history` points gain `markSource`: `"SIM_CANDLE"` when every valued position was marked at the simulated candle price at that session's close, `null` for stored quotes (M5) or when nothing was valued. See portfolio.md.

### Market feed description (M7a, D-75)

`GET /v1/market/feed` returns the four older fields (`source`, `entitlement`, `delaySeconds`, `enabled`) unchanged and adds `demoMode` (true when the API runs with `DEMO_MODE=true`) and `sources`: one entry per asset class (`EQUITY`, `ETF`, `CRYPTO`) with

| field           | meaning                                                                                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`        | the label every quote of that class carries: `SIM`, `FIXTURE` (tests), or a live exchange or vendor name                                                                      |
| `label`         | a human label, for example "Simulated market data"                                                                                                                            |
| `mode`          | `LIVE`, `SIMULATED` or `FIXTURE`                                                                                                                                              |
| `session`       | `NYSE` (the real calendar), `ALWAYS_OPEN` (the simulated 24/7 stock session, D-76) or `24_7` (crypto)                                                                         |
| `status`        | `CONNECTED` (published within the last max(10 s, 5 ticks)), `DISCONNECTED` (it did not: quotes age into `STALE` on their own) or `OFF` (not served, or the kill switch is on) |
| `lastMessageAt` | when the feed last published a quote for the class (null if never)                                                                                                            |

The simulated crypto market is the exchange `CRYPTO` in `GET /v1/market/status`: always `OPEN`, note "Open 24/7". With `SIM_SESSION=ALWAYS_OPEN` the stock exchanges report `OPEN` at every instant with the note "Simulated 24/7 session". Every quote and every fill carries its source (`quote_source` on the execution row is `SIM` for a simulated fill).

### New error codes

| HTTP | code                   | When                                                  |
| ---- | ---------------------- | ----------------------------------------------------- |
| 404  | `INSTRUMENT_NOT_FOUND` | Unknown symbol (instrument or watchlist item).        |
| 404  | `WATCHLIST_NOT_FOUND`  | Unknown list, another user's list, malformed list id. |
| 409  | `WATCHLIST_NAME_TAKEN` | The user already has a list with that name.           |
| 409  | `WATCHLIST_LIMIT`      | 20 lists per user.                                    |
| 409  | `WATCHLIST_FULL`       | 100 items per list.                                   |
| 400  | `ORDER_MISMATCH`       | Item reorder does not list exactly the current items. |

## Orders and positions (M4b)

Market orders only (BUY and SELL, USD; whole shares for stocks and ETFs, fractional quantities up to 8 decimals for crypto since M8), filled synchronously (D-30). All routes need a valid session; `POST` also needs the CSRF `Origin` rule. The account is always the session user's MAIN account: **no account id appears in any URL or body**.

| Method and path      | Success                      | Notes                                                                                                                 |
| -------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/orders`    | `201` `OrderResponse`        | Needs the `Idempotency-Key` header. The order is `FILLED` or `REJECTED` (a business reject is **not** an HTTP error). |
| `GET /v1/orders/:id` | `200` `OrderResponse`        | `404 ORDER_NOT_FOUND` for an unknown id, a malformed id and **another user's order** (never 403).                     |
| `GET /v1/orders`     | `200 { orders, nextCursor }` | Newest first (`created_at`, then `id`), cursor pagination, filters `status`, `symbol`.                                |
| `GET /v1/positions`  | `200 { positions }`          | Open positions from the positions cache: `symbol`, `qty`, `avgCost`. No market value and no P&L yet (M5).             |

### POST /v1/orders

Request (exactly these fields; unknown fields such as `accountId`, `price`, `fee` or `now` are `400 VALIDATION_ERROR`):

```http
POST /v1/orders
Origin: http://localhost:3000
Idempotency-Key: 4f0c2d9e-order-0001
Content-Type: application/json
Cookie: vantage_session=…

{ "symbol": "AAPL", "side": "BUY", "type": "MARKET", "qty": "10", "referencePrice": "190.00" }
```

- `symbol`: ticker, case-insensitive. `side`: `BUY` or `SELL`. `type`: `MARKET`.
- `qty` (M8): a positive decimal **string** with at most **8 decimals** (or a JSON integer), at most **1,000,000** (`MAX_ORDER_QTY`). It is normalised to one canonical spelling (`"0.0025000"` and `"0.0025"` are the same request; `"10.0"` is `"10"`). Floats, zero, negatives, exponents (`1e-3`), `NaN`, a leading dot (`.5`), a trailing dot, leading zeros and more than 8 decimals are `400 VALIDATION_ERROR`. The instrument's own rules are then applied by the engine as rejects: a quantity that is not a multiple of `qtyStep` (a stock with a fraction) is a REJECTED order with `QTY_STEP_VIOLATION`, below `minQty` is `QTY_BELOW_MIN`. Quantities come back as exact strings (`"0.0025"`), never as numbers.
- `referencePrice`: the price the user saw (the ask for a BUY, the bid for a SELL): a plain decimal string greater than zero, at most 12 integer and 8 decimal digits. A JSON number is rejected. It feeds the 1% price collar (`PRICE_MOVED`).
- The server decides the account, the instrument, the quote and its freshness, the fee schedule, the kill switch and the time (D-59).

Response `201`:

```json
{
  "id": "0198d0d0-…",
  "symbol": "AAPL",
  "side": "BUY",
  "type": "MARKET",
  "status": "FILLED",
  "qty": "10",
  "filledQty": "10",
  "rejectCode": null,
  "createdAt": "2026-11-10T15:00:00.000Z",
  "execution": {
    "id": "0198d0d0-…",
    "qty": "10",
    "price": "190.04",
    "notional": "1900.40",
    "fee": "0.00",
    "slippageBps": "2",
    "executedAt": "2026-11-10T15:00:00.000Z",
    "quoteSource": "FIXTURE"
  }
}
```

A rejected order has `status: "REJECTED"`, `filledQty: "0"`, `execution: null` and a `rejectCode`. It is still `201`, it is stored, `GET` returns it, and a replay returns it:

```json
{
  "status": "REJECTED",
  "rejectCode": "INSUFFICIENT_BUYING_POWER",
  "filledQty": "0",
  "execution": null
}
```

### Idempotency (D-58 and its amendment)

- `Idempotency-Key` is **required**: 8 to 128 characters from `A-Z a-z 0-9 . _ : -`, otherwise `400 IDEMPOTENCY_KEY_INVALID`.
- The key is also stored as the order's `client_order_id` (amendment to D-58: the body has no `clientOrderId`).
- Order of checks: look up `(account, key)` first. **Same key and same request** (compared by a SHA-256 of the validated, canonical request, not the raw bytes: `qty` `10` equals `"10"`, price `190` equals `190.00`, key order and symbol case do not matter) returns the **stored response with the same status code and body**; nothing is executed again. **Same key and a different request** is `422 IDEMPOTENCY_MISMATCH` and changes nothing. No row: the order is executed. Stored rows are kept at least 48 hours (the purge job is a later milestone).
- The idempotency row is written in the **same database transaction** as the order, the ledger entries, the execution and the position. If anything fails, nothing is stored and the retry with the same key runs normally.
- Keys are per account, so two users may use the same key without colliding or seeing each other's orders.
- Errors that are not orders (`400`, `404 INSTRUMENT_NOT_FOUND`, `429`, `500`) are not stored, so the same key may be retried.
- `DUPLICATE_CLIENT_ORDER_ID` (`409`) is an **unreachable guard**: the key row and the order are written together under the account lock, so a second order with the same key cannot exist.

### LIMIT orders (M8b-1, D-91 to D-97)

`POST /v1/orders` takes `type`: `"MARKET"` (as above) or `"LIMIT"`:

```json
{
  "symbol": "BTC-USD",
  "side": "BUY",
  "type": "LIMIT",
  "qty": "0.0025",
  "limitPrice": "89900.00",
  "tif": "GTC"
}
```

- `limitPrice`: required for LIMIT, **forbidden** for MARKET; a plain decimal string, greater than zero, at most 12 integer and 8 decimal digits (a JSON number is rejected). One canonical spelling (`"89900.00"` and `"89900"` are the same request for the idempotency hash). Whether it is a multiple of the instrument's tick is decided by the server: a persisted `REJECTED` order with `TICK_VIOLATION`, not a 400.
- `tif`: `"DAY"` (default) or `"GTC"`. IOC, FOK and any other value are `400 VALIDATION_ERROR` ("must be DAY or GTC (IOC and FOK are not supported)"), and so are stop orders and any other `type` ("type must be MARKET or LIMIT (stop and other order types are not supported yet)"). A LIMIT order takes **no** `referencePrice` (limits have no collar) and a MARKET order takes no `tif`.
- Response `201`, the same `OrderResponse` as for a market order, with the limit fields: `status` `ACCEPTED` (resting, reservation held), `FILLED` (it was marketable at accept and filled in the same request, D-97), or `REJECTED`. A limit order on a STALE, CLOSED or UNAVAILABLE quote is **accepted and rests** (it is just not evaluated until a live quote satisfies it).
- Every order now carries `tif`, `limitPrice` (null for MARKET), `reservedUsd` (cash held for an open limit BUY, `"0.00"` otherwise), `expiresAt`, `filledQty` and `version` (+1 per state change). `status` is one of `ACCEPTED`, `FILLED`, `CANCELLED`, `EXPIRED`, `REJECTED`.
- A BUY reserves `R = ceil8(qty x limit) + commission` in cash (D-92); a SELL reserves quantity (`qtyReserved`) and no cash. Free cash (`CASH`) and free quantity (position minus reserved) are what the rules check; a market SELL also may only use the free quantity (D-96).

### POST /v1/orders/{id}/cancel (D-93)

Needs the session, the CSRF `Origin` and an `Idempotency-Key` (same format and same key space as a placement). Synchronous `ACCEPTED -> CANCELLED`:

```json
{
  "id": "…",
  "status": "CANCELLED",
  "reservedUsd": "0.00",
  "version": 2,
  "released": { "usd": "224.97475", "qty": "0" },
  "…": "…"
}
```

`released` is what went back (cash for a BUY, quantity for a SELL) and appears only on this answer. A replay of the same key and order returns the stored `200`; the same key for another request is `422 IDEMPOTENCY_MISMATCH`. An order that is no longer open (filled, cancelled, expired) is `409 ORDER_NOT_OPEN` (an order past its expiry is expired in the same transaction first, then 409); an order of another user, a malformed id and an unknown id are all `404 ORDER_NOT_FOUND`. A cancel racing a fill has exactly one outcome: whoever takes the account lock first wins, the other sees a terminal order.

### GET /v1/orders

Query: `limit` (1 to 100, default 50), `cursor` (opaque: pass `nextCursor` unchanged), `status` (one exact status, or `open` = `ACCEPTED`, `closed` = every terminal state, `all` = no filter, the default), `symbol`. Response `{ "orders": [OrderResponse…], "nextCursor": "…" | null }`. The cursor is a position `(created_at, id)`, so orders added between two page reads never cause a duplicate or a skip of orders further down the list. A malformed cursor, limit or filter is `400 VALIDATION_ERROR`.

### GET /v1/positions

```json
{
  "positions": [
    { "symbol": "AAPL", "qty": "10", "qtyReserved": "0", "qtyAvailable": "10", "avgCost": "190.04" }
  ]
}
```

Only positions with a quantity above zero. `avgCost` is the average cost per share of the open lots (fees are not part of cost). `qtyReserved` is committed to open SELL limit orders and `qtyAvailable = qty - qtyReserved` is what a market or limit SELL may still use (M8b-1, D-96).

### Business reject codes (`rejectCode`)

First failing rule wins (the order of this list). Details: [trading.md](trading.md).

`TRADING_PAUSED`, `ACCOUNT_NOT_ACTIVE`, `INSTRUMENT_NOT_TRADABLE`, `INSTRUMENT_HALTED`, `QTY_BELOW_MIN`, `QTY_STEP_VIOLATION`, `TICK_VIOLATION` (LIMIT orders only: the limit price is not a multiple of the tick), `NO_ELIGIBLE_QUOTE`, `MARKET_CLOSED`, `STALE_QUOTE`, `PRICE_MOVED`, `INSUFFICIENT_BUYING_POWER`, `INSUFFICIENT_POSITION`, `FEE_EXCEEDS_PROCEEDS`.

### Order error codes (HTTP errors)

| HTTP | code                        | When                                                                                                               |
| ---- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 400  | `VALIDATION_ERROR`          | Body, query or cursor failed validation (names the fields, never the values).                                      |
| 400  | `IDEMPOTENCY_KEY_INVALID`   | `Idempotency-Key` missing or not 8 to 128 characters of `A-Za-z0-9._:-`.                                           |
| 401  | `UNAUTHENTICATED`           | No or invalid session.                                                                                             |
| 403  | `CSRF_REJECTED`             | `Origin` (or `Referer`) is not `WEB_ORIGIN`.                                                                       |
| 404  | `INSTRUMENT_NOT_FOUND`      | Unknown symbol on `POST /v1/orders`.                                                                               |
| 404  | `ORDER_NOT_FOUND`           | Unknown, malformed or another user's order id.                                                                     |
| 404  | `ACCOUNT_NOT_FOUND`         | The user has no MAIN account.                                                                                      |
| 409  | `DUPLICATE_CLIENT_ORDER_ID` | Unreachable guard (see above).                                                                                     |
| 409  | `ORDER_NOT_OPEN`            | `POST /v1/orders/{id}/cancel` on an order that is already filled, cancelled or expired (M8b-1).                    |
| 422  | `IDEMPOTENCY_MISMATCH`      | Same `Idempotency-Key`, different request.                                                                         |
| 429  | `RATE_LIMITED`              | More than `ORDER_RATE_LIMIT_PER_MINUTE` (default **30**) order requests per user per minute; `Retry-After` header. |
| 500  | `INTERNAL_ERROR`            | Unexpected failure: the transaction is rolled back, the body has only a request id.                                |

### Rate limit, audit and the kill switch

- `POST /v1/orders` is limited **per user** (not per IP): 30 per minute by default (`ORDER_RATE_LIMIT_PER_MINUTE`). It reuses the M2 in-memory limiter: counters live in one process (several API processes each count separately; a restart clears them). Every authenticated request counts, replays included. Anonymous requests get 401 first and never touch a user's allowance.
- Every first placement writes an `audit_logs` row `ORDER_PLACED` (actor, order id, outcome and reject code, request id, IP). Request bodies, cookies and keys are never logged. If the audit insert fails it is logged and swallowed (the order stands), as for the M2 audit events.
- `TRADING_ENABLED` (config; default `true` for local and test, **must be set explicitly** in staging and production): when `false` every new order is stored as `REJECTED` with `TRADING_PAUSED`.
- Delayed quotes are executable (`allow_execution_on_delayed` is true in the MVP, TRADING_ENGINE section 3, D-09); `STALE`, `CLOSED` and `UNAVAILABLE` are not.

### POST /v1/orders/preview for LIMIT orders (M8b-1)

The same body as placing a LIMIT order. The answer adds `reserveUsd` (the cash that would be held back; `"0.00"` for a SELL), `marketable` (would it fill now on the current eligible quote; otherwise it would rest), `expiresAt` (when a resting order would expire) and, if marketable, the fill (`estimatedPrice`, `estimatedNotional`, `estimatedFee`, `estimatedProceeds` for a SELL). `wouldFill` means "would fill now" and `rejectCode` says why it would be rejected, so no reject code with `wouldFill: false` means the order would **rest**. `estimatedCashAfter` is the cash after the reserve (or after the fill). `maxQty` uses the RESERVE formula: the largest quantity, rounded down to the step, whose reserve fits the free cash (a BUY), or the free quantity (a SELL); it is accepted and `maxQty + step` is rejected (tests prove both).

### POST /v1/orders/preview (M6b, D-70)

What a MARKET order would do **right now**. Auth and the CSRF `Origin` rule as for orders; the body is exactly the order body (symbol, side, type, qty, `referencePrice`) and there is **no `Idempotency-Key`**: nothing is stored. It answers `200` (nothing is created), is limited per user (`ORDER_PREVIEW_RATE_LIMIT_PER_MINUTE`, default **60**, its own counter: previews never use the order allowance; `429` with `Retry-After`), and is not audit-logged.

```json
{
  "wouldFill": true,
  "rejectCode": null,
  "estimatedPrice": "190.04",
  "estimatedNotional": "1900.40",
  "estimatedFee": "0.00",
  "estimatedCashAfter": "8099.60",
  "estimatedProceeds": null,
  "slippageBps": "2",
  "quote": {
    "bid": "189.95",
    "ask": "190.00",
    "last": "189.97",
    "asOf": "2026-11-10T14:45:00.000Z",
    "source": "FIXTURE",
    "freshness": "DELAYED"
  },
  "disclaimer": "Estimate only: the final price is decided when the order executes.",
  "generatedAt": "2026-11-10T15:00:00.000Z"
}
```

- All amounts are canonical decimal strings; the browser does no money arithmetic. `estimatedProceeds` is set for a SELL only (notional minus fee). `estimatedCashAfter` is negative when a purchase could not be paid.
- `maxQty` (M8, D-90): the largest quantity this account could order right now, rounded down to the instrument's step: for a BUY what the cash pays for at the estimated price and fee, for a SELL the position. `"0"` when not even the minimum fits, `null` when it cannot be known (no usable quote, not tradable, trading paused). It is computed by the server with the same engine code as the order (a test proves `maxQty` fills and `maxQty` plus one step is rejected); the browser only fills it into the form. It does not depend on the `qty` in the request (any valid quantity gets the same answer).
- **Same rules as the real order.** It calls the same engine function (`decideForCommand`) on the current quote, fee schedule, cash and position, read in one read-only `REPEATABLE READ` transaction: **no locks, no writes**. A preview never blocks (or is blocked by) a real order on the same account.
- A business reject is a normal `200` answer with `wouldFill: false` and a `rejectCode` (the same 13 codes). For a reject that comes after the price check (`PRICE_MOVED`, `INSUFFICIENT_BUYING_POWER`, `INSUFFICIENT_POSITION`, `FEE_EXCEEDS_PROCEEDS`) the estimate shows what the order would have cost; for earlier rejects (paused, halted, closed, stale, no quote, bad quantity) all estimates are `null` and `quote.freshness` says why. An unknown symbol is `404 INSTRUMENT_NOT_FOUND`.
- **Advisory only.** The real order re-decides under its locks against the quote of that moment; the price can differ. `referencePrice` (the ask the user saw for a BUY, the bid for a SELL) feeds the same 1% collar as the real order.

## Portfolio, history and activity (M5, read side)

All routes need a valid session and answer for the session user's own MAIN account only: **there is no account id in any URL, query or body**, and another user's rows are never reachable. They are read-only (no ledger write; the only table the job writes is `equity_snapshots`). Money amounts are decimal strings **rounded to 2 decimals, HALF_EVEN, only at the API edge**; every object with rounded amounts has an `exact` companion with the full-precision values. Prices (`avgCost`, `mark`, `price`) are canonical and never rounded. Definitions and honesty rules: [portfolio.md](portfolio.md).

| Method and path                     | Success                          | Notes                                                                                         |
| ----------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------- |
| `GET /v1/portfolio`                 | `200` `PortfolioResponse`        | Cash, positions valued at the bid with freshness labels, realised and unrealised P&L, equity. |
| `GET /v1/portfolio/history?from&to` | `200 { snapshots }`              | Daily equity snapshots, oldest first, **at most 366 rows**.                                   |
| `GET /v1/executions`                | `200 { executions, nextCursor }` | Newest first, cursor pagination, optional `symbol` filter.                                    |
| `GET /v1/ledger/activity`           | `200 { activity, nextCursor }`   | The user's own ledger transactions in plain language, newest first, cursor pagination.        |

### GET /v1/portfolio

One consistent read: cash, the ledger totals, positions and lot cost bases come from a single `REPEATABLE READ`, read-only transaction (D-63), so cash and lots never disagree inside one answer. Marks are then taken from the quote store with the shared freshness function.

```json
{
  "currency": "USD",
  "cash": "8099.60",
  "positionsValue": "1950.00",
  "costBasis": "1900.40",
  "unrealisedPnl": "49.60",
  "realisedPnl": "0.00",
  "fees": "0.00",
  "equity": "10049.60",
  "initialCapital": "10000.00",
  "totalReturn": "49.60",
  "incomplete": false,
  "unvaluedCount": 0,
  "positions": [
    {
      "symbol": "AAPL",
      "qty": "10",
      "avgCost": "190.04",
      "costBasis": "1900.40",
      "valuation": "VALUED",
      "unavailableReason": null,
      "mark": "195.00",
      "markBasis": "BID",
      "marketValue": "1950.00",
      "unrealisedPnl": "49.60",
      "quote": { "freshness": "DELAYED", "asOf": "2026-11-10T14:45:00.000Z", "source": "FIXTURE" },
      "exact": { "costBasis": "1900.40", "marketValue": "1950.00", "unrealisedPnl": "49.60" }
    }
  ],
  "asOf": "2026-11-10T14:45:00.000Z",
  "generatedAt": "2026-11-10T15:00:00.000Z",
  "exact": { "cash": "8099.60", "equity": "10049.60", "totalReturn": "49.60" }
}
```

(`exact` repeats every total at full precision; shortened here.)

- `mark` is the **bid** (`markBasis: "BID"`); only when there is no positive bid is the last price used (`"LAST"`). The ask is never a mark.
- `quote.freshness` is `REAL_TIME`, `DELAYED`, `STALE`, `CLOSED` or `UNAVAILABLE`, from the shared market-model function. A STALE quote is still valued but labelled `STALE`; a CLOSED market uses the last bid, labelled `CLOSED`, with `quote.asOf` shown.
- **No usable quote:** `valuation: "UNAVAILABLE"` with `unavailableReason` (`NO_QUOTE` or `NO_USABLE_PRICE`), and `mark`, `marketValue` and `unrealisedPnl` are `null`. The position is **excluded** from `positionsValue`, `unrealisedPnl`, `equity`, and the response says so: `incomplete: true`, `unvaluedCount`, and `totalReturn: null`. It is never valued at zero and never silently at cost. `costBasis` (total) still includes it, so the books reconcile.
- `equity = cash + positionsValue` (valued positions only). `totalReturn = equity - initialCapital`, only when every position is valued.
- `realisedPnl` = minus the `REALIZED_PNL` ledger balance (equals the sum of the lot closures' trading P&L, gross of fees); `fees` = the `FEES` ledger balance. The identity `cash + costBasis + fees - realisedPnl = initialCapital` holds at every read.
- `asOf` is the oldest quote timestamp used for a valuation (`null` when nothing was valued); `generatedAt` is server time.
- Day change is not reported (it needs prior-close data, M3b).

### GET /v1/portfolio/history

Query `from` and `to` (`YYYY-MM-DD`, inclusive, real dates, `from` not after `to`, at most 366 days apart; defaults: `to` = today UTC, `from` = `to` minus 365 days). Response:

```json
{
  "snapshots": [
    {
      "date": "2026-11-10",
      "cash": "8099.60",
      "positionsValue": "1950.00",
      "equity": "10049.60",
      "valuedComplete": true,
      "quoteAsOf": "2026-11-10T20:45:00.000Z",
      "exact": { "cash": "8099.60", "positionsValue": "1950.00", "equity": "10049.60" }
    }
  ]
}
```

`valuedComplete: false` means at least one position could not be valued that day; `positionsValue` and `equity` then exclude it (same rule as the portfolio). Snapshots are written by the in-process job after each NYSE close (see portfolio.md).

### GET /v1/executions

Query: `limit` (1 to 100, default 50), `cursor` (opaque, from `nextCursor`), `symbol`. Newest first by `(executedAt, id)`.

```json
{
  "executions": [
    {
      "id": "0198d0d0-…",
      "orderId": "0198d0d0-…",
      "symbol": "AAPL",
      "side": "SELL",
      "qty": "6",
      "price": "194.96",
      "notional": "1169.76",
      "fee": "0.00",
      "slippageBps": "2",
      "executedAt": "2026-11-10T15:00:00.000Z",
      "quote": {
        "bid": "195.00",
        "ask": "195.05",
        "last": null,
        "asOf": "2026-11-10T14:45:00.000Z",
        "source": "FIXTURE",
        "entitlement": "DELAYED"
      },
      "realisedPnl": "29.52",
      "exact": { "notional": "1169.76", "fee": "0.00", "realisedPnl": "29.52" }
    }
  ],
  "nextCursor": null
}
```

`realisedPnl` is, for a SELL, the trading P&L of the lots it closed (gross of fees, from `lot_closures`); for a BUY it is `null`.

### GET /v1/ledger/activity

Query: `limit`, `cursor`. Each item is one ledger transaction of the caller's account:

```json
{
  "activity": [
    {
      "id": "0198d0d0-…",
      "kind": "FILL",
      "title": "Trade",
      "description": "SELL 6 AAPL @ 194.96",
      "createdAt": "2026-11-10T15:00:00.123Z",
      "cashEffect": "1169.76",
      "orderId": "0198d0d0-…",
      "exact": { "cashEffect": "1169.76" }
    }
  ],
  "nextCursor": null
}
```

`kind` is one of `GRANT`, `COMPETITION_GRANT`, `FILL`, `FEE`, `ORDER_RESERVE`, `ORDER_RELEASE`, `CORPORATE_ACTION`, `ADJUSTMENT`; `title` is the plain-language label ("Starting capital", "Trade", ...); `cashEffect` is the signed change of the cash balance (negative when cash went out); `orderId` links a trade to its order. **No ledger account ids, entry ids or other accounts' data are returned**; only the transaction's own id.

### Pagination and errors

Cursors are positions `(timestamp, id)` inside the caller's own result set: rows inserted between two page reads never cause a duplicate or a skip of rows further down the list, and a cursor from another user only ever shows the reader's own older rows. Errors use the standard envelope:

| HTTP | code                | When                                                                                             |
| ---- | ------------------- | ------------------------------------------------------------------------------------------------ |
| 400  | `VALIDATION_ERROR`  | Bad `limit`, `cursor`, `symbol`, date or range; unknown query parameter (such as an account id). |
| 401  | `UNAUTHENTICATED`   | No or invalid session.                                                                           |
| 404  | `ACCOUNT_NOT_FOUND` | The user has no MAIN account.                                                                    |
| 500  | `INTERNAL_ERROR`    | Unexpected failure (request id only; nothing is written by these routes).                        |

## Simulated depth (M8b-2, D-98 to D-102)

The order book is **informational and simulated**. Fills use the simulated execution model (QBX-1), never this book. Every answer carries `simulated: true` and the sentence `note`: "Simulated depth: informational. Fills use the simulated execution model (QBX-1), not this book."

### `GET /v1/market/depth?symbol=BTC-USD&levels=15` (public, no session)

`levels` is a whole number 1 to 25 (default 15); anything else, an unknown query parameter or a missing/invalid symbol is `400`; an unknown symbol is `404 INSTRUMENT_NOT_FOUND`. Answer (`Cache-Control: no-store`):

```json
{
  "symbol": "BTC-USD",
  "freshness": "REAL_TIME",
  "simulated": true,
  "quoteAt": "2026-11-10T15:00:00.000Z",
  "spread": "20.00",
  "mid": "90000.00",
  "levels": {
    "bids": [{ "price": "89990.00", "size": "0.36804089", "cumPct": 4 }],
    "asks": [{ "price": "90010.00", "size": "0.89690034", "cumPct": 9 }]
  },
  "note": "Simulated depth: informational. ..."
}
```

- Level 1 is exactly the quote's bid and ask. Prices are canonical decimal strings on the tick grid; sizes are positive multiples of the instrument's `qtyStep` (at least `minQty`); `spread` and `mid` are exact decimals computed by the server; `cumPct` is an integer 0 to 100 (cumulative size as a share of the larger side's total) for the bars. The browser does no arithmetic.
- **Freshness (D-100):** only for `REAL_TIME` and `DELAYED`. For `STALE`, `CLOSED` and `UNAVAILABLE` the answer is `200` with the state and `levels: null`, `spread: null`, `mid: null`.
- **Cost (D-101):** each request spends points from `DEPTH_RATE_LIMIT_PER_MINUTE` (default 120) per client address per minute: 1 point up to 15 levels, 2 above. `429 RATE_LIMITED` with `Retry-After` when the allowance is used up. The built book is cached in process in a bounded LRU (256 books) keyed by symbol, quote-time bucket (5 s), levels, bid and ask.

### `GET /v1/market/depth/my-orders?symbol=BTC-USD&levels=15` (session required)

The caller's own open LIMIT orders on that symbol, oldest first: `{ symbol, freshness, orders: [{ orderId, side, price, qty, onBook, level }] }`. `onBook` and the 1-based `level` are decided by the server by exact decimal equality with the ladder of the order's side (bids for BUY, asks for SELL); an order that is not exactly on a displayed level (or any order when there is no ladder) has `onBook: false, level: null`. Another user's orders are never returned. Same cost limiter, keyed by user. The `levels` value should equal the one used for the book.
