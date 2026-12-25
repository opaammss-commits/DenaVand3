#!/usr/bin/env bash
set -euo pipefail
set -x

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

printf '%s\n' '<?php require __DIR__ . "/api/index.php";' > router.php
php -S 127.0.0.1:8080 -t "$PWD" "$PWD/router.php" >/tmp/denavand-api.log 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

for attempt in $(seq 1 30); do
  if curl -sS http://127.0.0.1:8080/api/health >/tmp/health.json 2>/dev/null; then break; fi
  sleep 1
done
if ! grep -q '"success":true' /tmp/health.json 2>/dev/null; then cat /tmp/denavand-api.log; exit 1; fi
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
ADMIN_HASH=$(php -r 'echo password_hash("CI-Test-Admin-Password-Only", PASSWORD_DEFAULT);')
mysql --host=127.0.0.1 --user=root denavand_test -e "INSERT INTO users (public_id,role,username,full_name,email,phone,password_hash,is_active) VALUES ('11111111-1111-4111-8111-111111111111','admin','ci-admin','CI Admin','ci-admin@example.com','09120000000','$ADMIN_HASH',1)"

curl -fsS -b /tmp/denavand-cookies -c /tmp/denavand-cookies -H "Content-Type: application/json" -d '{"identifier":"ci-admin","password":"CI-Test-Admin-Password-Only"}' http://127.0.0.1:8080/api/auth/login >/tmp/admin-login.json
ADMIN_CSRF=$(jq -r '.data.csrfToken' /tmp/admin-login.json)
ORDER_ID=$(jq -r '.data.orderId' /tmp/order.json)
mysql --host=127.0.0.1 --user=root denavand_test -e "UPDATE orders SET inventory_reserved_until=DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE public_id='$ORDER_ID'"
curl -fsS -b /tmp/denavand-cookies http://127.0.0.1:8080/api/admin/orders >/tmp/admin-orders.json
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT stock_quantity FROM products WHERE public_id="test-product"')" = "5"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT status FROM orders WHERE public_id="'$ORDER_ID'"')" = "cancelled"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT COUNT(*) FROM orders WHERE public_id="'$ORDER_ID'" AND inventory_released_at IS NOT NULL')" = "1"

