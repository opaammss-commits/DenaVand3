# DENAVAND — Initial PHP API Contract

Status: Stage 1 proposal only. These routes describe the intended PHP/MySQL boundary; they are not implemented yet.
Base path: \`/api/v1\`. All responses use UTF-8 JSON. Amounts are integer Toman. IDs exposed to the browser are public IDs, never sequential database primary keys.

## Response envelope

Success:
\`\`\`json
{ "success": true, "data": {}, "meta": {} }
\`\`\`

Error:
\`\`\`json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "اطلاعات ارسالی معتبر نیست.",
    "fields": {}
  }
}
\`\`\`

Use appropriate HTTP status codes (200/201/204, 400, 401, 403, 404, 409, 422, 429, 500). Never expose SQL, stack traces, filesystem paths, secrets or internal exception messages.

## Public catalog and content

| Method | Route | Purpose |
|---|---|---|
| GET | \`/products\` | Published products; pagination, category, search and sort filters |
| GET | \`/products/{slug-or-id}\` | One published product including gallery, colors, sizes and manually entered prices |
| GET | \`/categories\` | Active categories in configured order |
| GET | \`/categories/{slug-or-id}\` | Category details and published product listing |
| GET | \`/journal\` | Published journal articles |
| GET | \`/journal/{slug}\` | One published article |
| GET | \`/pages/{slug}\` | Published CMS/SEO page data where supported |

Public catalog responses must omit private admin-only fields. The server is the authority for product price, availability and stock.

## Authentication and account

| Method | Route | Purpose |
|---|---|---|
| POST | \`/auth/register\` | Create customer account with validated identifiers and password hash |
| POST | \`/auth/login\` | Verify credentials and issue secure session |
| POST | \`/auth/logout\` | Revoke session |
| POST | \`/auth/forgot-password\` | Start rate-limited recovery flow without account enumeration |
| POST | \`/auth/reset-password\` | Consume one-time reset token |
| GET | \`/account\` | Current authenticated customer |
| PATCH | \`/account\` | Update profile |
| GET/POST | \`/account/addresses\` | List/create address |
| PATCH/DELETE | \`/account/addresses/{id}\` | Update/delete own address |
| GET | \`/account/orders\` | Current customer's orders only |
| GET | \`/account/orders/{publicId}\` | Own order details only |
| GET/POST/DELETE | \`/account/wishlist\` | Persistent wishlist for signed-in customer |

Use PHP sessions with secure, HttpOnly, SameSite cookies over HTTPS. Apply CSRF protection to state-changing cookie-authenticated requests. Login, registration and recovery require throttling. Admin authorization must be role-checked on every request; hiding admin UI is not access control.

## Cart, discount validation and checkout

| Method | Route | Purpose |
|---|---|---|
| POST | \`/discounts/validate\` | Validate supplied coupon codes against server-side cart/catalog/customer state |
| POST | \`/checkout/quote\` | Recompute line prices, eligible discounts, shipping and total |
| POST | \`/orders\` | Validate and create unpaid order atomically |
| GET | \`/orders/{publicId}/status\` | Return limited order/payment status using an authorized session or signed lookup token |

Checkout request may include product public IDs, variant selections, quantities, customization text, coupon codes, shipping method and delivery address. It must not be trusted for unit prices, discounts, subtotal, shipping amount or final total.

Order creation must:
1. Validate product publication, availability, stock and selected options.
2. Resolve manually configured product/variant prices from MySQL.
3. Re-run discount rules and usage limits on the server.
4. Calculate shipping from server settings and the selected shipping method.
5. Insert order, item snapshots, discount redemptions and usage-counter changes in one transaction.
6. Decrement/reserve inventory according to an explicitly chosen order/payment policy.
7. Return an unpaid/pending order until payment is verified.

No payment provider is connected by this contract. A gateway integration is a separate stage; callbacks must be signature/authority verified server-side and idempotent.

## Admin API

Every route below requires an authenticated active admin session and CSRF validation.

| Method | Route | Purpose |
|---|---|---|
| GET/POST | \`/admin/products\` | List/create products |
| GET/PATCH/DELETE | \`/admin/products/{id}\` | Read/update/archive products |
| GET/POST | \`/admin/categories\` | List/create categories |
| PATCH/DELETE | \`/admin/categories/{id}\` | Update/delete with dependency checks |
| GET/PATCH | \`/admin/orders\` and \`/admin/orders/{id}\` | Manage order data and status |
| GET/POST/PATCH | \`/admin/discount-campaigns\` | Campaign and coupon management |
| GET/PATCH | \`/admin/settings\` | Shared site, shipping and theme settings |
| GET/PATCH | \`/admin/homepage\` | Homepage content and section configuration |
| GET/PATCH | \`/admin/seo\` | Global/page SEO settings, redirects and media ALT |
| GET/POST/PATCH/DELETE | \`/admin/journal\` | Editorial content management |
| GET/PATCH | \`/admin/custom-requests\` | Customization request workflow |
| POST | \`/admin/media\` | Authorized media upload |
| GET | \`/admin/reports\` | Reports based only on persisted non-demo orders |
| GET | \`/admin/audit-logs\` | Read-only admin activity history |
| GET | \`/admin/orders\` | Paginated admin order list with item snapshots; optional status filter |
| GET | \`/admin/customers\` | Paginated customer list with search and paid-order aggregates |

The current dashboard contains more than these initial resource groups. Before wiring the UI, enumerate every admin action and add any missing route; do not remove or silently disable an existing dashboard section.

## Security and operational requirements

- PDO prepared statements; no interpolated SQL.
- Passwords: \`password_hash()\` / \`password_verify()\`; never plaintext.
- Secure session cookie: Secure, HttpOnly, SameSite; rotate session ID after login/privilege change.
- CSRF token for cookie-authenticated mutations; strict CORS allowlist if cross-origin is unavoidable.
- Validate all inputs server-side; escape output in HTML contexts.
- Authorization checks at resource level; customers can access only their own addresses/orders.
- Rate-limit authentication, recovery, coupon validation and public form submissions.
- Uploads: allowlist MIME/extensions, verify actual file content, random filenames, size limits, no executable upload directory.
- Keep secrets in server environment/config outside public web root. Never commit production credentials.
- Log security-relevant admin changes without logging passwords, session IDs or payment secrets.
- Use database transactions for order and discount redemption consistency.
- Return generic public errors; detailed exceptions only in protected server logs.

## Implementation boundary

The current frontend is a static/Vite-built site with a central localStorage repository. The first integration should preserve current page markup and feature behavior while replacing repository calls with API-backed methods. Do not rewrite the frontend framework or redesign pages as part of this backend foundation.


## Order creation and guest CSRF
- `GET /auth/csrf`: creates/returns a session CSRF token for guest checkout.
- `POST /orders`: validates recipient, delivery, payment method, product publication/availability, current database price, variant price and stock inside a transaction; writes order and immutable item snapshots; decrements stock atomically.
- New orders are always `pending_payment` / `unpaid`. No payment transaction is marked verified and no payment success is simulated.
- Campaign and coupon rules are evaluated from MySQL inside the order transaction. Usage caps, customer limits, first-purchase eligibility, date windows, product/category scope, stacking settings and coupon activity are checked server-side; redemptions and counters are written once per order. The endpoint compares both displayed subtotal and discount with server calculations to prevent silently charging a different amount.
- Gateway integration remains disabled until merchant credentials and provider configuration are supplied.


## Protected catalog synchronization
- `POST /admin/catalog/sync`: manager-only, CSRF-protected transactional upsert for catalog categories/products/media, journal articles, discount campaigns/coupons, and core site configuration. It records an admin audit event and does not delete database records absent from the browser payload.
- The admin top bar exposes an explicit synchronization action. Local admin editing remains backward-compatible; data is copied to MySQL when the manager invokes this action.


## Inventory, media and customization endpoints
- `PATCH /admin/products/{publicId}/inventory`: manager-only, CSRF-protected inventory update; writes an audit log. Bulk catalog sync preserves server-owned stock and discount usage counters so it cannot silently restore stock after an order.
- `POST /custom-requests`: guest/customer customization inquiry; validates contact data and product identity and stores the request in MySQL.
- `GET /admin/custom-requests` and `DELETE /admin/custom-requests/{publicId}`: protected request inbox and audited deletion.
- `GET /admin/media`, `POST /admin/media/upload`, `DELETE /admin/media/{publicId}`: protected media library; upload accepts JPEG/PNG/WebP/GIF up to 8 MB, verifies MIME and image dimensions, uses random filenames, and stores files under the non-executable uploads directory.


## Public discount catalog
- `GET /discounts` returns active public campaign rules, currently active coupon codes, and discount display settings. Customer allowlists are intentionally not exposed; the order transaction independently validates customer eligibility and all usage limits against MySQL.


## Inventory reservation lifecycle
- New unpaid orders reserve available stock for 24 hours using server-side inventory reservation timestamps.
- Expired unpaid reservations are released transactionally when the order list is opened or a new order is submitted. The same restoration runs when an administrator cancels an unpaid pending order.
- Payment-confirmed orders are not auto-released. The gateway callback must mark payment only after provider verification.
