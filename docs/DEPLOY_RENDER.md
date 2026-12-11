# Deploy VANTAGE: Render (web and API) with a Neon database

A free demo deployment. Every price is simulated and all money is virtual. Written 2026-12-10 from the Render and Neon documentation of that date. **Nothing here has been run against Render or Neon yet**; the two images were built and checked locally.

## What you get

| Piece    | Where                            | Notes                                                                                   |
| -------- | -------------------------------- | --------------------------------------------------------------------------------------- |
| Web app  | Render, free web service, Docker | The only address visitors use. It forwards `/api/*` to the API (same origin, CSP kept). |
| API      | Render, free web service, Docker | Public address, because free services cannot receive private traffic. One instance.     |
| Database | Neon, free plan, Postgres 16     | **Direct** connection only. The API refuses a pooled one at start-up.                   |

Free-plan limits to expect:

- A Render service sleeps after 15 minutes without traffic and takes about a minute to wake. While the API sleeps, prices and limit-order matching stop. The first visit can show you as signed out or "service unavailable"; wait and reload.
- Render gives 750 free instance hours a month for the whole workspace.
- Neon's free database pauses after 5 minutes idle and allows 100 compute hours and 1 GB per project a month. Its documentation names no expiry date.

## 1. Create the database on Neon

1. Create a project: **Postgres 16**, region **AWS Asia Pacific (Singapore)**. Keep the default database `neondb` and its owner role `neondb_owner`.
2. Make a password for the application role on your laptop (do not paste it into chat or Git):

   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```

3. In Neon's **SQL Editor** (database `neondb`, role `neondb_owner`), run this **before** the migrations, with your password in place of `PASTE_PASSWORD_HERE`:

   ```sql
   CREATE ROLE vantage_app LOGIN PASSWORD 'PASTE_PASSWORD_HERE';
   REVOKE ALL ON DATABASE neondb FROM PUBLIC;
   GRANT CONNECT ON DATABASE neondb TO vantage_app;
   REVOKE ALL ON SCHEMA public FROM PUBLIC;
   GRANT USAGE ON SCHEMA public TO vantage_app;
   ALTER DEFAULT PRIVILEGES REVOKE ALL ON TABLES FROM PUBLIC;
   ALTER DEFAULT PRIVILEGES REVOKE ALL ON SEQUENCES FROM PUBLIC;
   ```

   Create the role with SQL as shown, **not** with the console's "New role" button: console roles get owner-level rights, which would let the API bypass the ledger protections.

4. Check it. The result must be `f | f | f`:

   ```sql
   SELECT rolsuper, rolcreaterole, pg_has_role('vantage_app', 'neon_superuser', 'member') FROM pg_roles WHERE rolname = 'vantage_app';
   ```

## 2. Run the migrations from your laptop

1. In Neon, open **Connect**, role `neondb_owner`, and turn **Connection pooling off**. The host name must not contain `-pooler`.
2. In the repository root, create `.env.render` with one line:

   ```
   DATABASE_MIGRATOR_URL=postgresql://neondb_owner:OWNER_PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=verify-full
   ```

3. Confirm Git ignores it (this must print a line naming `.env.render`):

   ```bash
   git check-ignore -v .env.render
   ```

4. Migrate and check:

   ```bash
   pnpm install
   node --env-file=.env.render tools/migrate.mjs up
   node --env-file=.env.render tools/migrate.mjs status
   ```

   Every line of `status` must say `applied`. The owner connection string stays on your laptop. **Never** put it into Render.

Run step 4 again before deploying any later version that adds a migration.

## 3. Create the services on Render

1. Push the branch to GitHub (`phase/m14-deploy`, or `main` once merged).
2. Render dashboard: **New > Blueprint**, connect the repository, choose that branch. Render reads `render.yaml`.
3. Render asks for three values (only this once):

| Service       | Variable       | Value                                                                                                                                     |
| ------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `vantage-api` | `DATABASE_URL` | The **direct** Neon string with user `vantage_app` and its password: `postgresql://vantage_app:...@ep-xxxx.../neondb?sslmode=verify-full` |
| `vantage-api` | `WEB_ORIGIN`   | `https://<vantage-web address>` (a stand-in for now, see step 4)                                                                          |
| `vantage-web` | `API_BASE_URL` | `https://<vantage-api address>` (a stand-in for now, see step 4)                                                                          |

No trailing slash and no path on the two addresses.

4. Apply. **The two addresses are not known yet:** Render usually adds a suffix (for example `vantage-web-ab12.onrender.com`), so type any `https://...onrender.com` stand-in at first. When both services exist, copy each real address from the top of its page and set, on the **Environment** page:
   - `vantage-api`: `WEB_ORIGIN` = the **web** service's address
   - `vantage-web`: `API_BASE_URL` = the **API** service's address

   Then **redeploy both services**: a saved value does nothing until the service restarts with it. A wrong `API_BASE_URL` shows as "Market data status unavailable" and 404 on `/api/...`; a wrong `WEB_ORIGIN` shows as every sign-in and order being refused.

5. Auto-deploy is off. To deploy a later commit: **Manual Deploy > Deploy latest commit**.

You set nothing else. `PROXY_SHARED_SECRET` is generated by Render and copied to the web service by the Blueprint; the other values are in `render.yaml`.

## 4. Check the live site

1. `https://<vantage-api address>/health/ready` answers 200 (the API reaches the database).
2. The web address opens; in the browser's developer tools the page has `Strict-Transport-Security` and `Content-Security-Policy` response headers.
3. "Try the demo" signs you in and a market order fills.
4. **Visitor addresses.** In Neon's SQL Editor:

   ```sql
   SELECT created_at, ip FROM user_sessions ORDER BY created_at DESC LIMIT 5;
   ```

   `ip` should be your own public address. Sign in from a second network (a phone on mobile data): it should show a different one. If both are right, lower `REGISTER_RATE_LIMIT_PER_HOUR` on `vantage-api` (200 for the first deploy; the code default is 10). If you see a `10.` address or the same address for both, visitors share one limit: keep the value high and report it.

## How the visitor's address reaches the API (D-140)

Render does not document its client-address headers. Community tests report that its CDN sets `cf-connecting-ip` and rejects a request that tries to send its own. The web app reads that header and passes the address to the API with a secret only the two services hold; the API believes it only with that secret. Direct callers of the API cannot choose an address.

## If something fails

- **The build fails:** read the Render build log. The `Dockerfile` uses BuildKit cache mounts, which Render does not document.
- **The API exits at start:** the log names the variable. `must be the DIRECT connection` means the string contains `-pooler`; `user must not be ...` means the owner string was pasted instead of `vantage_app`.
- **The web app says the service is unavailable for more than two minutes:** check `API_BASE_URL` (and that the web service was redeployed after it changed) and the API's `/health`.

Not covered yet (a later step): cleaning up demo accounts, seeding, backups.