printf '%s' 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf5kAAAAASUVORK5CYII=' | base64 -d >/tmp/denavand-pixel.png
MEDIA_STATUS=$(curl -sS -o /tmp/media-upload.json -w '%{http_code}' -b /tmp/denavand-cookies -H "X-CSRF-Token: $ADMIN_CSRF" -F "file=@/tmp/denavand-pixel.png;type=image/png" -F "altText=CI media upload" http://127.0.0.1:8080/api/admin/media/upload)
test "$MEDIA_STATUS" = "201"
MEDIA_ID=$(jq -r '.data.id' /tmp/media-upload.json)
MEDIA_PATH=$(jq -r '.data.path' /tmp/media-upload.json)
test -f ".${MEDIA_PATH}"
DELETE_MEDIA_STATUS=$(curl -sS -o /tmp/media-delete.json -w '%{http_code}' -X DELETE -b /tmp/denavand-cookies -H "X-CSRF-Token: $ADMIN_CSRF" "http://127.0.0.1:8080/api/admin/media/${MEDIA_ID}")
test "$DELETE_MEDIA_STATUS" = "200"
test ! -f ".${MEDIA_PATH}"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT COUNT(*) FROM media_files')" = "0"

SYNC_PAYLOAD='{"categories":[{"id":"ci-category","slug":"ci-category","name":"CI Category","order":1,"active":true}],"products":[{"id":"ci-product","code":"CI-001","slug":"ci-product","title":"CI Product","category":"ci-category","price":150000,"stock":4,"available":true,"featured":false,"isNew":false,"bestSeller":false,"customizable":false,"readyToShip":true,"shippingDays":0,"colors":[],"sizes":[],"sizePrices":{},"collections":[],"gallery":[],"status":"published"}],"journal":[{"id":"ci-article","slug":"ci-article","title":"CI Article","content":[],"order":1}],"campaigns":[{"id":"ci-campaign","title":"CI Campaign","application":"coupon","type":"percent","value":10,"scope":"store","active":true,"stackable":false,"priority":10,"minOrderAmount":0,"minQuantity":1,"maxTotalUsage":10,"maxUsagePerCustomer":1,"coupons":[{"code":"CI10","active":true,"maxUsage":10,"usedCount":0}]}],"siteSettings":{"shippingCost":145000,"freeShippingThreshold":3500000},"discountSettings":{"allowStacking":false,"maxStackedDiscounts":2,"stackMode":"sequential","preventAlreadyDiscounted":true},"homepageConfig":{},"themeConfig":{},"seoSettings":{},"seoPages":{},"seoRedirects":[],"trustModal":{},"customizeButton":{}}'
SYNC_STATUS=$(curl -sS -o /tmp/catalog-sync.json -w '%{http_code}' -b /tmp/denavand-cookies -H "Content-Type: application/json" -H "X-CSRF-Token: $ADMIN_CSRF" -d "$SYNC_PAYLOAD" http://127.0.0.1:8080/api/admin/catalog/sync)
if [ "$SYNC_STATUS" != "200" ]; then cat /tmp/catalog-sync.json; cat /tmp/denavand-api.log; exit 1; fi
jq -e '.success == true and .data.products == 1 and .data.categories == 1 and .data.campaigns == 1' /tmp/catalog-sync.json >/dev/null
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT COUNT(*) FROM products WHERE public_id="ci-product"')" = "1"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT COUNT(*) FROM discount_coupons WHERE code="CI10"')" = "1"

PUBLIC_DISCOUNTS=$(curl -fsS http://127.0.0.1:8080/api/discounts)
printf '%s' "$PUBLIC_DISCOUNTS" | jq -e '.data.campaigns | any(.[]; .id == "ci-campaign" and (.coupons | any(.[]; .code == "CI10")))' >/dev/null
echo "Catalog sync smoke test passed: admin authorization, product/category upsert, campaign and coupon persistence verified."
INVENTORY_STATUS=$(curl -sS -o /tmp/inventory.json -w '%{http_code}' -X PATCH -b /tmp/denavand-cookies -H "Content-Type: application/json" -H "X-CSRF-Token: $ADMIN_CSRF" -d '{"stock":5,"available":true}' http://127.0.0.1:8080/api/admin/products/ci-product/inventory)
test "$INVENTORY_STATUS" = "200"
jq -e '.success == true and .data.stock == 5' /tmp/inventory.json >/dev/null
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT stock_quantity FROM products WHERE public_id="ci-product"')" = "5"

COUPON_ORDER='{"items":[{"id":"ci-product","qty":1,"color":"استاندارد","size":"استاندارد","customText":""}],"customer":{"name":"آزمایش تخفیف","phone":"09123456789","email":"test@example.com","province":"تهران","city":"تهران","address":"خیابان آزمایش، پلاک ۱۰، واحد ۲","postalCode":"1234567890","note":""},"shippingMethod":"post","paymentMethod":"gateway-zarinpal","couponCodes":["CI10"],"expectedSubtotal":150000,"expectedDiscount":15000}'
COUPON_STATUS=$(curl -sS -o /tmp/coupon-order.json -w '%{http_code}' -b /tmp/denavand-cookies -H "Content-Type: application/json" -H "X-CSRF-Token: $ADMIN_CSRF" -d "$COUPON_ORDER" http://127.0.0.1:8080/api/orders)
test "$COUPON_STATUS" = "201"
jq -e '.success == true and .data.discount == 15000 and .data.total == 280000 and .data.paymentStatus == "unpaid"' /tmp/coupon-order.json >/dev/null
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT used_count FROM discount_campaigns WHERE public_id="ci-campaign"')" = "1"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT used_count FROM discount_coupons WHERE code="CI10"')" = "1"
test "$(mysql --host=127.0.0.1 --user=root --batch --skip-column-names denavand_test -e 'SELECT line_discount_toman FROM order_items oi INNER JOIN orders o ON o.id=oi.order_id WHERE o.public_id=(SELECT public_id FROM orders ORDER BY id DESC LIMIT 1)')" = "15000"

echo "Server discount smoke test passed: coupon validation, line allocation and one-time redemption counters verified."


