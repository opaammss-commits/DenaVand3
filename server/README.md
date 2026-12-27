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

## Important implementation boundary

This commit establishes the server, database pool, initial relational schema, migration runner, catalog seed command, and read-only catalog API. It does **not** yet connect the existing storefront/admin UI to these endpoints, implement customer/admin authentication, or accept orders/payments. Those remain separate checklist tasks. Never expose `.env` or commit real credentials.
