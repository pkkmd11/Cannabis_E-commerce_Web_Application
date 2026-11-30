# Administrator session implementation

## Scope and safety

This implements application-managed administrator sessions, not Supabase Auth.
The existing `users` row, username and bcrypt password are left unchanged during
startup and login. The existing `SESSION_SECRET` is read on the server only and
is never changed, printed or returned. No JWT, Passport strategy, cart, checkout,
role system or UI redesign is introduced.

Rollback reference before implementation:
`checkpoint/pre-server-admin-security-2026-11-29`.
This is a local Git branch, not a claimed manually created Replit checkpoint.
Replit's own automatic checkpoints remain available separately.

## Runtime/session setup

- `server/security/config.ts`: central cookie/duration/secret configuration.
- `server/app.ts`: explicit proxy trust, Helmet, metadata-only API logger,
  `express-session`, API no-store responses and origin validation.
- `server/security/sessionSchema.ts`: startup executes two fixed additive SQL
  statements: `CREATE TABLE IF NOT EXISTS user_sessions` and
  `CREATE INDEX IF NOT EXISTS user_sessions_expire_idx`.
- `server/security/sessionStore.ts`: `connect-pg-simple`, one bounded reused
  `pg.Pool` (maximum 3 connections per process), connection timeout 10 seconds,
  idle timeout 30 seconds. It uses the same `resolveDatabaseUrl()` as the app:
  `NEW_PG_DATABASE_URL` first, then `DATABASE_URL`. URLs are not logged.
- `user_sessions` contains `sid varchar PRIMARY KEY`, `sess json NOT NULL`,
  `expire timestamp(6) NOT NULL`, and an expiry index. It contains session
  identity/cookie metadata, not passwords or password hashes.
- `shared/schema.ts` declares that table too, preventing future Drizzle pushes
  from treating it as an unknown table to drop. Existing application tables are
  not altered by the startup provisioning.
- The session store checks table readability before the server listens and
  fails startup safely if setup/access fails. No MemoryStore fallback exists.
- Expired records are pruned approximately every 15 minutes (the package
  randomizes timer spacing). `disableTouch: true` plus server-side
  `authenticatedAt` enforcement prevents requests extending the 8-hour session.
- No manual schema push is needed for this additive session-table provisioning.
  The active DB role needs permission to create the table/index on first start,
  then SELECT/INSERT/UPDATE/DELETE for session records. Coordinate permissions
  before publishing rather than changing database roles automatically.

### Cookie

| Setting | Value |
|---|---|
| Name | `deedo_admin_session` |
| Contents | Opaque signed express-session identifier only |
| HttpOnly | true |
| Secure | true in production; false for local HTTP development |
| SameSite | Lax |
| Path | `/` |
| Max age | 8 hours |
| Domain | unset: host-only |
| resave | false |
| saveUninitialized | false |
| rolling | false |

`trust proxy = 1` is installed before session and rate limiting. This trusts the
immediate reverse-proxy hop for HTTPS/IP handling, rather than every hop.
Before publishing, verify the actual proxy path and client IP behavior; requests
must arrive through the trusted proxy, not through a publicly reachable direct
backend port.

## Secret and origin configuration

`SESSION_SECRET` is required (including development here); startup rejects absent,
blank or obvious placeholder values without disclosing them. No secret values
are provided in this document and no existing secret is replaced.

Optional `ALLOWED_ORIGINS` is a comma-separated list of exact HTTP(S) origins,
without paths or trailing slashes. It is not set automatically. Normal
same-origin traffic needs no value: the guard compares Origin with the request
scheme/Host, using deliberately trusted proxy handling for the scheme.

All state-changing API requests reject an explicitly foreign, malformed or
`null` Origin with 403, unless the origin is explicitly allow-listed. Both JSON
and multipart requests use the same guard, before body parsing. Missing Origin
is permitted for non-browser clients, except requests marked
`Sec-Fetch-Site: cross-site`; authorization is still mandatory. CORS is not used
as an authorization mechanism. No arbitrary credentialed origin is accepted.

Helmet protections remain enabled; CSP and COEP are explicitly deferred because
Vite/HMR, external analytics, PWA and configurable R2 asset domains require a
verified policy. Development HSTS is disabled; production keeps Helmet HSTS.
`X-Powered-By` is disabled.

