# DENAVAND backend foundation

The backend runs on Node.js + Express and uses MySQL through the `mysql2` promise driver.

## Requirements

- Node.js 20+
- MySQL 8.0+
- A MySQL database and application user with schema privileges

## Local setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in the MySQL connection values.
3. Create the database and application user in MySQL. Use a dedicated application user; do not use the MySQL root account.
4. If the database host requires TLS, set `DB_SSL=true`. Keep certificate verification enabled in production and set `DB_SSL_CA` to the trusted CA certificate path if the host requires a custom CA.
5. Apply schema migrations: `npm run db:migrate`
6. Import the current prototype catalog into MySQL: `npm run db:seed`
7. Start the API: `npm start`

For local frontend work, run Vite separately with `npm run dev`. The API listens on `PORT` (3000 by default).

## API endpoints

- `GET /api/health` — application and database connectivity check (returns 503 if MySQL is unavailable)
- `GET /api/v1/products` — active products; optional `category` and `limit` query parameters
- `GET /api/v1/products/:id` — one active product
- `GET /api/v1/categories` — active categories
- `GET /api/v1/journal` — published journal entries

Responses use a `{ "data": ... }` envelope except health and error responses.

## Secure admin setup

1. Generate a password hash with `npm run admin:hash-password` (use a unique password with at least 14 characters).
2. Generate `ADMIN_SESSION_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
3. Set `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, and `ADMIN_SESSION_SECRET` in the server environment. Never expose these values to Vite or commit them.
4. If the Node app is behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the exact number of trusted proxy hops (commonly `1`); never enable proxy trust without knowing the hosting topology.
5. Open `/pages/admin.html`. The dashboard requires a server-issued, 30-minute opaque HttpOnly, SameSite=Strict session stored server-side in MySQL. Only a SHA-256 token hash is stored; logout revokes the database session immediately. The production cookie uses the `__Host-` prefix, Secure, Path=/, and no Domain attribute. Admin writes require a CSRF token and are rejected without authentication. Login attempts are rate-limited per client IP. Production responses set HSTS and admin API responses are non-cacheable; the hosting layer must still force HTTPS. Admin login is limited to eight attempts per client IP per 15 minutes; successful authentication clears that IP's failed-login bucket.

### Server-side admin roles and permissions

Set `ADMIN_ROLE` in the server environment. It defaults to `owner`; unknown role names fail closed and prevent admin login.

| Role | Server-enforced permissions |
| --- | --- |
| `owner` | Full admin access |
| `customer_support` | Read/write customer records; read orders |
| `order_manager` | Read customers; read/update orders |

Permissions are checked by Express middleware on every protected API request; hiding dashboard controls is not an authorization boundary. The broad `/api/admin/state` endpoint contains mixed settings and business data, so it is owner-only until narrower resource APIs replace it. Catalog/CMS changes also remain owner-only for the same reason. The current deployment still uses one configured admin credential; separate admin identities and per-user role assignment are not part of this change. Existing signed sessions retain their issued role until their 30-minute expiry.

Admin state is read from and written to MySQL. Products and categories are mirrored to their relational tables; order status updates affect existing database orders. Customer records can be managed through authenticated admin APIs.

## HTTPS and transport security

- Production deployments should set `PUBLIC_ORIGIN` to the canonical public HTTPS origin only (for example, `https://shop.example`; do not include a path). When configured, the application redirects every non-HTTPS request and every non-canonical Host to that fixed origin using HTTP 308. Redirect destinations are never derived from the incoming Host header.
- If `PUBLIC_ORIGIN` is not configured, the application does not issue redirects; the hosting platform/reverse proxy must force HTTPS and serve a valid TLS certificate. Configure this before public launch.
- HSTS (`max-age=31536000`) is emitted only when Express determines the request is HTTPS. Behind TLS termination, set `TRUST_PROXY_HOPS` to the exact trusted proxy count so `req.secure` reflects the trusted forwarded protocol. Never trust arbitrary client-supplied forwarding headers.
- Do not enable `includeSubDomains` or `preload` until every subdomain is confirmed HTTPS-ready. Existing CSP and same-origin API protections remain unchanged; strict script-src enforcement is intentionally not introduced without a frontend compatibility audit.
- Serve the frontend and API from the same HTTPS origin. Configure TLS certificates and HTTP-to-HTTPS enforcement at the hosting edge as well as the application.

## Local development

Run the API on port 3210 and Vite on port 3000 so the Vite `/api` proxy can forward same-origin browser requests to Express. In PowerShell: `$env:PORT=3210; npm run dev:server` in one terminal, then `npm run dev` in another. Set `API_PROXY_TARGET` if the API runs elsewhere. In production, serve the built frontend and API from the same HTTPS origin.

## Customer authentication

