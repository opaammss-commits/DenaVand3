#!/usr/bin/env bash
set -euo pipefail

cat > config.php <<'PHP'
<?php
declare(strict_types=1);
define('DB_HOST', '127.0.0.1');
define('DB_NAME', 'denavand_test');
define('DB_USER', 'root');
define('DB_PASS', 'root');
define('DB_CHARSET', 'utf8mb4');
define('APP_ENV', 'testing');
define('APP_TIMEZONE', 'Asia/Tehran');
define('APP_BASE_PATH', '');
date_default_timezone_set(APP_TIMEZONE);
PHP

export MYSQL_PWD=root
mysql --host=127.0.0.1 --user=root denavand_test <<'SQL'
INSERT INTO products
(public_id,slug,title,price_toman,stock_quantity,is_available,status)
VALUES ('test-product','test-product','Test product',100000,5,1,'published');
INSERT INTO site_settings (setting_key,setting_value_json)
VALUES ('site_settings', JSON_OBJECT('shippingCost',145000,'freeShippingThreshold',3500000));
SQL

php -S 127.0.0.1:8080 api/index.php >/tmp/denavand-api.log 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8080/api/health >/tmp/health.json; then break; fi
  sleep 1
done
grep -q '"success":true' /tmp/health.json

curl -fsS -c /tmp/denavand-cookies http://127.0.0.1:8080/api/auth/csrf >/tmp/csrf.json
CSRF_TOKEN=$(jq -r '.data.csrfToken' /tmp/csrf.json)
test -n "$CSRF_TOKEN"
PAYLOAD='{"items":[{"id":"test-product","qty":2,"color":"استاندارد","size":"استاندارد","customText":""}],"customer":{"name":"آزمایش کاربر","phone":"09123456789","email":"test@example.com","province":"تهران","city":"تهران","address":"خیابان آزمایش، پلاک ۱۰، واحد ۲","postalCode":"1234567890","note":""},"shippingMethod":"post","paymentMethod":"gateway-zarinpal","couponCodes":[],"expectedSubtotal":200000,"expectedDiscount":0}'

BAD_PAYLOAD=$(printf '%s' "$PAYLOAD" | sed 's/"expectedSubtotal":200000/"expectedSubtotal":1/')
BAD_STATUS=$(curl -sS -o /tmp/bad-order.json -w '%{http_code}' -b /tmp/denavand-cookies -H "Content-Type: application/json" -H "X-CSRF-Token: $CSRF_TOKEN" -d "$BAD_PAYLOAD" http://127.0.0.1:8080/api/orders)
test "$BAD_STATUS" = "409"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT COUNT(*) FROM orders')" = "0"

ORDER_STATUS=$(curl -sS -o /tmp/order.json -w '%{http_code}' -b /tmp/denavand-cookies -H "Content-Type: application/json" -H "X-CSRF-Token: $CSRF_TOKEN" -d "$PAYLOAD" http://127.0.0.1:8080/api/orders)
test "$ORDER_STATUS" = "201"
jq -e '.success == true and .data.paymentStatus == "unpaid" and .data.status == "pending_payment" and .data.total == 345000' /tmp/order.json >/dev/null
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT stock_quantity FROM products WHERE public_id="test-product"')" = "3"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT COUNT(*) FROM order_items')" = "1"

echo "Order API smoke test passed: tampered subtotal rejected, order persisted, stock decremented, payment remains unpaid."