## Authentication lifecycle

1. Login validates input and verifies the existing record with bcrypt. The new
   password minimum is **not** applied to legacy login.
2. Successful login regenerates the session, stores safe `{id, username}` plus
   authentication time, explicitly saves it, then returns safe admin data.
3. `/api/admin/session` returns safe identity or a standard 401 response.
4. `requireAdmin` checks the session identity and the absolute 8-hour age.
5. Logout destroys the store entry, clears matching cookie attributes, and is
   safe to repeat. A failed destroy returns an error rather than success.
6. Username/password changes require a session plus current-password verification.
   The account is loaded by the session user ID, never the submitted username.
7. Username changes update and save the session identity. Password changes (also
   when combined with a username change) regenerate/save the current session.
   Save failures destroy the current session and require a fresh login.

Only the current session is rotated on password change. Revoking every other
previously authenticated browser is not implemented; existing sessions otherwise
last up to their original 8-hour deadline.

## Password policy

New/changed passwords must be 8–128 characters, nonempty, not whitespace-only and
not equal to the resulting username case-insensitively. Spaces, symbols and
mixed character types are allowed without composition rules. Passwords are
never silently trimmed. Omitted password means no password change.

Legacy bcrypt hashes continue to use direct `bcrypt.compare` with no automatic
rehash, migration or reset. To support the full new 128-character policy without
bcrypt silently ignoring input after 72 bytes, **new password changes only** use
SHA-256/base64 preprocessing followed by bcrypt cost 10. A `bcrypt-sha256:`
format marker selects this verification path. No real credential was changed
to test this behavior.

If an administrator later changes to the new hash format, an old pre-feature
server cannot verify that changed password. Preserve `passwords.ts` compatibility
when rolling back, or plan a user-authorized credential recovery. Do not reset
credentials automatically.

## Rate limits and upload policy

- Login: 5 failed requests per IP per 15 minutes, successful requests excluded,
  generic 429 response, no permanent username-based lockout.
- Credential changes: 10 requests per IP per 15 minutes, after authentication.
- Uploads: 30 requests per IP per 15 minutes, after authentication.
- Login counters are shared in PostgreSQL across workers and restarts. The
  separate `login_attempts` table contains only a SHA-256 key of the normalized
  IP/subnet, a hit count and a millisecond-precision expiry. These hashes are
  pseudonymous identifiers, not guaranteed anonymous data. IPv6 uses /56 subnet
  grouping, matching express-rate-limit's default; IPv4 uses the client address.
- Each login atomically reserves one of five slots using `INSERT ... ON CONFLICT
  DO UPDATE ... WHERE ... RETURNING`. PostgreSQL row locking serializes competing
  workers. Both expiry and admission use the database clock. Rejections do not
  consume extra slots or extend expiry. A successful login releases only its
  original window, after session save and before returning 200. Existing failed
  attempts remain counted; success does not reset them. In-flight requests
  temporarily occupy slots, so concurrent successful requests can temporarily
  receive 429. Malformed requests and failed/server-error logins retain a slot.
- Startup creates the counter table and expiry index additively and checks
  readability before listening. `shared/schema.ts` retains the table during
  future Drizzle pushes. No manual schema push or new secret is required.
  The same `resolveDatabaseUrl()` priority is used, with a separate `pg` pool
  capped at **2 connections per worker**, like the existing session store.
  Queries use unnamed statements for provider pooler compatibility.
  Allow CREATE on first start, then SELECT/INSERT/UPDATE/
  DELETE on the counter table; no existing users or credentials are modified.
- Counter queries have a 2-second pool acquisition/connection timeout and a
  2.5-second active-query read timeout (at most 4.5 seconds combined), plus
  a 2-second server statement timeout and a 1.5-second lock timeout. On read
  timeout, the pool removes the client and closes its existing socket; it does
  not open a separate cancellation connection. Idle socket errors are also
  handled without disclosing driver details.
  A failed reservation returns generic **503 LOGIN_UNAVAILABLE** before
  parsing/credential lookup, never an in-memory fallback or unlimited login.
  Failure to release a success also returns 503 and destroys the new session
  instead of issuing an authenticated cookie. Driver errors and IPs are not
  logged. Counters may conservatively retain a slot after timeouts until expiry.