- `POST /api/customer/register` creates a customer account using an Iranian mobile number and a password (minimum 12 characters).
- `POST /api/customer/login` authenticates by mobile number and password.
- `GET /api/customer/session` restores the current customer session; `POST /api/customer/logout` revokes it server-side.
- Customer sessions use random opaque tokens stored only as SHA-256 hashes in MySQL, HttpOnly/SameSite=Strict host-only cookies, CSRF tokens, a seven-day absolute expiry, and server-side revocation. Production cookies are Secure; logout revokes the database session immediately.
- `POST /api/customer/orders` creates an authenticated customer order. Send an `Idempotency-Key` header and the session CSRF token; the server re-reads active product prices and stock from MySQL, recalculates discounts and shipping, and ignores/rejects client price fields.
- Order creation is transactional: product rows are locked, stock is reserved atomically, discount usage limits are rechecked under a locked settings row, and item/customer/shipping snapshots are persisted. Repeated submissions with the same customer and idempotency key return the original order.
- New orders start as `pending` / `unpaid`; this does not initiate or confirm payment. A configured server shipping cost/free-shipping threshold is used, with defaults of 145,000 / 3,500,000 toman and a 75,000 toman courier surcharge. Admin order transitions are state-checked; cancellation restores reserved stock once.
- `GET /api/customer/orders` returns only the authenticated customer's orders.
- A newly registered mobile number is **not** considered verified. SMS OTP delivery/verification is not enabled until a provider is selected and configured; do not treat `phone_verified_at` as verified before that flow is implemented.
- Customer passwords are stored as salted scrypt hashes. Registration and login use persistent MySQL-backed counters shared across app instances: login is limited by both client IP and IP+phone, and registration has IP and IP+phone limits. Successful customer login clears only the matching IP+phone failed-login bucket.

## Session and cookie security

- Admin and customer session cookies are opaque random tokens, HttpOnly, SameSite=Strict, host-only, and scoped to Path=/; production cookies additionally require Secure.
- Admin session tokens are stored only as SHA-256 hashes in MySQL, expire after 30 minutes, and are revoked server-side on logout. A previously issued stateless admin cookie is not accepted after this migration; administrators must sign in again once the migration is deployed.
- Customer sessions remain database-backed, use a seven-day absolute expiry, and are revoked server-side on logout. Existing customer sessions are preserved by this migration.
- Session restoration and logout responses are non-cacheable. Logout requires the session's CSRF token.
- The production `__Host-` cookie prefix prevents Domain scoping and requires Secure plus Path=/; do not terminate HTTPS after the application without correctly configuring the trusted proxy and HTTPS forwarding.

## API rate limiting

Sensitive endpoints use fixed-window counters stored in the MySQL `api_rate_limits` table. Keys are HMAC-SHA-256 hashed with the server's `ADMIN_SESSION_SECRET` before storage and counters are updated atomically. Limits are shared across application restarts and multiple Node instances using the same database. Expired rows are cleaned up opportunistically. If the rate-limit store is unavailable, protected requests fail closed rather than bypassing the limit.

Current limits:
- Admin login: 8 attempts per client IP per 15 minutes; successful authentication clears that IP's failed-login bucket.
- Customer login: 8 attempts per IP+phone and 60 per IP per 15 minutes; successful authentication clears the matching IP+phone failed-login bucket.
- Customer registration: 8 attempts per IP+phone and 30 per IP per 15 minutes.
- Customization/bulk requests: 5 per client IP per 10 minutes (preserves the existing allowance).
- Customer order creation: 30 per customer and 60 per client IP per 10 minutes.
- Authenticated media uploads: 120 per client IP per hour. Existing per-file size and image-format checks are unchanged.

Rate-limited responses return HTTP 429 with `Retry-After` and rate-limit headers. Configure `TRUST_PROXY_HOPS` only for the exact trusted reverse-proxy topology; otherwise the server uses the direct client connection address. These request limits do not cap product count, image count, or catalog size.

## Secure media uploads

- Admin product-gallery and trust-badge image uploads use `POST /api/media` with an authenticated admin session, CSRF token, and `application/octet-stream` body.
- The server accepts JPEG, PNG, and WebP input only, with an 8 MiB upload cap and 40-megapixel decode cap. It decodes and re-encodes images as WebP (maximum 2400×2400), stripping source metadata and rejecting SVG, GIF, malformed files, and non-image payloads.
- Media files are stored outside the public frontend build in `private-media` (override with `MEDIA_STORAGE_DIR`); only opaque UUID filenames are used. `GET /api/media/:id` serves the normalized WebP with `nosniff` and restrictive CSP headers.
- Production deployments must provide persistent writable storage for `MEDIA_STORAGE_DIR`, keep it outside the web root, and back it up. Do not mount this directory as a static public folder.
- Existing Base64 data-image values in previously saved product or trust settings are legacy data and are not migrated automatically; convert/re-upload them before deploying the stricter frontend image allowlist.

## Database and media backup / restore

