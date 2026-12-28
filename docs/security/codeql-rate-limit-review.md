# CodeQL rate-limiting alert review

## Scope and result

The CodeQL run at assessment commit `7d35c2602aa50c067c152e4e52f90f33f8707575` reported 51 instances of `js/missing-rate-limiting`. The SARIF contains no other rule IDs. A subsequent run on the same HEAD (Security scanning run `52381855506`) completed successfully; successful execution does not mean the 51 findings were cleared.

This is a manual review record, not a suppression or a claim that CodeQL has been taught to recognize the custom middleware. The alerts must remain visible until the analyzer can verify the middleware or the rule is independently re-evaluated.

## Why these 51 results are currently classified as analyzer false positives

For each of the 51 SARIF results, the primary location is in one of the route/auth modules listed below. The SARIF `relatedLocations` consistently identify database operations inside `server/middleware/rate-limit.js` (the limiter's own counter transaction: bucket insert/update, locked counter read, and periodic cleanup). The custom limiter itself therefore performs database access, which the generic query interprets as an unprotected database access in the enclosing route handler.

The limiter is not a no-op: `createRateLimiter` hashes client keys with HMAC, atomically increments a per-window counter in MySQL, returns HTTP 429 after the configured threshold, and sends `Retry-After` and rate-limit headers. If the limiter cannot access its backing store, it passes the error to Express rather than allowing the request through.

## Reviewed alert distribution and protection

| Module | Alerts | Rate-limit coverage reviewed |
|---|---:|---|
| `server/auth/admin-auth.js` | 5 | Session read, login and logout have dedicated IP limiters before authentication/session database work. |
| `server/auth/customer-auth.js` | 9 | Registration and login have IP and IP+phone limits; session read and logout have dedicated IP limits before session/customer database work. |
| `server/routes/catalog.js` | 5 | Router-wide public catalog limiter is installed before catalog handlers. |
| `server/routes/health.js` | 2 | Health endpoint has a dedicated read limiter. |
| `server/routes/admin-crud.js` | 10 | Customer/order read and write handlers use read/write limiters before database operations; admin authorization remains enforced. |
| `server/routes/security-events.js` | 2 | Security-event read limiter precedes admin authorization and database reads. |
| `server/routes/media.js` | 4 | Upload limiter precedes admin authentication; media read limiter precedes file access. |
| `server/routes/admin.js` | 3 | Admin state read/write limiters precede admin authorization and database access. |
| `server/routes/storefront.js` | 4 | Public storefront read and custom-request submission have dedicated limiters before data access. |
| `server/routes/customer-orders.js` | 7 | Order creation has an IP-only pre-authentication limiter, then an authenticated IP/customer limiter; order reads are limited before authentication and database access. |

## CI evidence

The Backend foundation CI workflow runs these relevant smoke tests against a disposable MySQL 8.4 service:

- `server/scripts/rate-limit-smoke.js`: exercises the configured media upload, custom-request, admin-login and customer-login thresholds and verifies 429 / `Retry-After`.
- `server/scripts/media-upload-smoke.js`: verifies unauthenticated upload rejection, CSRF, content-type and size checks, raster normalization, safe media serving and a traversal attempt.
- `server/scripts/customer-auth-smoke.js`, `server/scripts/admin-crud-smoke.js`, and `server/scripts/access-control-smoke.js`: exercise authentication, CRUD and role-based access.
- The workflow also runs API/MySQL integration, security-header, backup/restore and audit smoke tests.

These tests are executed in the `Verify API and MySQL integration` step of `.github/workflows/backend-ci.yml`. A passing CI run is required after every change. On HEAD `7d35c2602aa50c067c152e4e52f90f33f8707575`, Backend foundation CI run `52381855541` completed successfully, including all smoke scripts listed above. Security scanning run `52381855506` also completed successfully (CodeQL and Gitleaks jobs).

## Release gate

Do not add `// codeql[...]` suppressions, disable the query, or hide these alerts to make the count zero. Keep the 51 findings visible and retain this evidence until a CodeQL-supported middleware pattern or a reviewed custom query model can verify the protections. Re-run CodeQL after any change to the limiter or route middleware order.