- Expired counters reset atomically on the next request, without waiting for
  cleanup. A worker timer prunes up to 1,000 expired records every minute via the
  expiry index. Cleanup errors are logged generically and do not bypass limits;
  expired rows can accumulate during an outage and are pruned after recovery.
- Credential-change and upload limiters remain **per process** as defense in
  depth, and are not claimed to provide a global allowance.
- Uploads require `requireAdmin` before capacity checking, Multer, buffering,
  signature validation and R2. An Origin rejection also precedes multipart work.
- Accepted image formats: JPEG, PNG, GIF, WebP. SVG, arbitrary MIME and video
  uploads are rejected. ProductForm did not correctly persist a video array;
  this security task does not expand video support.
- Max 10 files, max 8 MiB each, no text fields, max 10 multipart parts. At most two
  active buffered upload requests per process: approximately 160 MiB file-buffer
  ceiling, excluding parser/runtime/request overhead. This is not a total process
  memory guarantee.
- Magic-byte checks compare MIME to JPEG/PNG/GIF/WebP signatures. These are
  signature checks, **not complete image decoding, malware scanning or polyglot
  detection**.
- The whole batch is checked before any R2 write. Object names are UUID-based
  with server-selected extensions; original names never enter object keys.
- R2 failures return generic messages. A failure after an earlier file in a
  batch has uploaded can leave an unreferenced object; no destructive cleanup
  or alternate storage provider is introduced.

## Protected route inventory

All paths are registered through `server/routes.ts`. Globally, session loading
precedes origin protection. Within protected routes `requireAdmin` precedes JSON
parsing, validation and storage. Rate limiters apply where listed.

| Method | Route | Handler | Middleware after global session/origin checks | Reason |
|---|---|---|---|---|
| POST | `/api/products` | `server/routes/product.routes.ts` | requireAdmin → JSON parser | Product create |
| PUT | `/api/products/:id` | same | requireAdmin → JSON parser | Product update |
| DELETE | `/api/products/:id` | same | requireAdmin | Product delete |
| GET | `/api/categories/all` | `server/routes/category.routes.ts` | requireAdmin | Includes inactive categories |
| POST | `/api/categories` | same | requireAdmin → JSON parser | Category create |
| PUT | `/api/categories/:id` | same | requireAdmin → JSON parser | Category update |
| DELETE | `/api/categories/:id` | same | requireAdmin | Category delete |
| POST | `/api/faq` | `server/routes/faq.routes.ts` | requireAdmin → JSON parser | FAQ create |
| PUT | `/api/faq/:id` | same | requireAdmin → JSON parser | FAQ update |
| DELETE | `/api/faq/:id` | same | requireAdmin | FAQ delete |
| PUT | `/api/contacts/:platform` | `server/routes/contact.routes.ts` | requireAdmin → JSON parser | Contact replacement/update |
| PUT | `/api/settings` | `server/routes/settings.routes.ts` | requireAdmin → JSON parser | Site settings update |
| POST | `/api/upload` | `server/routes/upload.routes.ts` | requireAdmin → rate limit → capacity → Multer → signatures | R2 upload |
| POST | `/api/admin/update-credentials` | `server/routes/auth.routes.ts` | requireAdmin → rate limit → JSON parser → current password | Sensitive credential change |
| GET | `/api/admin/session` | same | requireAdmin | Safe current identity |

## Intentionally public routes

| Method | Route | Handler | Reason |
|---|---|---|---|
| POST | `/api/admin/login` | `server/routes/auth.routes.ts` | Origin guard → login rate limit → JSON parser → credentials |
| POST | `/api/admin/logout` | same | Origin-checked; permits repeated anonymous logout |
| GET | `/health/ready` | `server/routes/readiness.routes.ts` | Public readiness status |
| GET | `/products/:id` | `server/routes/product.routes.ts` | Active product share/HTML metadata |
| GET | `/api/products` | same | Active catalog |
| GET | `/api/products/:id` | same | Active product detail |
| GET | `/api/categories` | `server/routes/category.routes.ts` | Active categories |
| GET | `/api/faq` | `server/routes/faq.routes.ts` | Storefront FAQ |
| GET | `/api/contacts` | `server/routes/contact.routes.ts` | Shopper contact links |
| GET | `/api/content` | `server/routes/content.routes.ts` | Public site content |
| GET | `/api/content/:section` | same | Public content section |
| GET | `/api/settings` | `server/routes/settings.routes.ts` | Read-only metadata; defaults in memory if absent |
| GET | `/`, `/index.html` | `server/vite.ts` | SPA shell |
| middleware | Static files, Vite dev resources, SPA fallback | same | Public application resources |