- Create a logical, point-in-time MySQL data snapshot and a copy of normalized private WebP uploads with `npm run db:backup -- ./backups`. The command creates a new timestamped directory containing `manifest.json`, `database.json`, and `private-media/`; files are created with owner-only permissions where supported.
- The backup includes every base table in the configured database, including customer/order records, settings, schema migration records, hashed sessions, rate-limit counters, and security audit events. It does not include database credentials, `.env`, application source, or schema DDL. Keep the matching application release and migration files; run `npm run db:migrate` against the target database before restoring.
- Restore is intentionally destructive: first take a separate current backup, stop storefront/admin writes and uploads, then run `ALLOW_DESTRUCTIVE_RESTORE=true npm run db:restore -- ./backups/denavand-[timestamp]`. PowerShell: `$env:ALLOW_DESTRUCTIVE_RESTORE='true'; npm run db:restore -- .\\backups\\denavand-[timestamp]`. The restore replaces rows in the DENAVAND tables included in the backup; it does not drop tables or change schema. It copies backed-up media over matching filenames but does not delete extra media files already present at the destination.
- The restore command refuses to run without the explicit `ALLOW_DESTRUCTIVE_RESTORE=true` confirmation, validates the manifest/table allowlist and row counts, and uses a database transaction for row replacement. Restore to a clean database with the same migrations for the most predictable recovery.
- Database rows are captured using a MySQL consistent snapshot. The filesystem copy is a separate operation, so pause media uploads and catalog writes for the duration of backup to keep database references and media files aligned. Keep backups outside the web root and outside `MEDIA_STORAGE_DIR`.
- Backups contain sensitive customer, order, and account data. Encrypt them before transfer or off-site storage, restrict access, retain multiple generations, and periodically test restores on an isolated database. Do not commit backups to Git or serve them publicly.
- A successful backup command is not proof of recoverability: perform and record a test restore before launch, and maintain an independent off-site copy. The CI backup/restore smoke test exercises a disposable test row and verifies that the explicit restore guard works.

## Security audit logging and monitoring

- Security-relevant events are written to the MySQL `security_audit_events` table: admin/customer login outcomes, registration, logout, denied admin access, rate limiting, admin data mutations, media uploads, custom requests, and customer order creation outcomes. Each event includes a request correlation ID, fixed route key, HTTP method/status, actor type/role where available, and timestamp.
- `GET /api/admin/security-events?limit=50` exposes the newest events only to an authenticated `owner` role. The limit is 1–100. Responses are `no-store`; the endpoint never returns request bodies, passwords, cookies, CSRF/session tokens, phone numbers, email addresses, or raw IP addresses.
- Client IPs are stored only as HMAC-SHA-256 hashes keyed by `ADMIN_SESSION_SECRET`; no User-Agent or query string is stored. Keep `ADMIN_SESSION_SECRET` stable across app instances and protect it as a credential. Rotating it changes the ability to correlate new IP hashes with older ones but does not affect login sessions beyond existing rotation policy.
- Request responses include an `X-Request-Id` for support correlation. Audit-write failures do not change a completed customer response; they emit a minimal server stderr event containing only the request ID. Monitor server stderr and database availability so audit-storage failures are visible.
- Audit rows are retained until an operator deletes them. Define a retention period appropriate to applicable privacy/legal requirements; for example, review and archive records older than 180 days before deleting them. Restrict direct database access and include the audit table in encrypted backups.
- CI verifies successful and failed admin login events, access control on the event feed, route/query minimization, and keyed IP hashing. This is persistent event logging and an owner-readable feed; it does not send external email/SMS alerts or provide a live SIEM integration.

## Dependency maintenance

- Dependabot checks npm packages and GitHub Actions weekly and opens update pull requests. Review each proposed update rather than auto-merging it.
- Backend CI runs `npm audit --audit-level=high` after installation and fails on high or critical known npm advisories. Review moderate findings as well; use the advisory's fix version and changelog to assess compatibility.
- The repository currently has no committed `package-lock.json`. CI's `npm install` resolves the declared semver ranges at run time, so dependency resolution is not fully reproducible. Before production release, generate and commit a reviewed lockfile, then change CI and deployment installation to `npm ci`. Do not treat the CI-generated transient lockfile as a release lockfile.
- Keep Node.js on a supported LTS release and review Dependabot security PRs promptly. Run the full backend integration suite for every dependency update; never merge automated updates without review.

## Important implementation boundary

This branch adds protected admin APIs and customer authentication. It does not yet implement SMS OTP delivery/verification, full normalized CRUD for every resource, or payment gateway processing. Those remain separate checklist tasks. Never expose `.env` or commit real credentials.


## Storefront data boundary

- Public pages load products, categories, published journal entries, and approved public settings from `GET /api/v1/storefront` before rendering.
- Business data is read from MySQL; browser storage is not used as a fallback for catalog, prices, stock, CMS settings, orders, customers, or customer requests.
- Cart, wishlist, comparison, recently viewed items, search history, and applied coupon selection are temporary tab-session state in `sessionStorage` only. Cart prices and product details are revalidated against the current server catalog whenever the cart is read.
- The only remaining `localStorage` value is the non-sensitive display-theme preference.
- Customization and bulk-order inquiries are submitted to `POST /api/v1/custom-requests`, validated on the server, rate-limited per client IP, and stored in MySQL.
- Checkout now submits real orders to the authenticated server API and reserves inventory. Payment gateway initiation/callback verification, refunds, and payment-status transitions are not implemented; all new orders remain unpaid until the payment integration is completed.
