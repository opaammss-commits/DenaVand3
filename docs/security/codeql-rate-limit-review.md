# CodeQL rate-limiting remediation

## Result

The original CodeQL scan reported 51 instances of `js/missing-rate-limiting`. The current scan reports **zero results**.

- Security scanning run: `52384311574`
- Scanned commit: `f15f38deb4eaf4180ca7f7f6b547031f70497177`
- CodeQL analysis: successful
- Uploaded SARIF: 0 results, 0 rule IDs
- Gitleaks repository/history scan: successful
- Backend foundation CI run: `52384311565`, successful

No CodeQL alerts were suppressed, dismissed manually, or hidden by disabling the query.

## Remediation

The route modules now instantiate `rateLimit()` from `express-rate-limit` directly and pass the resulting middleware directly into Express route chains. This uses the middleware pattern CodeQL models natively, instead of relying on an opaque custom middleware factory.

The limiter still uses a custom MySQL store backed by the existing `api_rate_limits` table:

- HMAC-SHA256 bucket keys; raw IP addresses, phone numbers and customer identifiers are not persisted.
- Atomic MySQL transactions and row locking preserve shared counters across app instances.
- Fixed, aligned request windows and the configured thresholds are retained.
- Store failures fail closed through Express error handling.
- HTTP 429 responses retain the configured error codes, standard and legacy rate-limit headers, and `Retry-After`.
- Successful admin/customer authentication resets the corresponding failed-login bucket.
- Separate IP, IP+phone and authenticated-customer limits remain in place. The customer-specific order-read limit now runs after customer authentication.

## Regression evidence

Backend foundation CI run `52384311565` passed all steps on the scanned code commit, including:

- `npm install` and `npm audit`
- MySQL migrations and seed
- production build and JavaScript syntax checks
- API/MySQL integration and all backend smoke tests
- Rate-limit smoke tests for media uploads, custom requests, admin login, customer login and `Retry-After`
- Authentication, RBAC, media, transport-security, audit and backup/restore tests

## Release boundary

The remediation remains on `feature/vulnerability-assessment` in PR #16. The PR is still open and draft. No merge or change to `main` was performed. A separate authorized staging penetration test remains a production release gate.