There are no content-mutation endpoints or extra role/admin-management routes.
No blanket authentication requirement is applied to ordinary `/api` reads.

## Client integration

- The login dialog uses credentialed login requests and safe session responses.
- `/admin` mounts a verification boundary first. It does not mount management
  hooks/controls until the current session has been fetched after mount.
  Network/server errors show Retry rather than being mistaken for logout.
- `useAdminSession` checks on mount/focus and every 60 seconds. Protected
  mutations receiving `AUTH_REQUIRED` invalidate the client login immediately.
- Logout calls the server before clearing the TanStack Query cache and navigating
  home. A network/server failure is shown instead of claiming logout.
- Settings reads username from server session data, never browser storage; after
  credential changes it clears form fields and refreshes session data.
- Old browser storage markers are ignored. Harmless preferences are untouched.
- Shared requests and multipart uploads retain `credentials: include`.

## Logging and errors

API logs contain only method, route pattern, status and duration, never request
bodies, response bodies, cookies, session identifiers or credentials. Route
exception logs no longer serialize arbitrary database/R2 errors. The global
error handler returns safe structured messages and does not rethrow after
responding. Production does not return stack traces.

## Verification and limitations

`npm run test:auth` uses Supertest agents, explicit in-memory test sessions and
fully injected fixture storage/R2 functions. It never imports the active DB/R2
implementations. The shared-counter tests start and remove a disposable local
PostgreSQL cluster with Unix sockets only, using `initdb` and `pg_ctl` from the
project's PostgreSQL toolchain. No environment DB URL, existing password, network
database or bucket is used. These tests execute the actual upsert SQL on separate
connections, including concurrent admission, restart persistence, expiry, late
success, successful-login exclusion, pool exhaustion, lock timeouts, and actual
database outages/recovery. A strict child-process test also blocks an active query,
disables new database connections, and verifies timeout returns 503 without a
process crash, credential lookup or authenticated cookie. Injected
outage tests cover safe rejection and success-release failures. The session
schema is tested with an injected statement recorder.

Required validation: `npm run check`, `npm run test:auth`, `npm run test:pwa`,
`npm run build`, and existing/new relevant Playwright tests. Browser auth tests
intercept session/admin API calls so they never need real admin credentials or
perform real writes.

Before publication:

1. Verify the existing secret is configured for production without revealing it.
2. Verify the DB role can provision/access `user_sessions` and `login_attempts`,
   and review connection budgets (existing application pool plus 3 session-pool
   and 2 login-counter connections per process).
3. Verify Replit proxy hop/IP handling and HTTPS cookie behavior on the actual
   published origin. Development tests cannot certify production proxy topology.
4. Sign in with the unchanged real credentials manually; this implementation does
   not request, inspect or test a real password.
5. Confirm reload, logout and session persistence across process/instance restarts.
   Session-store operations are not exercised against a real DB by isolated
   tests; login-counter SQL is exercised only on disposable local PostgreSQL.
6. Verify analytics, R2 imagery and PWA behavior before tightening CSP.

Do not deploy automatically. No production test records or R2 uploads are needed.

## Rollback

Use Replit checkpoints or review the local pre-change Git branch without blindly
discarding unrelated work. Rolling back code can leave `user_sessions` and
`login_attempts` safely in place; do not drop them or other tables automatically. Old signed cookies become
irrelevant to old code. If real credentials have been changed to the new versioned
hash format after rollout, retain its verifier compatibility as described above.
Rolling back restores the earlier authorization vulnerabilities, so prefer a
targeted forward fix instead when practical.
