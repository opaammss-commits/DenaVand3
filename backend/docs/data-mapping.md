# DENAVAND — Frontend to Database Data Mapping

Status: Stage 1 design draft, based on the current \`feature/php-backend-foundation\` frontend source.
Scope: preserve existing features and editor-owned values while replacing browser-only persistence with PHP/MySQL.
Currency: all product, discount, shipping, subtotal and order amounts are integer Iranian Toman.

## 1. Current persistence boundary

\`js/storage.js\` is the central repository abstraction. Its current implementation reads and writes browser \`localStorage\`. The backend integration should replace the persistence implementation behind this boundary or introduce an API-backed adapter; page controllers should not each invent their own database calls.

The current browser keys cover:
- theme mode/configuration; cart; wishlist; compare; recently viewed; search history
- products; categories; journal
- orders; legacy coupons; discount campaigns/settings/applied coupons/usage log
- homepage configuration; site settings; customize-button configuration; custom requests; trust-modal configuration
- global SEO settings; page SEO; redirects; media ALT values
- demo account profile

Theme mode, compare, recently viewed, search history and an anonymous cart may remain browser-local preferences initially. Persistent catalog, orders, users, addresses, discount rules/redemptions, content, SEO and admin settings must become server-authoritative.

## 2. Product catalog

Source: \`data/products.js\`, accessed through \`Store.getProducts()/setProducts()\`.

Observed product fields include:
- identity: \`id\`, \`code\`, \`slug\`, \`title\`
- classification: \`category\`, \`material\`, \`materialLabel\`, \`productType\`
- manually maintained prices: \`price\`, optional \`oldPrice\`, optional \`sizePrices\`
- inventory/visibility: \`stock\`, \`available\`, \`featured\`, \`isNew\`, \`bestSeller\`, \`customizable\`
- presentation: \`masonryRatio\`, \`image\`, \`artPreset\`, \`gallery\`, \`collections\`
- specifications: \`dimensions\`, \`weight\`, \`colors\` (name + hex), \`sizes\`
- content: \`description\`, \`shippingNote\`

Mapping:
- \`id\` -> \`products.public_id\`; \`code\` -> \`products.sku\`; \`category\` -> category public ID lookup.
- \`price\` and \`oldPrice\` -> \`price_toman\` and \`old_price_toman\`. These are manually entered values. Never infer or calculate a price from material, dimensions or cost.
- \`stock\` -> \`stock_quantity\`; \`available\` -> \`is_available\`; feature flags map to their matching columns.
- \`colors\`, \`sizes\`, \`sizePrices\`, \`collections\`, \`lead-time\` and any future editor-owned fields are preserved. Gallery entries map to ordered \`product_media\` rows, retaining image/art type, path/preset, ALT text and order.
- Fields not yet represented as dedicated columns belong in \`extra_attributes_json\` or media metadata until their full UI contract is audited.

Important: the frontend cart stores a selected \`variantKey\`, product ID, title, submitted display price, image, color, size, custom text and quantity. The server must ignore client price/title/discount totals and rebuild prices from the current product and valid manually-priced variant records. If no explicit variant price exists, use the product's manually configured base price, subject to the selected size-price mapping.

## 3. Categories and editorial content

Source: \`data/categories.js\`, \`data/journal.js\`.
- Category \`id\` -> \`categories.public_id\`; \`slug\`, \`name\`, \`description\`, \`image\`, \`layoutClass\`, \`parentId\`, \`order\`, \`filterAttributes\` map to category columns. Parent references must be resolved by public ID.
- Journal article \`id\`, \`slug\`, \`title\`, \`category\`, \`date\`, \`readTime\`, \`image\`, \`excerpt\`, \`content\` map to \`journal_articles\`. Content is currently an array of paragraphs and should be retained as JSON or converted only through a deliberate migration.

## 4. Users and account data

Source: \`js/storage.js\` and \`js/account-page.js\`.
The current account is explicitly a UI demo object; login/register/recovery are not server authentication. Do not migrate demo credentials or treat \`loggedIn\` in localStorage as authentication.

- Create real \`users\` records with server-generated IDs and PHP \`password_hash()\` hashes.
- Login must be verified server-side; never store plaintext passwords or trusted auth state in localStorage. Store only hashed password-reset tokens and use the login-attempt ledger for throttling; never store raw reset tokens or raw IPs there.
- Addresses map to \`user_addresses\`, preserving title, province, city, address, postal code and default status.
- Email and phone may be nullable individually, but at least one verified login identifier must be enforced by application validation.

## 5. Orders and checkout

Source: \`js/checkout-page.js\`, \`js/cart.js\`, \`data/admin-demo.js\`.
The current checkout creates a local draft order and explicitly does not complete a real bank payment. Its order record contains:
\`id\`, customer name/ID/email/phone, city, province, address, postal code, note, Jalali date label, item count, subtotal, discount amount, shipping cost, total, applied discounts, status/status key, and item snapshots (product ID, title, quantity, unit price, line discount).

Mapping:
- Order header -> \`orders\`; line snapshots -> \`order_items\`.
- Keep snapshots even if a product is later renamed, edited or deleted.
- Link a logged-in customer by \`user_id\`, but allow guest checkout with NULL user ID.
- Create order, items, discount redemption rows and campaign usage updates in one database transaction.
- Recalculate all line prices, shipping and discounts on the server from product, variant, settings and campaign data. Never trust client-submitted totals.
- Payment state remains unpaid/pending until a real gateway callback is verified server-side. Do not mark an order paid because the browser returns to a success URL.

Demo order records in \`DEMO_ORDERS\` are seed/sample UI data, not verified customer transactions; do not import them as real orders.

## 6. Discount engine

Source: \`js/discount-engine.js\`, \`data/admin-demo.js\`, \`js/storage.js\`.
Preserve campaign fields: ID, title, description, coupon/automatic application, percent/fixed type, value, max discount, store/product/category scope, active state, stackability, priority, minimum order and quantity, schedule, global/per-customer limits, first-purchase restriction, eligible/excluded product IDs, eligible categories/customers, aggregate counters and nested coupon records.

Mapping:
- Campaign rules -> \`discount_campaigns\`; nested coupon codes -> \`discount_coupons\`.
- Each successful redemption -> \`discount_redemptions\` tied to the order and campaign.
- Keep global stacking settings in \`site_settings\`.
- Validate and redeem inside the same transaction as order creation to prevent race conditions and usage-cap bypass.
- Existing \`discount_usage_log\` shape must be fully audited before importing historic entries; the normalized redemption table is the authoritative future ledger.

## 7. Site configuration and theme

Source: \`js/storage.js\`, \`data/admin-demo.js\`, \`data/theme-defaults.js\`.
Use \`site_settings\` keyed JSON records for settings that are structured and editor-owned:
- global site/contact/shipping/currency settings
- homepage hero, promo banner and section visibility/order
- trust modal items and links
- customize-button visual tokens
- dark/light/dim theme configuration
- discount engine stacking settings
- any admin-managed configuration not yet fully normalized

Theme selection can remain a browser preference; the actual editable theme token sets must be shared server-side.

## 8. SEO

Source: \`js/seo-engine.js\`, \`js/storage.js\`.
- Global SEO settings (site title/URL, canonical base, robots defaults/text, locale/language, organization identity/logo, verification IDs) -> a \`site_settings\` JSON record.
- Static/custom page SEO records and product/category/article SEO -> \`seo_metadata\`, keyed by entity type and public ID. Preserve title, description, slug, focus keyword, keywords, canonical, robots index/follow, Open Graph title/description/image, publish state and additional fields.
- Redirect rules -> \`seo_redirects\`; media ALT overrides -> \`media_alt_texts\`.
- SEO remains rule-based/manual. No AI service or generated AI metadata is required.

## 9. Customization requests and media

- Customer customization submissions -> \`custom_requests\`, preserving the complete submitted form payload as JSON until every field is mapped.
- Product gallery media -> \`product_media\`; general media library file records may require a separate table after the complete media editor contract is inspected. Files themselves must live in controlled server storage, not inside MySQL blobs.
- Validate file type, size, image dimensions and authorization on upload; generate safe server-side names.

## 10. Administrator bootstrap and credentials

The public repository must not contain a production administrator username/password, password hash paired with a known credential, or a deployable SQL dump containing the real admin account. The final standalone `database.sql` is assembled separately for the owner and contains one generated admin username plus a PHP-compatible `password_hash()` hash. The matching plaintext password is disclosed only in the final private handoff, never in GitHub or `INSTALL.md`. The admin account is inserted by SQL import; no installer, setup token, public admin-registration route or setup wizard is allowed. A `username` column is required for this contract.

## 11. Not yet fully mapped

Before implementing imports or endpoints, inspect the complete UI contracts for:
- all product editor fields, optional per-size pricing and inventory adjustments
- all category editor fields and deletion/re-parenting behavior
- complete checkout shipping-method and payment-method values
- custom-request form payload and admin workflow
- page editor's exact block schema and media-library metadata
- media library records and upload metadata
- all theme token fields and homepage section types
- exact SEO product/category metadata storage
- any production-time or reporting fields currently derived from local data

Do not drop an unmapped field. Preserve it in a JSON payload until a dedicated relational mapping is confirmed.


## Server-owned values
- Order totals, discounts, campaign redemptions, payment state, inventory and audit events are owned by MySQL/PHP. Browser-provided unit prices and payment outcomes are never trusted.
- Catalog sync is an explicit admin action. It updates product descriptive/catalog fields and settings while preserving database inventory and discount usage counters on existing records.
- Storefront bootstrap reads products, categories, journal entries and public site configuration from the API after database sync; local defaults remain a fallback if the database is not configured.
