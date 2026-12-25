<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

ini_set('display_errors', '0');
ini_set('log_errors', '1');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
session_name('denavand_session');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => $isHttps,
    'httponly' => true,
    'samesite' => 'Lax',
]);
ini_set('session.use_strict_mode', '1');
session_start();

function api_response(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function api_ok(mixed $data, int $status = 200, array $meta = []): never
{
    api_response($status, ['success' => true, 'data' => $data, 'meta' => $meta]);
}
function api_error(int $status, string $code, string $message, array $fields = []): never
{
    api_response($status, ['success' => false, 'error' => ['code' => $code, 'message' => $message, 'fields' => (object)$fields]]);
}
function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    if (DB_NAME === 'YOUR_DATABASE_NAME' || DB_USER === 'YOUR_DATABASE_USERNAME') {
        api_error(503, 'DATABASE_NOT_CONFIGURED', 'اتصال پایگاه داده هنوز در config.php تنظیم نشده است.');
    }
    $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=' . DB_CHARSET;
    try {
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+03:30'");
    } catch (Throwable $e) {
        error_log('[DENAVAND DB] ' . $e->getMessage());
        api_error(503, 'DATABASE_UNAVAILABLE', 'در حال حاضر ارتباط با پایگاه داده برقرار نیست.');
    }
    return $pdo;
}
function product_payload(array $row): array
{
    foreach (['colors_json','sizes_json','size_prices_json','collections_json','extra_attributes_json','lead_time_json'] as $field) {
        if (isset($row[$field]) && is_string($row[$field])) {
            $decoded = json_decode($row[$field], true);
            if (json_last_error() === JSON_ERROR_NONE) $row[$field] = $decoded;
        }
    }
    return [
        'id' => $row['public_id'], 'code' => $row['sku'], 'slug' => $row['slug'], 'title' => $row['title'],
        'category' => $row['category_public_id'] ?? null, 'material' => $row['material_code'],
        'materialLabel' => $row['material_label'], 'productType' => $row['product_type'],
        'price' => (int)$row['price_toman'], 'oldPrice' => $row['old_price_toman'] === null ? null : (int)$row['old_price_toman'],
        'stock' => (int)$row['stock_quantity'], 'available' => (bool)$row['is_available'],
        'featured' => (bool)$row['is_featured'], 'isNew' => (bool)$row['is_new'], 'bestSeller' => (bool)$row['is_best_seller'],
        'customizable' => (bool)$row['is_customizable'], 'readyToShip' => (bool)$row['ready_to_ship'],
        'shippingDays' => (int)$row['shipping_days'], 'masonryRatio' => $row['masonry_ratio'],
        'image' => $row['image_path'], 'dimensions' => $row['dimensions'], 'weight' => $row['weight_label'],
        'colors' => $row['colors_json'] ?? [], 'sizes' => $row['sizes_json'] ?? [],
        'sizePrices' => $row['size_prices_json'] ?? (object)[], 'collections' => $row['collections_json'] ?? [],
        'description' => $row['description'], 'shippingNote' => $row['shipping_note'],
        'gallery' => [], 'artPreset' => $row['art_preset'], 'seo' => null,
    ];
}
function attach_product_details(array $product, int $internalId): array
{
    $media = db()->prepare("SELECT media_type, file_path, art_preset, alt_text, sort_order, metadata_json FROM product_media WHERE product_id=:id ORDER BY sort_order ASC, id ASC");
    $media->execute([':id' => $internalId]);
    $gallery = [];
    foreach ($media->fetchAll() as $item) {
        $entry = ['type' => $item['media_type'], 'alt' => $item['alt_text']];
        if ($item['file_path'] !== null) $entry['src'] = $item['file_path'];
        if ($item['art_preset'] !== null) $entry['preset'] = $item['art_preset'];
        if (!empty($item['metadata_json'])) $entry['metadata'] = json_decode((string)$item['metadata_json'], true);
        $gallery[] = $entry;
    }
    $product['gallery'] = $gallery;
    $seo = db()->prepare("SELECT seo_title AS seoTitle, meta_description AS metaDescription, slug, focus_keyword AS focusKeyword, keywords_text AS keywords, canonical_url AS canonicalUrl, robots_index AS robotsIndex, robots_follow AS robotsFollow, og_title AS ogTitle, og_description AS ogDescription, og_image AS ogImage FROM seo_metadata WHERE entity_type='product' AND entity_public_id=:id AND is_published=1 LIMIT 1");
    $seo->execute([':id' => $product['id']]);
    $product['seo'] = $seo->fetch() ?: null;
    return $product;
}

function normalize_digits(string $value): string
{
    return strtr($value, [
        '۰'=>'0','۱'=>'1','۲'=>'2','۳'=>'3','۴'=>'4','۵'=>'5','۶'=>'6','۷'=>'7','۸'=>'8','۹'=>'9',
        '٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9',
    ]);
}

function evaluate_server_discounts(PDO $pdo, array $lines, array $couponCodes, ?array $user, string $phone, int $rawSubtotal, array $settings): array
{
    $allowStacking = !empty($settings['allowStacking']);
    $maxStacked = max(1, min(10, (int)($settings['maxStackedDiscounts'] ?? 2)));
    $stackMode = ($settings['stackMode'] ?? 'sequential') === 'additive' ? 'additive' : 'sequential';
    $preventAlreadyDiscounted = ($settings['preventAlreadyDiscounted'] ?? true) !== false;
    foreach ($lines as &$line) {
        $line['remainingLineTotal'] = (int)$line['lineTotal'];
        $line['lineDiscount'] = 0;
        $line['appliedCampaigns'] = [];
        $line['alreadyDiscounted'] = (int)($line['product']['old_price_toman'] ?? 0) > (int)$line['unitPrice'];
    }
    unset($line);

    $campaigns = [];
    $autoStmt = $pdo->query("SELECT c.*, NULL AS coupon_id, NULL AS coupon_code, 1 AS coupon_active, 0 AS coupon_max_usage, 0 AS coupon_used_count FROM discount_campaigns c WHERE c.is_active=1 AND c.application='automatic' ORDER BY c.priority ASC,c.id ASC FOR UPDATE");
    foreach ($autoStmt->fetchAll() as $row) $campaigns[] = ['row'=>$row,'couponId'=>null,'couponCode'=>'','automatic'=>true,'couponMax'=>0,'couponUsed'=>0];

    $normalizedCodes = [];
    foreach ($couponCodes as $rawCode) {
        $code = strtoupper(trim((string)$rawCode));
        if ($code !== '' && !in_array($code, $normalizedCodes, true)) $normalizedCodes[] = $code;
    }
    $couponStmt = $pdo->prepare("SELECT c.*, cp.id AS coupon_id, cp.code AS coupon_code, cp.is_active AS coupon_active, cp.max_usage AS coupon_max_usage, cp.used_count AS coupon_used_count FROM discount_coupons cp INNER JOIN discount_campaigns c ON c.id=cp.campaign_id WHERE cp.code=:code AND c.is_active=1 AND c.application='coupon' LIMIT 1 FOR UPDATE");
    $rejected = [];
    foreach ($normalizedCodes as $code) {
        $couponStmt->execute([':code'=>$code]);
        $row = $couponStmt->fetch();
        if (!$row) {
            $rejected[] = ['code'=>$code,'reasonCode'=>'not_found','message'=>"کد تخفیف «{$code}» در سامانه ثبت نشده یا غیرفعال است."];
            continue;
        }
        $campaigns[] = [
            'row'=>$row,'couponId'=>(int)$row['coupon_id'],'couponCode'=>$code,'automatic'=>false,
            'couponMax'=>(int)$row['coupon_max_usage'],'couponUsed'=>(int)$row['coupon_used_count']
        ];
    }

    $customerIdentifiers = array_filter([
        $user['public_id'] ?? '', $user['email'] ?? '', $phone
    ], static fn($v) => trim((string)$v) !== '');
    $applied = [];
    $appliedCampaignIds = [];
    $usageCampaignStmt = $pdo->prepare('SELECT COUNT(*) FROM discount_redemptions WHERE campaign_id=:campaign');
    $usageCouponStmt = $pdo->prepare('SELECT COUNT(*) FROM discount_redemptions WHERE coupon_id=:coupon');
    $usageCustomerStmt = $pdo->prepare('SELECT COUNT(*) FROM discount_redemptions WHERE campaign_id=:campaign AND ((:userA IS NOT NULL AND user_id=:userB) OR (:phoneA <> "" AND customer_phone=:phoneB))');
    $ordersCustomerStmt = $pdo->prepare('SELECT COUNT(*) FROM orders WHERE ((:userA IS NOT NULL AND user_id=:userB) OR (:phoneA <> "" AND customer_phone=:phoneB))');

    foreach ($campaigns as $candidate) {
        $campaign = $candidate['row'];
        $code = $candidate['couponCode'];
        $isAutomatic = $candidate['automatic'];
        $fail = static function(string $reason, string $message) use (&$rejected, $code, $isAutomatic): void {
            if (!$isAutomatic) $rejected[] = ['code'=>$code,'reasonCode'=>$reason,'message'=>$message];
        };
        if (!(bool)$campaign['is_active']) { $fail('inactive','این کمپین غیرفعال است.'); continue; }
        if (!$isAutomatic && !(bool)$campaign['coupon_active']) { $fail('coupon_inactive','این کد تخفیف غیرفعال است.'); continue; }

        $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Tehran'));
        if (!empty($campaign['starts_at']) && $now < new DateTimeImmutable((string)$campaign['starts_at'], new DateTimeZone('Asia/Tehran'))) {
            $fail('not_started','زمان شروع این تخفیف فرا نرسیده است.'); continue;
        }
        if (!empty($campaign['ends_at']) && $now > new DateTimeImmutable((string)$campaign['ends_at'], new DateTimeZone('Asia/Tehran'))) {
            $fail('expired','مهلت استفاده از این تخفیف به پایان رسیده است.'); continue;
        }

        $usageCampaignStmt->execute([':campaign'=>(int)$campaign['id']]);
        $campaignUsage = max((int)$campaign['used_count'], (int)$usageCampaignStmt->fetchColumn());
        $campaignLimit = (int)$campaign['max_total_usage'];
        if ($campaignLimit > 0 && $campaignUsage >= $campaignLimit) { $fail('usage_limit','سقف استفاده از این کمپین تکمیل شده است.'); continue; }
        if (!$isAutomatic) {
            $usageCouponStmt->execute([':coupon'=>(int)$candidate['couponId']]);
            $couponUsage = max((int)$candidate['couponUsed'], (int)$usageCouponStmt->fetchColumn());
            if ((int)$candidate['couponMax'] > 0 && $couponUsage >= (int)$candidate['couponMax']) { $fail('coupon_usage_limit','سقف استفاده از این کد تخفیف تکمیل شده است.'); continue; }
        }

        if ((int)$campaign['max_usage_per_customer'] > 0 && ($user || $phone !== '')) {
            $uid = $user ? (int)$user['id'] : null;
            $usageCustomerStmt->execute([':campaign'=>(int)$campaign['id'],':userA'=>$uid,':userB'=>$uid,':phoneA'=>$phone,':phoneB'=>$phone]);
            if ((int)$usageCustomerStmt->fetchColumn() >= (int)$campaign['max_usage_per_customer']) { $fail('customer_limit','سقف استفاده شما از این تخفیف تکمیل شده است.'); continue; }
        }
        if ((bool)$campaign['first_purchase_only'] && ($user || $phone !== '')) {
            $uid = $user ? (int)$user['id'] : null;
            $ordersCustomerStmt->execute([':userA'=>$uid,':userB'=>$uid,':phoneA'=>$phone,':phoneB'=>$phone]);
            if ((int)$ordersCustomerStmt->fetchColumn() > 0) { $fail('first_purchase_only','این تخفیف فقط برای اولین خرید قابل استفاده است.'); continue; }
        }

        $eligibleCustomers = json_decode((string)($campaign['eligible_customers_json'] ?? '[]'), true) ?: [];
        if ($eligibleCustomers) {
            $matches = false;
            foreach ($eligibleCustomers as $identifier) if (in_array((string)$identifier, $customerIdentifiers, true)) { $matches = true; break; }
            if (!$matches) { $fail('not_eligible_customer','این تخفیف برای حساب شما فعال نیست.'); continue; }
        }
        if ($rawSubtotal < (int)$campaign['min_order_toman']) { $fail('min_order','حداقل مبلغ سفارش برای این تخفیف تأمین نشده است.'); continue; }

        if (count($applied) > 0) {
            $hasNonStackable = count(array_filter($applied, static fn($x) => !$x['stackable'])) > 0;
            if (!$allowStacking || $hasNonStackable || !(bool)$campaign['is_stackable']) { $fail('stacking_blocked','قوانین این کمپین اجازه ترکیب با تخفیف‌های اعمال‌شده را نمی‌دهد.'); continue; }
            if (count($applied) >= $maxStacked) { $fail('max_stacked','حداکثر تعداد تخفیف‌های قابل ترکیب اعمال شده است.'); continue; }
        }
        if (in_array((string)$campaign['public_id'], $appliedCampaignIds, true)) { $fail('duplicate_code','این کمپین قبلاً روی سفارش اعمال شده است.'); continue; }

        $eligibleProducts = json_decode((string)($campaign['eligible_products_json'] ?? '[]'), true) ?: [];
        $excludedProducts = json_decode((string)($campaign['excluded_products_json'] ?? '[]'), true) ?: [];
        $eligibleCategories = json_decode((string)($campaign['eligible_categories_json'] ?? '[]'), true) ?: [];
        $eligibleLines = [];
        foreach ($lines as $idx=>$line) {
            $product = $line['product'];
            $pid = (string)$product['public_id'];
            $categoryId = (string)($product['category_public_id'] ?? '');
            if (in_array($pid, $excludedProducts, true)) continue;
            if ($preventAlreadyDiscounted && $line['alreadyDiscounted']) continue;
            if ($campaign['scope'] === 'products' && !in_array($pid, $eligibleProducts, true)) continue;
            if ($campaign['scope'] === 'categories' && !in_array($categoryId, $eligibleCategories, true)) continue;
            if ($line['remainingLineTotal'] > 0) $eligibleLines[] = $idx;
        }
        if (!$eligibleLines) { $fail('no_eligible_products','هیچ‌یک از کالاهای سفارش مشمول این تخفیف نیست.'); continue; }
        $eligibleQty = 0; $eligibleBase = 0; $maxRemaining = 0;
        foreach ($eligibleLines as $idx) {
            $eligibleQty += (int)$lines[$idx]['qty'];
            $eligibleBase += $stackMode === 'sequential' ? (int)$lines[$idx]['remainingLineTotal'] : (int)$lines[$idx]['lineTotal'];
            $maxRemaining += (int)$lines[$idx]['remainingLineTotal'];
        }
        if ($eligibleQty < max(1,(int)$campaign['min_quantity'])) { $fail('min_qty','تعداد کالاهای مشمول برای استفاده از این تخفیف کافی نیست.'); continue; }
        $base = max(0, $eligibleBase);
        $amount = $campaign['discount_type'] === 'percent'
            ? (int)round($base * min(100,(int)$campaign['value']) / 100)
            : (int)$campaign['value'];
        if ((int)$campaign['max_discount_toman'] > 0) $amount = min($amount,(int)$campaign['max_discount_toman']);
        $amount = min($amount,$maxRemaining);
        if ($amount <= 0) { $fail('zero_value','مبلغ تخفیف این کمپین صفر است.'); continue; }

        $distributed = 0;
        foreach ($eligibleLines as $position=>$idx) {
            $weight = $stackMode === 'sequential' ? (int)$lines[$idx]['remainingLineTotal'] : (int)$lines[$idx]['lineTotal'];
            $share = $position === count($eligibleLines)-1
                ? $amount-$distributed
                : (int)round($amount * $weight / max(1,$eligibleBase));
            $share = max(0,min((int)$lines[$idx]['remainingLineTotal'],$share));
            $lines[$idx]['remainingLineTotal'] -= $share;
            $lines[$idx]['lineDiscount'] += $share;
            $distributed += $share;
            if ($share > 0) $lines[$idx]['appliedCampaigns'][] = ['campaignId'=>$campaign['public_id'],'title'=>$campaign['title'],'couponCode'=>$code,'amount'=>$share];
        }
        if ($distributed <= 0) continue;
        $applied[] = [
            'campaignId'=>$campaign['public_id'],'title'=>$campaign['title'],'couponCode'=>$code,
            'automatic'=>$isAutomatic,'type'=>$campaign['discount_type'],'value'=>(int)$campaign['value'],
            'maxDiscountAmount'=>(int)$campaign['max_discount_toman'],'scope'=>$campaign['scope'],
            'priority'=>(int)$campaign['priority'],'stackable'=>(bool)$campaign['is_stackable'],'amount'=>$distributed,
            'campaignDbId'=>(int)$campaign['id'],'couponDbId'=>$candidate['couponId']
        ];
        $appliedCampaignIds[] = (string)$campaign['public_id'];
    }

    $totalDiscount = min($rawSubtotal, array_sum(array_map(static fn($x)=>(int)$x['amount'],$applied)));
    foreach ($lines as &$line) $line['finalLineTotal'] = max(0,(int)$line['lineTotal']-(int)$line['lineDiscount']);
    unset($line);
    return ['lines'=>$lines,'appliedDiscounts'=>$applied,'rejectedCoupons'=>$rejected,'totalDiscount'=>$totalDiscount,'finalSubtotal'=>max(0,$rawSubtotal-$totalDiscount)];
}

function release_order_inventory(PDO $pdo, int $orderId): bool
{
    $orderStmt = $pdo->prepare('SELECT id,inventory_released_at FROM orders WHERE id=:id LIMIT 1 FOR UPDATE');
    $orderStmt->execute([':id'=>$orderId]);
    $order = $orderStmt->fetch();
    if (!$order || $order['inventory_released_at'] !== null) return false;

    $itemsStmt = $pdo->prepare('SELECT product_id,variant_key_snapshot,quantity FROM order_items WHERE order_id=:order');
    $itemsStmt->execute([':order'=>$orderId]);
    foreach ($itemsStmt->fetchAll() as $item) {
        if (!$item['product_id']) continue;
        $qty = (int)$item['quantity'];
        $variant = null;
        if (!empty($item['variant_key_snapshot'])) {
            $variantStmt = $pdo->prepare('SELECT id,stock_quantity FROM product_variants WHERE product_id=:product AND variant_key=:variant LIMIT 1 FOR UPDATE');
            $variantStmt->execute([':product'=>(int)$item['product_id'],':variant'=>$item['variant_key_snapshot']]);
            $variant = $variantStmt->fetch();
        }
        if ($variant && $variant['stock_quantity'] !== null) {
            $restore = $pdo->prepare('UPDATE product_variants SET stock_quantity=stock_quantity+:qty WHERE id=:id');
            $restore->execute([':qty'=>$qty,':id'=>(int)$variant['id']]);
        } else {
            $restore = $pdo->prepare('UPDATE products SET stock_quantity=stock_quantity+:qty WHERE id=:id');
            $restore->execute([':qty'=>$qty,':id'=>(int)$item['product_id']]);
        }
    }
    $mark = $pdo->prepare('UPDATE orders SET inventory_released_at=NOW() WHERE id=:id AND inventory_released_at IS NULL');
    $mark->execute([':id'=>$orderId]);
    return $mark->rowCount() === 1;
}

function release_expired_order_inventory(PDO $pdo): int
{
    $stmt = $pdo->query("SELECT id FROM orders WHERE status='pending_payment' AND payment_status IN ('unpaid','pending') AND inventory_reserved_until IS NOT NULL AND inventory_reserved_until<=NOW() AND inventory_released_at IS NULL ORDER BY inventory_reserved_until ASC LIMIT 100 FOR UPDATE");
    $expired = $stmt->fetchAll(PDO::FETCH_COLUMN);
    $released = 0;
    foreach ($expired as $orderId) {
        if (release_order_inventory($pdo,(int)$orderId)) {
            $update = $pdo->prepare("UPDATE orders SET status='cancelled',status_label='منقضی شده' WHERE id=:id");
            $update->execute([':id'=>(int)$orderId]);
            $released++;
        }
    }
    return $released;
}

function public_uuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    $hex = bin2hex($bytes);
    return substr($hex,0,8).'-'.substr($hex,8,4).'-'.substr($hex,12,4).'-'.substr($hex,16,4).'-'.substr($hex,20);
}
function json_body(): array
{
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($data)) api_error(400, 'INVALID_JSON', 'ساختار اطلاعات ارسالی معتبر نیست.');
    return $data;
}
function current_user(): ?array
{
    if (empty($_SESSION['user_id'])) return null;
    $stmt = db()->prepare("SELECT id, public_id, username, full_name, email, phone, role, is_active FROM users WHERE id=:id LIMIT 1");
    $stmt->execute([':id' => (int)$_SESSION['user_id']]);
    $user = $stmt->fetch();
    if (!$user || !(bool)$user['is_active']) {
        $_SESSION = [];
        session_regenerate_id(true);
        return null;
    }
    return $user;
}
function require_auth(?string $role = null): array
{
    $user = current_user();
    if (!$user) api_error(401, 'AUTH_REQUIRED', 'برای ادامه وارد حساب کاربری شوید.');
    if ($role !== null && $user['role'] !== $role) api_error(403, 'FORBIDDEN', 'دسترسی لازم برای این عملیات را ندارید.');
    return $user;
}
function require_csrf(): void
{
    $sent = (string)($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $known = (string)($_SESSION['csrf_token'] ?? '');
    if ($sent === '' || $known === '' || !hash_equals($known, $sent)) {
        api_error(419, 'CSRF_FAILED', 'اعتبار درخواست منقضی شده است. صفحه را تازه‌سازی کنید.');
    }
}
function request_path(): string
{
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $path = preg_replace('#^/api(?:/v1)?#', '', $path);
    return '/' . trim($path, '/');
}

$path = request_path();
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

try {
    if ($path === '/auth/register' && $method === 'POST') {
        $data = json_body();
        $name = trim((string)($data['name'] ?? ''));
        $phone = normalize_digits(trim((string)($data['phone'] ?? '')));
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $password = (string)($data['password'] ?? '');
        $errors = [];
        if (strlen($name) < 3 || strlen($name) > 760) $errors['name'] = 'نام و نام خانوادگی را به‌درستی وارد کنید.';
        if (!preg_match('/^09[0-9]{9}$/', $phone)) $errors['phone'] = 'شماره موبایل معتبر ایران وارد کنید.';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) $errors['email'] = 'ایمیل معتبر وارد کنید.';
        if (strlen($password) < 10 || strlen($password) > 72) $errors['password'] = 'رمز عبور باید حداقل ۱۰ و حداکثر ۷۲ بایت باشد.';
        if ($errors) api_error(422, 'VALIDATION_ERROR', 'لطفاً اطلاعات ثبت‌نام را بررسی کنید.', $errors);

        $exists = db()->prepare('SELECT id FROM users WHERE email=:email OR phone=:phone LIMIT 1');
        $exists->execute([':email' => $email, ':phone' => $phone]);
        if ($exists->fetch()) api_error(409, 'ACCOUNT_EXISTS', 'با این شماره موبایل یا ایمیل قبلاً حسابی ساخته شده است.');

        $userId = public_uuid();
        $insert = db()->prepare("INSERT INTO users (public_id,role,full_name,email,phone,password_hash,is_active) VALUES (:id,'customer',:name,:email,:phone,:hash,1)");
        $insert->execute([
            ':id' => $userId, ':name' => $name, ':email' => $email, ':phone' => $phone,
            ':hash' => password_hash($password, PASSWORD_DEFAULT),
        ]);
        $internalId = (int)db()->lastInsertId();
        session_regenerate_id(true);
        $_SESSION['user_id'] = $internalId;
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        api_ok([
            'id' => $userId, 'name' => $name, 'email' => $email, 'phone' => $phone,
            'role' => 'customer', 'csrfToken' => $_SESSION['csrf_token'],
        ], 201);
    }

    if ($path === '/auth/login' && $method === 'POST') {
        $data = json_body();
        $identifier = trim((string)($data['identifier'] ?? $data['username'] ?? ''));
        $password = (string)($data['password'] ?? '');
        if ($identifier === '' || $password === '') api_error(422, 'VALIDATION_ERROR', 'نام کاربری و رمز عبور الزامی است.');
        $identifierHash = hash('sha256', strtolower($identifier) . DB_PASS);
        $ipHash = hash('sha256', (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown') . DB_PASS);
        $attempts = db()->prepare("SELECT COUNT(*) FROM auth_login_attempts WHERE identifier_hash=:identifier AND ip_hash=:ip AND attempted_at >= (NOW() - INTERVAL 15 MINUTE) AND was_successful=0");
        $attempts->execute([':identifier' => $identifierHash, ':ip' => $ipHash]);
        if ((int)$attempts->fetchColumn() >= 8) api_error(429, 'LOGIN_RATE_LIMITED', 'تعداد تلاش‌های ورود بیش از حد مجاز است. ۱۵ دقیقه دیگر تلاش کنید.');

        $lookup = db()->prepare("SELECT id, public_id, username, full_name, email, phone, role, password_hash, is_active FROM users WHERE username=:username OR email=:email OR phone=:phone LIMIT 1");
        $lookup->execute([':username' => $identifier, ':email' => $identifier, ':phone' => $identifier]);
        $user = $lookup->fetch();
        $valid = $user && (bool)$user['is_active'] && password_verify($password, (string)$user['password_hash']);
        $log = db()->prepare("INSERT INTO auth_login_attempts (identifier_hash,ip_hash,was_successful) VALUES (:identifier,:ip,:success)");
        $log->execute([':identifier' => $identifierHash, ':ip' => $ipHash, ':success' => $valid ? 1 : 0]);
        if (!$valid) api_error(401, 'INVALID_CREDENTIALS', 'نام کاربری یا رمز عبور صحیح نیست.');

        session_regenerate_id(true);
        $_SESSION['user_id'] = (int)$user['id'];
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        $update = db()->prepare('UPDATE users SET last_login_at=NOW() WHERE id=:id');
        $update->execute([':id' => (int)$user['id']]);
        api_ok([
            'id' => $user['public_id'], 'username' => $user['username'], 'name' => $user['full_name'],
            'email' => $user['email'], 'phone' => $user['phone'], 'role' => $user['role'],
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }

    if ($path === '/auth/me' && $method === 'GET') {
        $user = current_user();
        if (!$user) api_error(401, 'AUTH_REQUIRED', 'وارد حساب کاربری نشده‌اید.');
        api_ok([
            'id' => $user['public_id'], 'username' => $user['username'], 'name' => $user['full_name'],
            'email' => $user['email'], 'phone' => $user['phone'], 'role' => $user['role'],
            'csrfToken' => $_SESSION['csrf_token'] ?? null,
        ]);
    }

    if ($path === '/auth/logout' && $method === 'POST') {
        require_auth();
        require_csrf();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', ['expires' => time() - 42000, 'path' => $params['path'], 'secure' => $params['secure'], 'httponly' => $params['httponly'], 'samesite' => 'Lax']);
        }
        session_destroy();
        api_ok(['loggedOut' => true]);
    }

    if ($path === '/account' && $method === 'GET') {
        $user = require_auth('customer');
        $addresses = db()->prepare('SELECT id, title, recipient_name AS recipientName, recipient_phone AS recipientPhone, province, city, address, postal_code AS postalCode, is_default AS isDefault FROM user_addresses WHERE user_id=:id ORDER BY is_default DESC, id DESC');
        $addresses->execute([':id' => (int)$user['id']]);
        api_ok([
            'id' => $user['public_id'], 'name' => $user['full_name'], 'email' => $user['email'],
            'phone' => $user['phone'], 'addresses' => $addresses->fetchAll(),
        ]);
    }

    if ($path === '/account' && $method === 'PATCH') {
        $user = require_auth('customer');
        require_csrf();
        $data = json_body();
        $name = trim((string)($data['name'] ?? ''));
        $phone = normalize_digits(trim((string)($data['phone'] ?? '')));
        $email = strtolower(trim((string)($data['email'] ?? '')));
        $errors = [];
        if (strlen($name) < 3 || strlen($name) > 760) $errors['name'] = 'نام معتبر وارد کنید.';
        if (!preg_match('/^09[0-9]{9}$/', $phone)) $errors['phone'] = 'شماره موبایل معتبر ایران وارد کنید.';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) $errors['email'] = 'ایمیل معتبر وارد کنید.';
        if ($errors) api_error(422, 'VALIDATION_ERROR', 'لطفاً اطلاعات حساب را بررسی کنید.', $errors);
        $exists = db()->prepare('SELECT id FROM users WHERE (email=:email OR phone=:phone) AND id<>:id LIMIT 1');
        $exists->execute([':email' => $email, ':phone' => $phone, ':id' => (int)$user['id']]);
        if ($exists->fetch()) api_error(409, 'ACCOUNT_EXISTS', 'این شماره موبایل یا ایمیل به حساب دیگری تعلق دارد.');
        $update = db()->prepare('UPDATE users SET full_name=:name, phone=:phone, email=:email WHERE id=:id');
        $update->execute([':name' => $name, ':phone' => $phone, ':email' => $email, ':id' => (int)$user['id']]);
        api_ok(['id' => $user['public_id'], 'name' => $name, 'phone' => $phone, 'email' => $email]);
    }

    if ($path === '/account/addresses' && $method === 'POST') {
        $user = require_auth('customer');
        require_csrf();
        $data = json_body();
        $title = trim((string)($data['title'] ?? 'منزل'));
        $province = trim((string)($data['province'] ?? ''));
        $city = trim((string)($data['city'] ?? ''));
        $address = trim((string)($data['address'] ?? ''));
        $postal = normalize_digits(trim((string)($data['postalCode'] ?? '')));
        if ($title === '' || $province === '' || $city === '' || $address === '' || !preg_match('/^[0-9]{10}$/', $postal)) {
            api_error(422, 'VALIDATION_ERROR', 'عنوان، استان، شهر، نشانی کامل و کد پستی ۱۰ رقمی الزامی است.');
        }
        $count = db()->prepare('SELECT COUNT(*) FROM user_addresses WHERE user_id=:id');
        $count->execute([':id' => (int)$user['id']]);
        $isDefault = (int)$count->fetchColumn() === 0 ? 1 : 0;
        $insert = db()->prepare('INSERT INTO user_addresses (user_id,title,province,city,address,postal_code,is_default) VALUES (:user,:title,:province,:city,:address,:postal,:default)');
        $insert->execute([':user' => (int)$user['id'], ':title' => $title, ':province' => $province, ':city' => $city, ':address' => $address, ':postal' => $postal, ':default' => $isDefault]);
        api_ok(['id' => (int)db()->lastInsertId()], 201);
    }

    if (preg_match('#^/account/addresses/([0-9]+)$#', $path, $matches) && $method === 'DELETE') {
        $user = require_auth('customer');
        require_csrf();
        $delete = db()->prepare('DELETE FROM user_addresses WHERE id=:id AND user_id=:user');
        $delete->execute([':id' => (int)$matches[1], ':user' => (int)$user['id']]);
        if ($delete->rowCount() < 1) api_error(404, 'ADDRESS_NOT_FOUND', 'نشانی موردنظر پیدا نشد.');
        api_ok(['deleted' => true]);
    }

    if ($path === '/account/orders' && $method === 'GET') {
        $user = require_auth('customer');
        $ordersStmt = db()->prepare('SELECT id, public_id AS orderId, customer_name AS customer, customer_phone AS phone, city, order_date_label AS date, items_count AS itemsCount, subtotal_toman AS subtotal, discount_toman AS discountAmount, shipping_toman AS shippingCost, total_toman AS total, applied_discounts_json, status, status_label AS statusLabel FROM orders WHERE user_id=:user ORDER BY created_at DESC LIMIT 100');
        $ordersStmt->execute([':user' => (int)$user['id']]);
        $orders = $ordersStmt->fetchAll();
        $itemsStmt = db()->prepare('SELECT product_public_id AS id, title_snapshot AS title, quantity AS qty, unit_price_toman AS price, line_discount_toman AS discount, color_snapshot AS color, size_snapshot AS size FROM order_items WHERE order_id=:order ORDER BY id ASC');
        foreach ($orders as &$order) {
            $order['itemsCount'] = (int)$order['itemsCount'];
            foreach (['subtotal','discountAmount','shippingCost','total'] as $amount) $order[$amount] = (int)$order[$amount];
            $order['appliedDiscounts'] = $order['applied_discounts_json'] ? json_decode((string)$order['applied_discounts_json'], true) : [];
            unset($order['applied_discounts_json']);
            $itemsStmt->execute([':order' => (int)$order['id']]);
            $order['items'] = $itemsStmt->fetchAll();
            foreach ($order['items'] as &$item) {
                foreach (['qty','price','discount'] as $number) $item[$number] = (int)$item[$number];
            }
            unset($item);
            $order['statusKey'] = $order['status'] === 'completed' ? 'success' : ($order['status'] === 'cancelled' ? 'danger' : 'warning');
            $order['status'] = $order['statusLabel'] ?: $order['status'];
            unset($order['statusLabel'], $order['id']);
        }
        unset($order);
        api_ok($orders);
    }

    if ($path === '/auth/csrf' && $method === 'GET') {
        if (empty($_SESSION['csrf_token'])) $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        api_ok(['csrfToken' => $_SESSION['csrf_token']]);
    }

    if ($path === '/orders' && $method === 'POST') {
        require_csrf();
        $data = json_body();
        $items = $data['items'] ?? null;
        $customer = is_array($data['customer'] ?? null) ? $data['customer'] : [];
        $shippingMethod = (string)($data['shippingMethod'] ?? 'post');
        $paymentMethod = (string)($data['paymentMethod'] ?? 'gateway-zarinpal');
        $couponCodes = is_array($data['couponCodes'] ?? null) ? $data['couponCodes'] : [];
        if (!is_array($items) || count($items) < 1 || count($items) > 50) {
            api_error(422, 'INVALID_CART', 'سبد خرید معتبر نیست.');
        }
        if (!in_array($shippingMethod, ['post','courier'], true)) api_error(422, 'INVALID_SHIPPING', 'روش ارسال معتبر نیست.');
        if (!in_array($paymentMethod, ['gateway-zarinpal','card-transfer'], true)) api_error(422, 'INVALID_PAYMENT_METHOD', 'روش پرداخت معتبر نیست.');

        $name = trim((string)($customer['name'] ?? ''));
        $phone = normalize_digits(trim((string)($customer['phone'] ?? '')));
        $email = strtolower(trim((string)($customer['email'] ?? '')));
        $province = trim((string)($customer['province'] ?? ''));
        $city = trim((string)($customer['city'] ?? ''));
        $address = trim((string)($customer['address'] ?? ''));
        $postal = normalize_digits(trim((string)($customer['postalCode'] ?? '')));
        $note = trim((string)($customer['note'] ?? ''));
        $errors = [];
        if (mb_strlen($name) < 3 || mb_strlen($name) > 190) $errors['name'] = 'نام گیرنده معتبر نیست.';
        if (!preg_match('/^09[0-9]{9}$/', $phone)) $errors['phone'] = 'شماره موبایل معتبر ایران وارد کنید.';
        if ($email !== '' && (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190)) $errors['email'] = 'ایمیل معتبر نیست.';
        if ($province === '' || mb_strlen($province) > 100) $errors['province'] = 'استان الزامی است.';
        if ($city === '' || mb_strlen($city) > 100) $errors['city'] = 'شهر الزامی است.';
        if (mb_strlen($address) < 10) $errors['address'] = 'نشانی دقیق‌تری وارد کنید.';
        if (!preg_match('/^[0-9]{10}$/', $postal)) $errors['postalCode'] = 'کد پستی باید ۱۰ رقم باشد.';
        if ($shippingMethod === 'courier' && !in_array($province, ['تهران','استان تهران'], true)) $errors['shippingMethod'] = 'پیک اختصاصی فقط برای استان تهران فعال است.';
        if ($errors) api_error(422, 'VALIDATION_ERROR', 'اطلاعات گیرنده یا ارسال را بررسی کنید.', $errors);

        $sessionUser = current_user();
        if ($sessionUser && $sessionUser['role'] !== 'customer') $sessionUser = null;
        $pdo = db();
        $pdo->beginTransaction();
        try {
            release_expired_order_inventory($pdo);
            $lines = [];
            $subtotal = 0;
            $quantityTotal = 0;
            foreach ($items as $item) {
                if (!is_array($item)) continue;
                $productId = trim((string)($item['id'] ?? ''));
                $qty = (int)($item['qty'] ?? 0);
                $color = trim((string)($item['color'] ?? ''));
                $size = trim((string)($item['size'] ?? ''));
                $customText = trim((string)($item['customText'] ?? ''));
                if ($productId === '' || $qty < 1 || $qty > 50 || mb_strlen($customText) > 500) {
                    throw new DomainException('یکی از اقلام سبد خرید اطلاعات معتبری ندارد.');
                }
                $productStmt = $pdo->prepare("SELECT p.*, c.public_id AS category_public_id FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.public_id=:id AND p.status='published' AND p.is_available=1 LIMIT 1 FOR UPDATE");
                $productStmt->execute([':id' => $productId]);
                $product = $productStmt->fetch();
                if (!$product) throw new DomainException('یکی از محصولات سبد خرید دیگر قابل سفارش نیست. صفحه را تازه‌سازی کنید.');

                $variantKey = $productId . '|' . $color . '|' . $size . '|' . $customText;
                $variantStmt = $pdo->prepare('SELECT id, manual_price_toman, stock_quantity, is_active FROM product_variants WHERE product_id=:product AND variant_key=:variant LIMIT 1 FOR UPDATE');
                $variantStmt->execute([':product' => (int)$product['id'], ':variant' => $variantKey]);
                $variant = $variantStmt->fetch();
                if ($variant && !(bool)$variant['is_active']) throw new DomainException('یکی از تنوع‌های انتخاب‌شده دیگر فعال نیست.');
                $unitPrice = (int)$product['price_toman'];
                if ($variant && $variant['manual_price_toman'] !== null) {
                    $unitPrice = (int)$variant['manual_price_toman'];
                } elseif (!$variant && $size !== '' && $product['size_prices_json']) {
                    $sizePrices = json_decode((string)$product['size_prices_json'], true);
                    if (is_array($sizePrices) && isset($sizePrices[$size]) && is_numeric($sizePrices[$size])) $unitPrice = (int)$sizePrices[$size];
                }
                if ($unitPrice < 1) throw new DomainException('قیمت یکی از محصولات معتبر نیست.');
                $stock = $variant && $variant['stock_quantity'] !== null ? (int)$variant['stock_quantity'] : (int)$product['stock_quantity'];
                if ($stock < $qty) throw new DomainException('موجودی یکی از محصولات برای تعداد درخواستی کافی نیست.');
                $lineTotal = $unitPrice * $qty;
                if ($lineTotal > 9000000000000) throw new DomainException('مبلغ سفارش از حد مجاز بیشتر است.');
                $subtotal += $lineTotal;
                $quantityTotal += $qty;
                $lines[] = [
                    'product' => $product, 'variant' => $variant, 'variantKey' => $variantKey,
                    'color' => $color, 'size' => $size, 'customText' => $customText,
                    'qty' => $qty, 'unitPrice' => $unitPrice, 'lineTotal' => $lineTotal,
                ];
            }
            if (!$lines) throw new DomainException('سبد خرید خالی یا نامعتبر است.');

            $settingsStmt = $pdo->prepare('SELECT setting_key, setting_value_json FROM site_settings WHERE setting_key IN (:siteKey,:discountKey)');
            $settingsStmt->execute([':siteKey'=>'site_settings',':discountKey'=>'discount_settings']);
            $storedSettings = [];
            foreach ($settingsStmt->fetchAll() as $settingRow) $storedSettings[$settingRow['setting_key']] = json_decode((string)$settingRow['setting_value_json'], true) ?: [];
            $siteSettings = $storedSettings['site_settings'] ?? [];
            $discountSettings = $storedSettings['discount_settings'] ?? [];
            $discountEvaluation = evaluate_server_discounts($pdo, $lines, $couponCodes, $sessionUser, $phone, $subtotal, $discountSettings);
            if (!empty($discountEvaluation['rejectedCoupons'])) {
                throw new DomainException($discountEvaluation['rejectedCoupons'][0]['message']);
            }
            $lines = $discountEvaluation['lines'];
            $appliedDiscounts = $discountEvaluation['appliedDiscounts'];
            $discountTotal = (int)$discountEvaluation['totalDiscount'];
            $finalSubtotal = max(0,$subtotal-$discountTotal);
            if (isset($data['expectedSubtotal']) && (int)$data['expectedSubtotal'] !== $subtotal) {
                throw new DomainException('قیمت سبد خرید تغییر کرده است. صفحه را تازه‌سازی و مبلغ جدید را بررسی کنید.');
            }
            $expectedDiscount = max(0,(int)($data['expectedDiscount'] ?? 0));
            if ($expectedDiscount !== $discountTotal) {
                throw new DomainException('مبلغ تخفیف پس از اعتبارسنجی سرور تغییر کرده است. سبد خرید را تازه‌سازی و دوباره بررسی کنید.');
            }
            $shippingCost = max(0, (int)($siteSettings['shippingCost'] ?? 145000));
            $freeThreshold = max(0, (int)($siteSettings['freeShippingThreshold'] ?? 3500000));
            $shipping = $shippingMethod === 'courier' ? $shippingCost + 75000 : ($finalSubtotal >= $freeThreshold ? 0 : $shippingCost);
            $total = $finalSubtotal + $shipping;
            if ($total < 1 || $total > 9000000000000) throw new DomainException('مبلغ نهایی سفارش معتبر نیست.');

            $orderPublicId = 'DNV-' . strtoupper(bin2hex(random_bytes(5)));
            $insertOrder = $pdo->prepare("INSERT INTO orders (public_id,user_id,customer_name,customer_email,customer_phone,province,city,address,postal_code,customer_note,items_count,subtotal_toman,discount_toman,shipping_toman,total_toman,shipping_method,payment_method,status,status_label,applied_discounts_json,payment_status,inventory_reserved_until) VALUES (:public,:user,:name,:email,:phone,:province,:city,:address,:postal,:note,:count,:subtotal,:discount,:shipping,:total,:shippingMethod,:paymentMethod,'pending_payment','در انتظار پرداخت',:applied,'unpaid',DATE_ADD(NOW(), INTERVAL 24 HOUR))");
            $insertOrder->execute([
                ':public' => $orderPublicId, ':user' => $sessionUser ? (int)$sessionUser['id'] : null,
                ':name' => $name, ':email' => $email !== '' ? $email : null, ':phone' => $phone,
                ':province' => $province, ':city' => $city, ':address' => $address, ':postal' => $postal,
                ':note' => $note !== '' ? $note : null, ':count' => $quantityTotal, ':subtotal' => $subtotal, ':discount' => $discountTotal,
                ':shipping' => $shipping, ':total' => $total, ':shippingMethod' => $shippingMethod, ':paymentMethod' => $paymentMethod,
                ':applied' => json_encode(array_map(static function($d){ unset($d['campaignDbId'],$d['couponDbId']); return $d; },$appliedDiscounts),JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
            ]);
            $orderInternalId = (int)$pdo->lastInsertId();
            $insertItem = $pdo->prepare('INSERT INTO order_items (order_id,product_id,product_public_id,sku_snapshot,title_snapshot,variant_key_snapshot,color_snapshot,size_snapshot,custom_text_snapshot,unit_price_toman,quantity,line_discount_toman,line_total_toman) VALUES (:order,:product,:public,:sku,:title,:variant,:color,:size,:custom,:price,:qty,:lineDiscount,:lineTotal)');
            foreach ($lines as $line) {
                $product = $line['product'];
                $insertItem->execute([
                    ':order' => $orderInternalId, ':product' => (int)$product['id'], ':public' => $product['public_id'],
                    ':sku' => $product['sku'], ':title' => $product['title'], ':variant' => $line['variantKey'],
                    ':color' => $line['color'], ':size' => $line['size'], ':custom' => $line['customText'] !== '' ? $line['customText'] : null,
                    ':price' => $line['unitPrice'], ':qty' => $line['qty'], ':lineDiscount' => $line['lineDiscount'], ':lineTotal' => $line['finalLineTotal'],
                ]);
                if ($line['variant']) {
                    if ($line['variant']['stock_quantity'] !== null) {
                        $stockUpdate = $pdo->prepare('UPDATE product_variants SET stock_quantity=stock_quantity-:qty WHERE id=:id AND stock_quantity>=:minimum');
                        $stockUpdate->execute([':qty' => $line['qty'], ':minimum' => $line['qty'], ':id' => (int)$line['variant']['id']]);
                        if ($stockUpdate->rowCount() !== 1) throw new DomainException('موجودی تنوع محصول در همین لحظه تغییر کرده است. دوباره تلاش کنید.');
                    } else {
                        $stockUpdate = $pdo->prepare('UPDATE products SET stock_quantity=stock_quantity-:qty WHERE id=:id AND stock_quantity>=:minimum');
                        $stockUpdate->execute([':qty' => $line['qty'], ':minimum' => $line['qty'], ':id' => (int)$product['id']]);
                        if ($stockUpdate->rowCount() !== 1) throw new DomainException('موجودی محصول در همین لحظه تغییر کرده است. دوباره تلاش کنید.');
                    }
                } else {
                    $stockUpdate = $pdo->prepare('UPDATE products SET stock_quantity=stock_quantity-:qty WHERE id=:id AND stock_quantity>=:minimum');
                    $stockUpdate->execute([':qty' => $line['qty'], ':minimum' => $line['qty'], ':id' => (int)$product['id']]);
                    if ($stockUpdate->rowCount() !== 1) throw new DomainException('موجودی محصول در همین لحظه تغییر کرده است. دوباره تلاش کنید.');
                }
            }
            foreach ($appliedDiscounts as $discountRow) {
                $redemptionInsert = $pdo->prepare('INSERT INTO discount_redemptions (campaign_id,coupon_id,order_id,user_id,customer_phone,discount_toman) VALUES (:campaign,:coupon,:order,:user,:phone,:amount)');
                $redemptionInsert->execute([
                    ':campaign'=>(int)$discountRow['campaignDbId'], ':coupon'=>$discountRow['couponDbId'],
                    ':order'=>$orderInternalId, ':user'=>$sessionUser ? (int)$sessionUser['id'] : null,
                    ':phone'=>$phone, ':amount'=>(int)$discountRow['amount'],
                ]);
                $campaignUpdate = $pdo->prepare('UPDATE discount_campaigns SET used_count=used_count+1,orders_count=orders_count+1,total_discount_granted_toman=total_discount_granted_toman+:discount,revenue_generated_toman=revenue_generated_toman+:revenue WHERE id=:id');
                $campaignUpdate->execute([':discount'=>(int)$discountRow['amount'],':revenue'=>$total,':id'=>(int)$discountRow['campaignDbId']]);
                if ($discountRow['couponDbId']) {
                    $couponUpdate = $pdo->prepare('UPDATE discount_coupons SET used_count=used_count+1 WHERE id=:id');
                    $couponUpdate->execute([':id'=>(int)$discountRow['couponDbId']]);
                }
            }
            $pdo->commit();
            api_ok([
                'orderId' => $orderPublicId, 'status' => 'pending_payment', 'paymentStatus' => 'unpaid',
                'subtotal' => $subtotal, 'discount' => $discountTotal, 'appliedDiscounts' => array_map(static function($d){ unset($d['campaignDbId'],$d['couponDbId']); return $d; },$appliedDiscounts), 'shipping' => $shipping, 'total' => $total,
                'itemsCount' => $quantityTotal, 'paymentReady' => false,
                'message' => 'سفارش ثبت شد؛ درگاه پرداخت هنوز پیکربندی نشده است و هیچ پرداختی انجام نشده است.',
            ], 201);
        } catch (DomainException $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            api_error(409, 'ORDER_VALIDATION_FAILED', $e->getMessage());
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if (preg_match('#^/admin/products/([A-Za-z0-9_-]+)/inventory$#', $path, $inventoryMatch) && $method === 'PATCH') {
        $admin = require_auth('admin');
        require_csrf();
        $data = json_body();
        if (!isset($data['stock']) || !is_numeric($data['stock'])) api_error(422, 'INVALID_STOCK', 'موجودی باید عدد معتبر باشد.');
        $stock = (int)$data['stock'];
        if ($stock < 0 || $stock > 1000000) api_error(422, 'INVALID_STOCK', 'موجودی باید بین صفر تا یک میلیون باشد.');
        $available = array_key_exists('available',$data) ? (bool)$data['available'] : $stock > 0;
        $pdo = db();
        $pdo->beginTransaction();
        try {
            $find = $pdo->prepare('SELECT id,stock_quantity,is_available FROM products WHERE public_id=:id LIMIT 1 FOR UPDATE');
            $find->execute([':id'=>$inventoryMatch[1]]);
            $product = $find->fetch();
            if (!$product) { $pdo->rollBack(); api_error(404,'PRODUCT_NOT_FOUND','محصول پیدا نشد. ابتدا کاتالوگ را همگام‌سازی کنید.'); }
            $update = $pdo->prepare('UPDATE products SET stock_quantity=:stock,is_available=:available WHERE id=:id');
            $update->execute([':stock'=>$stock,':available'=>$available?1:0,':id'=>(int)$product['id']]);
            $audit = $pdo->prepare("INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_public_id,before_json,after_json,ip_address,user_agent) VALUES (:admin,'product.inventory.updated','product',:entity,:before,:after,:ip,:agent)");
            $audit->execute([
                ':admin'=>(int)$admin['id'],':entity'=>$inventoryMatch[1],
                ':before'=>json_encode(['stock'=>(int)$product['stock_quantity'],'available'=>(bool)$product['is_available']]),
                ':after'=>json_encode(['stock'=>$stock,'available'=>$available]),
                ':ip'=>substr((string)($_SERVER['REMOTE_ADDR']??''),0,45),
                ':agent'=>substr((string)($_SERVER['HTTP_USER_AGENT']??''),0,500),
            ]);
            $pdo->commit();
            api_ok(['productId'=>$inventoryMatch[1],'stock'=>$stock,'available'=>$available]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($path === '/admin/media' && $method === 'GET') {
        require_auth('admin');
        $stmt = db()->query('SELECT public_id AS id,original_name AS name,relative_path AS path,mime_type AS mimeType,file_size AS fileSize,width,height,alt_text AS altText,created_at AS createdAt FROM media_files ORDER BY created_at DESC LIMIT 500');
        api_ok($stmt->fetchAll());
    }
    if ($path === '/admin/media/upload' && $method === 'POST') {
        $admin = require_auth('admin');
        require_csrf();
        if (empty($_FILES['file']) || !is_array($_FILES['file'])) api_error(422,'FILE_REQUIRED','یک فایل برای بارگذاری انتخاب کنید.');
        $file = $_FILES['file'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) api_error(422,'UPLOAD_FAILED','بارگذاری فایل با خطا مواجه شد.');
        if ((int)$file['size'] < 1 || (int)$file['size'] > 8*1024*1024) api_error(413,'FILE_TOO_LARGE','حداکثر حجم فایل ۸ مگابایت است.');
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file((string)$file['tmp_name']);
        $allowed = ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp','image/gif'=>'gif'];
        if (!isset($allowed[$mime])) api_error(415,'UNSUPPORTED_FILE_TYPE','فقط تصویرهای JPG، PNG، WebP و GIF مجاز هستند.');
        $dimensions = @getimagesize((string)$file['tmp_name']);
        if (!$dimensions || (int)$dimensions[0] > 12000 || (int)$dimensions[1] > 12000) api_error(422,'INVALID_IMAGE','فایل تصویر معتبر نیست یا ابعاد آن بیش از حد مجاز است.');
        $uploadsDir = dirname(__DIR__) . '/uploads';
        if (!is_dir($uploadsDir) && !mkdir($uploadsDir,0755,true) && !is_dir($uploadsDir)) api_error(500,'UPLOAD_STORAGE_UNAVAILABLE','فضای ذخیره فایل در دسترس نیست.');
        $storedName = bin2hex(random_bytes(18)) . '.' . $allowed[$mime];
        $target = $uploadsDir . '/' . $storedName;
        if (!move_uploaded_file((string)$file['tmp_name'],$target)) api_error(500,'UPLOAD_MOVE_FAILED','ذخیره فایل انجام نشد.');
        $relativePath = '/uploads/' . $storedName;
        $alt = trim((string)($_POST['altText'] ?? ''));
        $insert = db()->prepare('INSERT INTO media_files (public_id,original_name,stored_name,relative_path,mime_type,file_size,width,height,alt_text,uploaded_by) VALUES (:public,:original,:stored,:path,:mime,:size,:width,:height,:alt,:admin)');
        $publicId = public_uuid();
        $insert->execute([
            ':public'=>$publicId, ':original'=>substr(basename((string)$file['name']),0,255), ':stored'=>$storedName,
            ':path'=>$relativePath, ':mime'=>$mime, ':size'=>(int)$file['size'], ':width'=>(int)$dimensions[0],
            ':height'=>(int)$dimensions[1], ':alt'=>mb_substr($alt,0,500), ':admin'=>(int)$admin['id'],
        ]);
        api_ok(['id'=>$publicId,'name'=>basename((string)$file['name']),'path'=>$relativePath,'mimeType'=>$mime,'width'=>(int)$dimensions[0],'height'=>(int)$dimensions[1],'altText'=>$alt],201);
    }
    if (preg_match('#^/admin/media/([a-f0-9-]+)$#',$path,$mediaMatch) && $method === 'DELETE') {
        $admin = require_auth('admin');
        require_csrf();
        $pdo = db();
        $find = $pdo->prepare('SELECT relative_path FROM media_files WHERE public_id=:id LIMIT 1');
        $find->execute([':id'=>$mediaMatch[1]]);
        $relativePath = $find->fetchColumn();
        if (!$relativePath) api_error(404,'MEDIA_NOT_FOUND','فایل رسانه پیدا نشد.');
        $delete = $pdo->prepare('DELETE FROM media_files WHERE public_id=:id');
        $delete->execute([':id'=>$mediaMatch[1]]);
        if (str_starts_with((string)$relativePath,'/uploads/')) {
            $filePath = dirname(__DIR__) . $relativePath;
            if (is_file($filePath)) @unlink($filePath);
        }
        $audit = $pdo->prepare("INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_public_id,ip_address,user_agent) VALUES (:admin,'media.deleted','media',:entity,:ip,:agent)");
        $audit->execute([':admin'=>(int)$admin['id'],':entity'=>$mediaMatch[1],':ip'=>substr((string)($_SERVER['REMOTE_ADDR']??''),0,45),':agent'=>substr((string)($_SERVER['HTTP_USER_AGENT']??''),0,500)]);
        api_ok(['deleted'=>true]);
    }

    if ($path === '/admin/contact-messages' && $method === 'GET') {
        require_auth('admin');
        $page = max(1,(int)($_GET['page'] ?? 1));
        $limit = min(100,max(1,(int)($_GET['limit'] ?? 50)));
        $offset = ($page-1)*$limit;
        $total = (int)db()->query('SELECT COUNT(*) FROM contact_messages')->fetchColumn();
        $stmt = db()->prepare('SELECT public_id AS id,sender_name AS senderName,sender_contact AS senderContact,subject,message,status,admin_note AS adminNote,created_at AS createdAt FROM contact_messages ORDER BY created_at DESC LIMIT :limit OFFSET :offset');
        $stmt->bindValue(':limit',$limit,PDO::PARAM_INT);
        $stmt->bindValue(':offset',$offset,PDO::PARAM_INT);
        $stmt->execute();
        api_ok($stmt->fetchAll(),200,['page'=>$page,'limit'=>$limit,'total'=>$total,'pages'=>(int)ceil($total/$limit)]);
    }
    if (preg_match('#^/admin/contact-messages/([A-Za-z0-9_-]+)$#',$path,$messageMatch) && $method === 'PATCH') {
        $admin = require_auth('admin');
        require_csrf();
        $data = json_body();
        $status = (string)($data['status'] ?? '');
        $allowed = ['new','read','replied','archived','spam'];
        if (!in_array($status,$allowed,true)) api_error(422,'INVALID_MESSAGE_STATUS','وضعیت پیام معتبر نیست.');
        $note = trim((string)($data['adminNote'] ?? ''));
        if (mb_strlen($note)>5000) api_error(422,'INVALID_ADMIN_NOTE','یادداشت مدیر بیش از حد طولانی است.');
        $pdo = db();
        $find = $pdo->prepare('SELECT status,admin_note FROM contact_messages WHERE public_id=:id LIMIT 1');
        $find->execute([':id'=>$messageMatch[1]]);
        $before = $find->fetch();
        if (!$before) api_error(404,'MESSAGE_NOT_FOUND','پیام پیدا نشد.');
        $update = $pdo->prepare('UPDATE contact_messages SET status=:status,admin_note=:note WHERE public_id=:id');
        $update->execute([':status'=>$status,':note'=>$note!==''?$note:null,':id'=>$messageMatch[1]]);
        $audit = $pdo->prepare("INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_public_id,before_json,after_json,ip_address,user_agent) VALUES (:admin,'contact_message.updated','contact_message',:entity,:before,:after,:ip,:agent)");
        $audit->execute([
            ':admin'=>(int)$admin['id'],':entity'=>$messageMatch[1],
            ':before'=>json_encode($before,JSON_UNESCAPED_UNICODE),':after'=>json_encode(['status'=>$status,'adminNote'=>$note],JSON_UNESCAPED_UNICODE),
            ':ip'=>substr((string)($_SERVER['REMOTE_ADDR']??''),0,45),':agent'=>substr((string)($_SERVER['HTTP_USER_AGENT']??''),0,500),
        ]);
        api_ok(['id'=>$messageMatch[1],'status'=>$status,'adminNote'=>$note]);
    }

    if ($path === '/admin/custom-requests' && $method === 'GET') {
        require_auth('admin');
        $stmt = db()->query("SELECT cr.public_id AS id,cr.customer_name AS customerName,cr.customer_phone AS customerPhone,cr.customer_email AS customerEmail,cr.status,cr.created_at AS createdAt,p.title AS productTitle,cr.request_payload_json FROM custom_requests cr LEFT JOIN products p ON p.public_id=cr.product_public_id ORDER BY cr.created_at DESC LIMIT 300");
        $requests = $stmt->fetchAll();
        foreach ($requests as &$request) {
            $payload = json_decode((string)$request['request_payload_json'],true) ?: [];
            $request['code'] = $request['id'];
            $request['details'] = (string)($payload['details'] ?? '');
            $request['note'] = (string)($payload['note'] ?? '');
            $request['quantity'] = (int)($payload['quantity'] ?? 0);
            $request['productTitle'] = $request['productTitle'] ?: (string)($payload['productTitle'] ?? 'درخواست عمومی');
            $request['customerName'] = $request['customerName'] ?: 'مشتری مهمان';
            $request['date'] = (string)$request['createdAt'];
            unset($request['request_payload_json'],$request['createdAt']);
        }
        unset($request);
        api_ok($requests);
    }
    if (preg_match('#^/admin/custom-requests/([A-Za-z0-9_-]+)$#',$path,$customRequestMatch) && $method === 'DELETE') {
        $admin = require_auth('admin');
        require_csrf();
        $delete = db()->prepare('DELETE FROM custom_requests WHERE public_id=:id');
        $delete->execute([':id'=>$customRequestMatch[1]]);
        if ($delete->rowCount()<1) api_error(404,'CUSTOM_REQUEST_NOT_FOUND','درخواست پیدا نشد.');
        $audit = db()->prepare("INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_public_id,ip_address,user_agent) VALUES (:admin,'custom_request.deleted','custom_request',:entity,:ip,:agent)");
        $audit->execute([':admin'=>(int)$admin['id'],':entity'=>$customRequestMatch[1],':ip'=>substr((string)($_SERVER['REMOTE_ADDR']??''),0,45),':agent'=>substr((string)($_SERVER['HTTP_USER_AGENT']??''),0,500)]);
        api_ok(['deleted'=>true]);
    }

    if ($path === '/admin/catalog/sync' && $method === 'POST') {
        $admin = require_auth('admin');
        require_csrf();
        $data = json_body();
        $categories = is_array($data['categories'] ?? null) ? $data['categories'] : [];
        $products = is_array($data['products'] ?? null) ? $data['products'] : [];
        $journal = is_array($data['journal'] ?? null) ? $data['journal'] : [];
        $campaigns = is_array($data['campaigns'] ?? null) ? $data['campaigns'] : [];
        if (count($categories) > 500 || count($products) > 2000 || count($journal) > 500 || count($campaigns) > 500) {
            api_error(413, 'SYNC_LIMIT_EXCEEDED', 'حجم داده‌های همگام‌سازی بیش از حد مجاز است.');
        }
        $pdo = db();
        $pdo->beginTransaction();
        try {
            $categoryUpsert = $pdo->prepare("INSERT INTO categories (public_id,slug,name,description,image_path,art_preset,layout_class,sort_order,filter_attributes_json,is_active) VALUES (:public,:slug,:name,:description,:image,:preset,:layout,:sort,:filters,:active) ON DUPLICATE KEY UPDATE slug=VALUES(slug),name=VALUES(name),description=VALUES(description),image_path=VALUES(image_path),art_preset=VALUES(art_preset),layout_class=VALUES(layout_class),sort_order=VALUES(sort_order),filter_attributes_json=VALUES(filter_attributes_json),is_active=VALUES(is_active)");
            foreach ($categories as $c) {
                if (!is_array($c)) continue;
                $id = trim((string)($c['id'] ?? ''));
                $name = trim((string)($c['name'] ?? ''));
                $slug = trim((string)($c['slug'] ?? $id));
                if ($id === '' || $name === '' || $slug === '') continue;
                $categoryUpsert->execute([
                    ':public'=>$id, ':slug'=>$slug, ':name'=>$name, ':description'=>$c['description'] ?? null,
                    ':image'=>$c['image'] ?? null, ':preset'=>$c['artPreset'] ?? null, ':layout'=>$c['layoutClass'] ?? null,
                    ':sort'=>(int)($c['order'] ?? $c['sortOrder'] ?? 0),
                    ':filters'=>isset($c['filterAttributes']) ? json_encode($c['filterAttributes'], JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES) : null,
                    ':active'=>($c['active'] ?? true) ? 1 : 0,
                ]);
            }
            $categoryParent = $pdo->prepare('UPDATE categories child JOIN categories parent ON parent.public_id=:parent SET child.parent_id=parent.id WHERE child.public_id=:child');
            foreach ($categories as $c) {
                if (is_array($c) && !empty($c['id']) && !empty($c['parentId'])) {
                    $categoryParent->execute([':parent'=>(string)$c['parentId'], ':child'=>(string)$c['id']]);
                }
            }

            $productUpsert = $pdo->prepare("INSERT INTO products (public_id,category_id,sku,slug,title,description,product_type,material_code,material_label,price_toman,old_price_toman,stock_quantity,is_available,is_featured,is_new,is_best_seller,is_customizable,ready_to_ship,shipping_days,dimensions,weight_label,shipping_note,lead_time_json,image_path,art_preset,masonry_ratio,collections_json,colors_json,sizes_json,size_prices_json,extra_attributes_json,status,sort_order) VALUES (:public,:category,:sku,:slug,:title,:description,:type,:material,:materialLabel,:price,:oldPrice,:stock,:available,:featured,:isNew,:best,:customizable,:ready,:days,:dimensions,:weight,:shippingNote,:lead,:image,:preset,:ratio,:collections,:colors,:sizes,:sizePrices,:extra,:status,:sort) ON DUPLICATE KEY UPDATE category_id=VALUES(category_id),sku=VALUES(sku),slug=VALUES(slug),title=VALUES(title),description=VALUES(description),product_type=VALUES(product_type),material_code=VALUES(material_code),material_label=VALUES(material_label),price_toman=VALUES(price_toman),old_price_toman=VALUES(old_price_toman),is_featured=VALUES(is_featured),is_new=VALUES(is_new),is_best_seller=VALUES(is_best_seller),is_customizable=VALUES(is_customizable),ready_to_ship=VALUES(ready_to_ship),shipping_days=VALUES(shipping_days),dimensions=VALUES(dimensions),weight_label=VALUES(weight_label),shipping_note=VALUES(shipping_note),lead_time_json=VALUES(lead_time_json),image_path=VALUES(image_path),art_preset=VALUES(art_preset),masonry_ratio=VALUES(masonry_ratio),collections_json=VALUES(collections_json),colors_json=VALUES(colors_json),sizes_json=VALUES(sizes_json),size_prices_json=VALUES(size_prices_json),extra_attributes_json=VALUES(extra_attributes_json),status=VALUES(status),sort_order=VALUES(sort_order)");
            $categoryLookup = $pdo->prepare('SELECT id FROM categories WHERE public_id=:id LIMIT 1');
            $mediaDelete = $pdo->prepare('DELETE FROM product_media WHERE product_id=(SELECT id FROM products WHERE public_id=:id)');
            $mediaInsert = $pdo->prepare('INSERT INTO product_media (product_id,media_type,file_path,art_preset,alt_text,sort_order,metadata_json) SELECT id,:type,:path,:preset,:alt,:sort,:meta FROM products WHERE public_id=:id');
            foreach ($products as $p) {
                if (!is_array($p)) continue;
                $id = trim((string)($p['id'] ?? ''));
                $title = trim((string)($p['title'] ?? ''));
                if ($id === '' || $title === '') continue;
                $slug = trim((string)($p['slug'] ?? $id));
                $categoryId = null;
                if (!empty($p['category'])) {
                    $categoryLookup->execute([':id'=>(string)$p['category']]);
                    $categoryId = $categoryLookup->fetchColumn() ?: null;
                }
                $price = max(0,(int)($p['price'] ?? 0));
                $oldPrice = isset($p['oldPrice']) && $p['oldPrice'] !== '' ? max(0,(int)$p['oldPrice']) : null;
                $productStatus = (string)($p['status'] ?? 'published');
                $status = in_array($productStatus, ['draft','published','archived'], true) ? $productStatus : 'published';
                $productUpsert->execute([
                    ':public'=>$id, ':category'=>$categoryId, ':sku'=>($p['code'] ?? null) ?: null, ':slug'=>$slug, ':title'=>$title,
                    ':description'=>$p['description'] ?? null, ':type'=>$p['productType'] ?? null,
                    ':material'=>$p['material'] ?? null, ':materialLabel'=>$p['materialLabel'] ?? null,
                    ':price'=>$price, ':oldPrice'=>$oldPrice, ':stock'=>max(0,(int)($p['stock'] ?? 0)),
                    ':available'=>($p['available'] ?? true) ? 1 : 0, ':featured'=>!empty($p['featured']) ? 1 : 0,
                    ':isNew'=>!empty($p['isNew']) ? 1 : 0, ':best'=>!empty($p['bestSeller']) ? 1 : 0,
                    ':customizable'=>!empty($p['customizable']) ? 1 : 0, ':ready'=>!empty($p['readyToShip']) ? 1 : 0,
                    ':days'=>max(0,(int)($p['shippingDays'] ?? 0)), ':dimensions'=>$p['dimensions'] ?? null,
                    ':weight'=>$p['weight'] ?? null, ':shippingNote'=>$p['shippingNote'] ?? null,
                    ':lead'=>isset($p['leadTime']) ? json_encode($p['leadTime'],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES) : null,
                    ':image'=>$p['image'] ?? null, ':preset'=>$p['artPreset'] ?? null, ':ratio'=>$p['masonryRatio'] ?? null,
                    ':collections'=>json_encode($p['collections'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':colors'=>json_encode($p['colors'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':sizes'=>json_encode($p['sizes'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':sizePrices'=>json_encode($p['sizePrices'] ?? new stdClass(),JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':extra'=>json_encode($p['extraAttributes'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':status'=>$status, ':sort'=>(int)($p['sortOrder'] ?? 0),
                ]);
                $mediaDelete->execute([':id'=>$id]);
                foreach (($p['gallery'] ?? []) as $idx=>$m) {
                    if (!is_array($m)) continue;
                    $type = in_array(($m['type'] ?? 'image'), ['image','art','video'], true) ? $m['type'] : 'image';
                    $mediaInsert->execute([
                        ':id'=>$id, ':type'=>$type, ':path'=>$m['src'] ?? null, ':preset'=>$m['preset'] ?? null,
                        ':alt'=>substr((string)($m['alt'] ?? ''),0,500), ':sort'=>(int)$idx,
                        ':meta'=>isset($m['metadata']) ? json_encode($m['metadata'],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES) : null,
                    ]);
                }
            }

            $journalUpsert = $pdo->prepare("INSERT INTO journal_articles (public_id,slug,title,category,excerpt,content_json,image_path,date_label,read_time_label,status,sort_order) VALUES (:public,:slug,:title,:category,:excerpt,:content,:image,:date,:readTime,:status,:sort) ON DUPLICATE KEY UPDATE slug=VALUES(slug),title=VALUES(title),category=VALUES(category),excerpt=VALUES(excerpt),content_json=VALUES(content_json),image_path=VALUES(image_path),date_label=VALUES(date_label),read_time_label=VALUES(read_time_label),status=VALUES(status),sort_order=VALUES(sort_order)");
            foreach ($journal as $article) {
                if (!is_array($article)) continue;
                $id=trim((string)($article['id'] ?? '')); $title=trim((string)($article['title'] ?? ''));
                if ($id==='' || $title==='') continue;
                $journalUpsert->execute([
                    ':public'=>$id, ':slug'=>trim((string)($article['slug'] ?? $id)), ':title'=>$title,
                    ':category'=>$article['category'] ?? null, ':excerpt'=>$article['excerpt'] ?? null,
                    ':content'=>json_encode($article['content'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':image'=>$article['image'] ?? null, ':date'=>$article['date'] ?? null,
                    ':readTime'=>$article['readTime'] ?? null, ':status'=>in_array(($article['status'] ?? 'published'),['draft','published','archived'],true)?($article['status'] ?? 'published'):'published',
                    ':sort'=>(int)($article['order'] ?? 0),
                ]);
            }

            $campaignUpsert = $pdo->prepare("INSERT INTO discount_campaigns (public_id,title,description,application,discount_type,value,max_discount_toman,scope,is_active,is_stackable,priority,min_order_toman,min_quantity,starts_at,ends_at,max_total_usage,max_usage_per_customer,first_purchase_only,eligible_products_json,excluded_products_json,eligible_categories_json,eligible_customers_json,used_count,total_discount_granted_toman,revenue_generated_toman,orders_count) VALUES (:public,:title,:description,:application,:type,:value,:maxDiscount,:scope,:active,:stackable,:priority,:minOrder,:minQty,:starts,:ends,:maxUsage,:perCustomer,:firstOnly,:eligibleProducts,:excludedProducts,:eligibleCategories,:eligibleCustomers,:used,:discountGranted,:revenue,:orders) ON DUPLICATE KEY UPDATE title=VALUES(title),description=VALUES(description),application=VALUES(application),discount_type=VALUES(discount_type),value=VALUES(value),max_discount_toman=VALUES(max_discount_toman),scope=VALUES(scope),is_active=VALUES(is_active),is_stackable=VALUES(is_stackable),priority=VALUES(priority),min_order_toman=VALUES(min_order_toman),min_quantity=VALUES(min_quantity),starts_at=VALUES(starts_at),ends_at=VALUES(ends_at),max_total_usage=VALUES(max_total_usage),max_usage_per_customer=VALUES(max_usage_per_customer),first_purchase_only=VALUES(first_purchase_only),eligible_products_json=VALUES(eligible_products_json),excluded_products_json=VALUES(excluded_products_json),eligible_categories_json=VALUES(eligible_categories_json),eligible_customers_json=VALUES(eligible_customers_json)");
            $couponDisable = $pdo->prepare('UPDATE discount_coupons SET is_active=0 WHERE campaign_id=(SELECT id FROM discount_campaigns WHERE public_id=:id)');
            $couponUpsert = $pdo->prepare('INSERT INTO discount_coupons (campaign_id,code,is_active,max_usage,used_count) SELECT c.id,:code,:active,:maxUsage,:used FROM discount_campaigns c WHERE c.public_id=:public ON DUPLICATE KEY UPDATE campaign_id=VALUES(campaign_id),is_active=VALUES(is_active),max_usage=VALUES(max_usage)');
            foreach ($campaigns as $campaign) {
                if (!is_array($campaign)) continue;
                $id=trim((string)($campaign['id'] ?? '')); $title=trim((string)($campaign['title'] ?? ''));
                if ($id==='' || $title==='') continue;
                $appCandidate=(string)($campaign['application'] ?? 'coupon');
                $app=in_array($appCandidate,['coupon','automatic'],true)?$appCandidate:'coupon';
                $type=($campaign['type'] ?? 'percent')==='fixed'?'fixed':'percent';
                $scopeCandidate=(string)($campaign['scope'] ?? 'store');
                $scope=in_array($scopeCandidate,['store','products','categories'],true)?$scopeCandidate:'store';
                $dateTime = static function($date,$time) { if (!$date) return null; $time=preg_match('/^\d{2}:\d{2}$/',(string)$time)?$time:'00:00'; return $date.' '.$time.':00'; };
                $campaignUpsert->execute([
                    ':public'=>$id, ':title'=>$title, ':description'=>$campaign['description'] ?? null, ':application'=>$app,
                    ':type'=>$type, ':value'=>max(0,(int)($campaign['value'] ?? 0)), ':maxDiscount'=>max(0,(int)($campaign['maxDiscountAmount'] ?? 0)),
                    ':scope'=>$scope, ':active'=>!empty($campaign['active'])?1:0, ':stackable'=>!empty($campaign['stackable'])?1:0,
                    ':priority'=>(int)($campaign['priority'] ?? 50), ':minOrder'=>max(0,(int)($campaign['minOrderAmount'] ?? 0)),
                    ':minQty'=>max(1,(int)($campaign['minQuantity'] ?? 1)), ':starts'=>$dateTime($campaign['startDate'] ?? '',$campaign['startTime'] ?? '00:00'),
                    ':ends'=>$dateTime($campaign['endDate'] ?? '',$campaign['endTime'] ?? '23:59'),
                    ':maxUsage'=>max(0,(int)($campaign['maxTotalUsage'] ?? 0)), ':perCustomer'=>max(0,(int)($campaign['maxUsagePerCustomer'] ?? 0)),
                    ':firstOnly'=>!empty($campaign['firstPurchaseOnly'])?1:0,
                    ':eligibleProducts'=>json_encode($campaign['eligibleProducts'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':excludedProducts'=>json_encode($campaign['excludedProducts'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':eligibleCategories'=>json_encode($campaign['eligibleCategories'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':eligibleCustomers'=>json_encode($campaign['eligibleCustomers'] ?? [],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
                    ':used'=>max(0,(int)($campaign['usedCount'] ?? 0)), ':discountGranted'=>max(0,(int)($campaign['totalDiscountGranted'] ?? 0)),
                    ':revenue'=>max(0,(int)($campaign['revenueGenerated'] ?? 0)), ':orders'=>max(0,(int)($campaign['ordersCount'] ?? 0)),
                ]);
                $couponDisable->execute([':id'=>$id]);
                foreach (($campaign['coupons'] ?? []) as $coupon) {
                    if (!is_array($coupon)) continue;
                    $code=strtoupper(trim((string)($coupon['code'] ?? '')));
                    if ($code==='') continue;
                    $couponUpsert->execute([
                        ':code'=>$code, ':active'=>($coupon['active'] ?? true)?1:0,
                        ':maxUsage'=>max(0,(int)($coupon['maxUsage'] ?? 0)), ':used'=>max(0,(int)($coupon['usedCount'] ?? 0)), ':public'=>$id,
                    ]);
                }
            }

            $settingsMap = [
                'site_settings'=>$data['siteSettings'] ?? null,
                'discount_settings'=>$data['discountSettings'] ?? null,
                'homepage_config'=>$data['homepageConfig'] ?? null,
                'theme_config'=>$data['themeConfig'] ?? null,
                'seo_settings'=>$data['seoSettings'] ?? null,
                'seo_pages'=>$data['seoPages'] ?? null,
                'seo_redirects'=>$data['seoRedirects'] ?? null,
                'trust_modal'=>$data['trustModal'] ?? null,
                'customize_button'=>$data['customizeButton'] ?? null,
            ];
            $settingUpsert = $pdo->prepare('INSERT INTO site_settings (setting_key,setting_value_json) VALUES (:key,:value) ON DUPLICATE KEY UPDATE setting_value_json=VALUES(setting_value_json)');
            foreach ($settingsMap as $key=>$value) {
                if ($value !== null) $settingUpsert->execute([':key'=>$key, ':value'=>json_encode($value,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)]);
            }
            $audit = $pdo->prepare("INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_public_id,after_json,ip_address,user_agent) VALUES (:admin,'catalog.full_sync','catalog',NULL,:after,:ip,:agent)");
            $audit->execute([
                ':admin'=>(int)$admin['id'],
                ':after'=>json_encode(['categories'=>count($categories),'products'=>count($products),'journal'=>count($journal),'campaigns'=>count($campaigns)],JSON_UNESCAPED_UNICODE),
                ':ip'=>substr((string)($_SERVER['REMOTE_ADDR'] ?? ''),0,45),
                ':agent'=>substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''),0,500),
            ]);
            $pdo->commit();
            api_ok(['categories'=>count($categories),'products'=>count($products),'journal'=>count($journal),'campaigns'=>count($campaigns)]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($path === '/discounts' && $method === 'GET') {
        $pdo = db();
        $campaignRows = $pdo->query("SELECT id,public_id,title,description,application,discount_type,value,max_discount_toman,scope,is_active,is_stackable,priority,min_order_toman,min_quantity,starts_at,ends_at,max_total_usage,max_usage_per_customer,first_purchase_only,eligible_products_json,excluded_products_json,eligible_categories_json,used_count FROM discount_campaigns WHERE is_active=1 ORDER BY priority ASC,id ASC")->fetchAll();
        $couponStmt = $pdo->prepare('SELECT code,is_active,max_usage,used_count FROM discount_coupons WHERE campaign_id=:campaign ORDER BY id ASC');
        $campaigns = [];
        foreach ($campaignRows as $row) {
            $couponStmt->execute([':campaign'=>(int)$row['id']]);
            $coupons = [];
            foreach ($couponStmt->fetchAll() as $coupon) {
                if (!(bool)$coupon['is_active']) continue;
                $coupons[] = ['code'=>$coupon['code'],'active'=>true,'maxUsage'=>(int)$coupon['max_usage'],'usedCount'=>(int)$coupon['used_count']];
            }
            $starts = $row['starts_at'] ? new DateTimeImmutable((string)$row['starts_at']) : null;
            $ends = $row['ends_at'] ? new DateTimeImmutable((string)$row['ends_at']) : null;
            $campaigns[] = [
                'id'=>$row['public_id'],'title'=>$row['title'],'description'=>$row['description'],
                'application'=>$row['application'],'type'=>$row['discount_type'],'value'=>(int)$row['value'],
                'maxDiscountAmount'=>(int)$row['max_discount_toman'],'scope'=>$row['scope'],'active'=>(bool)$row['is_active'],
                'stackable'=>(bool)$row['is_stackable'],'priority'=>(int)$row['priority'],
                'minOrderAmount'=>(int)$row['min_order_toman'],'minQuantity'=>(int)$row['min_quantity'],
                'startDate'=>$starts ? $starts->format('Y-m-d') : '', 'startTime'=>$starts ? $starts->format('H:i') : '00:00',
                'endDate'=>$ends ? $ends->format('Y-m-d') : '', 'endTime'=>$ends ? $ends->format('H:i') : '23:59',
                'maxTotalUsage'=>(int)$row['max_total_usage'],'maxUsagePerCustomer'=>(int)$row['max_usage_per_customer'],
                'firstPurchaseOnly'=>(bool)$row['first_purchase_only'],
                'eligibleProducts'=>json_decode((string)$row['eligible_products_json'],true) ?: [],
                'excludedProducts'=>json_decode((string)$row['excluded_products_json'],true) ?: [],
                'eligibleCategories'=>json_decode((string)$row['eligible_categories_json'],true) ?: [],
                'eligibleCustomers'=>[],'usedCount'=>(int)$row['used_count'],'coupons'=>$coupons,
            ];
        }
        $settingsStmt = $pdo->prepare('SELECT setting_value_json FROM site_settings WHERE setting_key=:key LIMIT 1');
        $settingsStmt->execute([':key'=>'discount_settings']);
        $discountSettings = json_decode((string)($settingsStmt->fetchColumn() ?: '{}'),true) ?: [];
        api_ok(['campaigns'=>$campaigns,'settings'=>$discountSettings]);
    }

    if ($path === '/site-config' && $method === 'GET') {
        $keys = ['site_settings','discount_settings','homepage_config','theme_config','seo_settings','seo_pages','seo_redirects','trust_modal','customize_button'];
        $stmt = db()->prepare('SELECT setting_key, setting_value_json FROM site_settings WHERE setting_key IN (' . implode(',', array_fill(0, count($keys), '?')) . ')');
        $stmt->execute($keys);
        $config = [];
        foreach ($stmt->fetchAll() as $row) {
            $config[$row['setting_key']] = json_decode((string)$row['setting_value_json'], true);
        }
        api_ok($config);
    }

    if ($path === '/custom-requests' && $method === 'POST') {
        require_csrf();
        $data = json_body();
        $name = trim((string)($data['customerName'] ?? ''));
        $phone = normalize_digits(trim((string)($data['customerPhone'] ?? '')));
        $email = strtolower(trim((string)($data['customerEmail'] ?? '')));
        $productId = trim((string)($data['productId'] ?? ''));
        $details = trim((string)($data['details'] ?? ''));
        $note = trim((string)($data['note'] ?? ''));
        $quantity = max(0,(int)($data['quantity'] ?? 0));
        $errors = [];
        if ($name !== '' && mb_strlen($name) > 190) $errors['customerName'] = 'نام بیش از حد طولانی است.';
        if (!preg_match('/^09[0-9]{9}$/',$phone)) $errors['customerPhone'] = 'شماره موبایل معتبر ایران وارد کنید.';
        if ($email !== '' && (!filter_var($email,FILTER_VALIDATE_EMAIL) || strlen($email)>190)) $errors['customerEmail'] = 'ایمیل معتبر نیست.';
        if (mb_strlen($details)<10 || mb_strlen($details)>10000) $errors['details'] = 'توضیحات درخواست باید بین ۱۰ تا ۱۰۰۰۰ نویسه باشد.';
        if (mb_strlen($note)>1000) $errors['note'] = 'توضیحات تکمیلی بیش از حد طولانی است.';
        if ($quantity>100000) $errors['quantity'] = 'تعداد درخواستی معتبر نیست.';
        if ($errors) api_error(422,'VALIDATION_ERROR','اطلاعات درخواست را بررسی کنید.',$errors);
        $product = null;
        if ($productId !== '') {
            $productStmt = db()->prepare("SELECT public_id,title FROM products WHERE public_id=:id AND status='published' LIMIT 1");
            $productStmt->execute([':id'=>$productId]);
            $product = $productStmt->fetch();
            if (!$product) api_error(404,'PRODUCT_NOT_FOUND','محصول انتخاب‌شده پیدا نشد.');
        }
        $user = current_user();
        if ($user && $user['role'] !== 'customer') $user = null;
        $requestId = 'CST-' . strtoupper(bin2hex(random_bytes(4)));
        $insert = db()->prepare('INSERT INTO custom_requests (public_id,user_id,customer_name,customer_phone,customer_email,product_public_id,request_payload_json,status) VALUES (:public,:user,:name,:phone,:email,:product,:payload,\'new\')');
        $insert->execute([
            ':public'=>$requestId, ':user'=>$user ? (int)$user['id'] : null, ':name'=>$name !== '' ? $name : null,
            ':phone'=>$phone, ':email'=>$email !== '' ? $email : null, ':product'=>$product['public_id'] ?? null,
            ':payload'=>json_encode(['details'=>$details,'note'=>$note,'quantity'=>$quantity,'productTitle'=>$product['title'] ?? null],JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),
        ]);
        api_ok(['requestId'=>$requestId,'status'=>'new'],201);
    }

    if ($path === '/health' && $method === 'GET') {
        try {
            db()->query('SELECT 1');
        } catch (Throwable $e) {
            api_error(503,'DATABASE_UNAVAILABLE','اتصال پایگاه داده برقرار نیست. تنظیمات config.php و دسترسی دیتابیس را بررسی کنید.');
        }
        api_ok(['status'=>'ok','php'=>PHP_VERSION,'database'=>'ok']);
    }
    if ($path === '/products' && $method === 'GET') {
        $page = max(1, (int)($_GET['page'] ?? 1));
        $limit = min(60, max(1, (int)($_GET['limit'] ?? 24)));
        $offset = ($page - 1) * $limit;
        $where = ["p.status = 'published'", 'p.is_available = 1'];
        $params = [];
        if (!empty($_GET['category'])) {
            $where[] = 'c.public_id = :category';
            $params[':category'] = (string)$_GET['category'];
        }
        if (!empty($_GET['q'])) {
            $where[] = '(p.title LIKE :titleQuery OR p.description LIKE :descriptionQuery)';
            $searchTerm = '%' . substr(trim((string)$_GET['q']), 0, 100) . '%';
            $params[':titleQuery'] = $searchTerm;
            $params[':descriptionQuery'] = $searchTerm;
        }
        $sql = 'SELECT p.*, c.public_id AS category_public_id FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE ' . implode(' AND ', $where) . ' ORDER BY p.sort_order ASC, p.created_at DESC LIMIT :limit OFFSET :offset';
        $stmt = db()->prepare($sql);
        foreach ($params as $key => $value) $stmt->bindValue($key, $value, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        api_ok(array_map('product_payload', $stmt->fetchAll()), 200, ['page' => $page, 'limit' => $limit]);
    }
    if (preg_match('#^/products/([a-zA-Z0-9_-]+)$#', $path, $matches) && $method === 'GET') {
        $stmt = db()->prepare("SELECT p.*, c.public_id AS category_public_id FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.status='published' AND (p.public_id=:id OR p.slug=:slug) LIMIT 1");
        $stmt->execute([':id' => $matches[1], ':slug' => $matches[1]]);
        $row = $stmt->fetch();
        if (!$row) api_error(404, 'PRODUCT_NOT_FOUND', 'محصول موردنظر پیدا نشد.');
        api_ok(attach_product_details(product_payload($row), (int)$row['id']));
    }

    if ($path === '/categories' && $method === 'GET') {
        $stmt = db()->query("SELECT c.public_id AS id, p.public_id AS parentId, c.slug, c.name, c.description, c.image_path AS image, c.art_preset AS artPreset, c.layout_class AS layoutClass, c.sort_order AS category_order, c.filter_attributes_json AS filterAttributes FROM categories c LEFT JOIN categories p ON p.id=c.parent_id WHERE c.is_active=1 ORDER BY c.sort_order ASC, c.name ASC");
        $items = $stmt->fetchAll();
        foreach ($items as &$item) {
            $item['order'] = (int)$item['category_order'];
            unset($item['category_order']);
            $item['filterAttributes'] = $item['filterAttributes'] ? json_decode((string)$item['filterAttributes'], true) : [];
        }
        unset($item);
        api_ok($items);
    }
    if (preg_match('#^/categories/([a-zA-Z0-9_-]+)$#', $path, $matches) && $method === 'GET') {
        $stmt = db()->prepare("SELECT public_id AS id, slug, name, description, image_path AS image, art_preset AS artPreset, layout_class AS layoutClass, sort_order, filter_attributes_json AS filterAttributes FROM categories WHERE is_active=1 AND (public_id=:id OR slug=:slug) LIMIT 1");
        $stmt->execute([':id' => $matches[1], ':slug' => $matches[1]]);
        $category = $stmt->fetch();
        if (!$category) api_error(404, 'CATEGORY_NOT_FOUND', 'دسته‌بندی موردنظر پیدا نشد.');
        $category['order'] = (int)$category['sort_order'];
        unset($category['sort_order']);
        $category['filterAttributes'] = $category['filterAttributes'] ? json_decode((string)$category['filterAttributes'], true) : [];
        api_ok($category);
    }

    if ($path === '/journal' && $method === 'GET') {
        $stmt = db()->query("SELECT public_id AS id, slug, title, category, excerpt, content_json, image_path AS image, date_label AS date, read_time_label AS readTime FROM journal_articles WHERE status='published' ORDER BY sort_order ASC, created_at DESC");
        $items = $stmt->fetchAll();
        foreach ($items as &$item) {
            $item['content'] = $item['content_json'] ? json_decode((string)$item['content_json'], true) : [];
            unset($item['content_json']);
        }
        unset($item);
        api_ok($items);
    }
    if (preg_match('#^/journal/([a-zA-Z0-9_-]+)$#', $path, $matches) && $method === 'GET') {
        $stmt = db()->prepare("SELECT public_id AS id, slug, title, category, excerpt, content_json, image_path AS image, date_label AS date, read_time_label AS readTime FROM journal_articles WHERE slug=:slug AND status='published' LIMIT 1");
        $stmt->execute([':slug' => $matches[1]]);
        $article = $stmt->fetch();
        if (!$article) api_error(404, 'ARTICLE_NOT_FOUND', 'مقاله موردنظر پیدا نشد.');
        $article['content'] = $article['content_json'] ? json_decode((string)$article['content_json'], true) : [];
        unset($article['content_json']);
        api_ok($article);
    }

    if (preg_match('#^/pages/([a-zA-Z0-9_-]+)$#', $path, $matches) && $method === 'GET') {
        $stmt = db()->prepare("SELECT public_id AS id, slug, title, content_json, template_key FROM site_pages WHERE slug=:slug AND status='published' LIMIT 1");
        $stmt->execute([':slug' => $matches[1]]);
        $page = $stmt->fetch();
        if (!$page) api_error(404, 'PAGE_NOT_FOUND', 'صفحه موردنظر پیدا نشد.');
        $page['content'] = $page['content_json'] ? json_decode((string)$page['content_json'], true) : [];
        unset($page['content_json']);
        api_ok($page);
    }
    if ($path === '/contact-messages' && $method === 'POST') {
        $data = json_body();
        $name = trim((string)($data['name'] ?? ''));
        $contact = trim((string)($data['contact'] ?? $data['phone'] ?? ''));
        $subject = trim((string)($data['subject'] ?? ''));
        $message = trim((string)($data['message'] ?? ''));
        $errors = [];
        if ($name === '' || strlen($name) > 760) $errors['name'] = 'نام را به‌درستی وارد کنید.';
        if ($contact === '' || strlen($contact) > 760) $errors['contact'] = 'شماره تماس یا ایمیل را وارد کنید.';
        if ($subject === '' || strlen($subject) > 760) $errors['subject'] = 'موضوع پیام را انتخاب کنید.';
        if ($message === '' || strlen($message) < 5 || strlen($message) > 40000) $errors['message'] = 'متن پیام باید بین ۵ تا ۱۰۰۰۰ نویسه باشد.';
        if ($errors) api_error(422, 'VALIDATION_ERROR', 'لطفاً اطلاعات فرم را بررسی کنید.', $errors);
        $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        $ipHash = hash('sha256', $ip . DB_PASS);
        $rate = db()->prepare("SELECT COUNT(*) FROM contact_messages WHERE ip_hash=:ip AND created_at >= (NOW() - INTERVAL 1 HOUR)");
        $rate->execute([':ip' => $ipHash]);
        if ((int)$rate->fetchColumn() >= 5) api_error(429, 'RATE_LIMITED', 'تعداد پیام‌های ثبت‌شده بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.');
        $publicId = 'msg-' . bin2hex(random_bytes(12));
        $insert = db()->prepare('INSERT INTO contact_messages (public_id,sender_name,sender_contact,subject,message,ip_hash) VALUES (:id,:name,:contact,:subject,:message,:ip)');
        $insert->execute([':id' => $publicId, ':name' => $name, ':contact' => $contact, ':subject' => $subject, ':message' => $message, ':ip' => $ipHash]);
        api_ok(['id' => $publicId, 'message' => 'پیام شما با موفقیت ثبت شد.'], 201);
    }

    // Admin read APIs — every request is role-checked server-side.
    if ($path === '/admin/orders' && $method === 'GET') {
        require_auth('admin');
        $pdo = db();
        $pdo->beginTransaction();
        try { release_expired_order_inventory($pdo); $pdo->commit(); }
        catch (Throwable $e) { if ($pdo->inTransaction()) $pdo->rollBack(); throw $e; }
        $page = max(1, (int)($_GET['page'] ?? 1));
        $limit = min(100, max(1, (int)($_GET['limit'] ?? 25)));
        $offset = ($page - 1) * $limit;
        $status = trim((string)($_GET['status'] ?? ''));
        $where = [];
        $params = [];
        if ($status !== '') {
            $where[] = 'o.status = :status';
            $params[':status'] = $status;
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $count = db()->prepare('SELECT COUNT(*) FROM orders o' . $whereSql);
        $count->execute($params);
        $totalRows = (int)$count->fetchColumn();
        $stmt = db()->prepare(
            'SELECT o.id, o.public_id AS orderId, o.customer_name AS customer, o.customer_email AS email,
                    o.customer_phone AS phone, o.province, o.city, o.address, o.postal_code AS postalCode,
                    o.customer_note AS note, o.order_date_label AS date, o.items_count AS itemsCount,
                    o.subtotal_toman AS subtotal, o.discount_toman AS discountAmount,
                    o.shipping_toman AS shippingCost, o.total_toman AS total,
                    o.applied_discounts_json, o.shipping_method AS shippingMethod,
                    o.payment_method AS paymentMethod, o.status, o.status_label AS statusLabel,
                    o.payment_status AS paymentStatus, o.created_at AS createdAt
             FROM orders o' . $whereSql . ' ORDER BY o.created_at DESC LIMIT :limit OFFSET :offset'
        );
        foreach ($params as $key => $value) $stmt->bindValue($key, $value, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $orders = $stmt->fetchAll();
        $itemsStmt = db()->prepare(
            'SELECT product_public_id AS id, title_snapshot AS title, quantity AS qty,
                    unit_price_toman AS price, line_discount_toman AS discount,
                    color_snapshot AS color, size_snapshot AS size, custom_text_snapshot AS customText
             FROM order_items WHERE order_id = :order ORDER BY id ASC'
        );
        foreach ($orders as &$order) {
            $internalId = (int)$order['id'];
            unset($order['id']);
            foreach (['itemsCount','subtotal','discountAmount','shippingCost','total'] as $field) {
                $order[$field] = (int)$order[$field];
            }
            $order['appliedDiscounts'] = $order['applied_discounts_json']
                ? json_decode((string)$order['applied_discounts_json'], true) : [];
            unset($order['applied_discounts_json']);
            $itemsStmt->execute([':order' => $internalId]);
            $order['items'] = $itemsStmt->fetchAll();
            foreach ($order['items'] as &$item) {
                foreach (['qty','price','discount'] as $field) $item[$field] = (int)$item[$field];
            }
            unset($item);
            $order['statusCode'] = (string)$order['status'];
            $order['statusLabel'] = $order['statusLabel'] ?: match ($order['status']) {
                'pending_payment' => 'در انتظار پرداخت',
                'processing' => 'در حال آماده‌سازی',
                'shipped' => 'ارسال شده',
                'delivered', 'completed' => 'تحویل شده',
                'cancelled' => 'لغو شده',
                default => (string)$order['status'],
            };
            $order['statusKey'] = in_array($order['status'], ['completed','delivered'], true)
                ? 'success' : (in_array($order['status'], ['cancelled','refunded'], true) ? 'danger' : 'warning');
            $order['status'] = $order['statusLabel'];
        }
        unset($order);
        api_ok($orders, 200, ['page' => $page, 'limit' => $limit, 'total' => $totalRows, 'pages' => (int)ceil($totalRows / $limit)]);
    }

    if (preg_match('#^/admin/orders/([A-Za-z0-9-]+)$#', $path, $orderMatch) && $method === 'PATCH') {
        $admin = require_auth('admin');
        require_csrf();
        $data = json_body();
        $nextStatus = trim((string)($data['status'] ?? ''));
        $allowedStatuses = ['pending_payment','processing','shipped','delivered','cancelled'];
        if (!in_array($nextStatus, $allowedStatuses, true)) {
            api_error(422, 'INVALID_ORDER_STATUS', 'وضعیت انتخاب‌شده معتبر نیست.', ['status' => 'وضعیت نامعتبر است.']);
        }

        $pdo = db();
        $pdo->beginTransaction();
        try {
            $find = $pdo->prepare('SELECT id, public_id, status, status_label, payment_status, inventory_released_at FROM orders WHERE public_id=:id LIMIT 1 FOR UPDATE');
            $find->execute([':id' => $orderMatch[1]]);
            $order = $find->fetch();
            if (!$order) {
                $pdo->rollBack();
                api_error(404, 'ORDER_NOT_FOUND', 'سفارش موردنظر پیدا نشد.');
            }
            if (in_array($nextStatus, ['processing','shipped','delivered'], true) && $order['payment_status'] !== 'paid') {
                $pdo->rollBack();
                api_error(409, 'PAYMENT_NOT_CONFIRMED', 'تا زمانی که پرداخت سفارش تأیید نشده باشد، نمی‌توان آن را وارد مرحله آماده‌سازی یا ارسال کرد.');
            }
            $labels = [
                'pending_payment' => 'در انتظار پرداخت',
                'processing' => 'در حال آماده‌سازی',
                'shipped' => 'ارسال شده',
                'delivered' => 'تحویل شده',
                'cancelled' => 'لغو شده',
            ];
            if ($nextStatus === 'cancelled' && $order['status'] === 'pending_payment' && $order['payment_status'] !== 'paid' && $order['inventory_released_at'] === null) {
                release_order_inventory($pdo,(int)$order['id']);
            }
            $before = ['status' => $order['status'], 'statusLabel' => $order['status_label'], 'paymentStatus' => $order['payment_status']];
            $update = $pdo->prepare('UPDATE orders SET status=:status, status_label=:label WHERE id=:id');
            $update->execute([':status' => $nextStatus, ':label' => $labels[$nextStatus], ':id' => (int)$order['id']]);
            $after = ['status' => $nextStatus, 'statusLabel' => $labels[$nextStatus], 'paymentStatus' => $order['payment_status']];
            $audit = $pdo->prepare('INSERT INTO admin_audit_logs (admin_user_id,action,entity_type,entity_public_id,before_json,after_json,ip_address,user_agent) VALUES (:admin,:action,:type,:entity,:before,:after,:ip,:agent)');
            $audit->execute([
                ':admin' => (int)$admin['id'], ':action' => 'order.status.updated', ':type' => 'order',
                ':entity' => $order['public_id'],
                ':before' => json_encode($before, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':after' => json_encode($after, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ':ip' => substr((string)($_SERVER['REMOTE_ADDR'] ?? ''), 0, 45),
                ':agent' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 500),
            ]);
            $pdo->commit();
            api_ok(['orderId' => $order['public_id'], 'status' => $nextStatus, 'statusLabel' => $labels[$nextStatus], 'paymentStatus' => $order['payment_status']]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    if ($path === '/admin/customers' && $method === 'GET') {
        require_auth('admin');
        $page = max(1, (int)($_GET['page'] ?? 1));
        $limit = min(100, max(1, (int)($_GET['limit'] ?? 25)));
        $offset = ($page - 1) * $limit;
        $query = trim((string)($_GET['q'] ?? ''));
        $where = " WHERE u.role = 'customer'";
        $params = [];
        if ($query !== '') {
            $where .= ' AND (u.full_name LIKE :nameQuery OR u.email LIKE :emailQuery OR u.phone LIKE :phoneQuery)';
            $searchTerm = '%' . mb_substr($query, 0, 100) . '%';
            $params[':nameQuery'] = $searchTerm;
            $params[':emailQuery'] = $searchTerm;
            $params[':phoneQuery'] = $searchTerm;
        }
        $count = db()->prepare('SELECT COUNT(*) FROM users u' . $where);
        $count->execute($params);
        $totalRows = (int)$count->fetchColumn();
        $stmt = db()->prepare(
            'SELECT u.public_id AS id, u.full_name AS name, u.email, u.phone, u.is_active AS isActive,
                    u.created_at AS createdAt,\n                    (SELECT ua.city FROM user_addresses ua WHERE ua.user_id=u.id ORDER BY ua.is_default DESC, ua.updated_at DESC, ua.id DESC LIMIT 1) AS city,\n                    COUNT(DISTINCT o.id) AS ordersCount,
                    COALESCE(SUM(CASE WHEN o.payment_status = "paid" THEN o.total_toman ELSE 0 END),0) AS paidTotal
             FROM users u LEFT JOIN orders o ON o.user_id = u.id' . $where . '
             GROUP BY u.id ORDER BY u.created_at DESC LIMIT :limit OFFSET :offset'
        );
        foreach ($params as $key => $value) $stmt->bindValue($key, $value, PDO::PARAM_STR);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $customers = $stmt->fetchAll();
        foreach ($customers as &$customer) {
            $customer['isActive'] = (bool)$customer['isActive'];
            $customer['ordersCount'] = (int)$customer['ordersCount'];
            $customer['paidTotal'] = (int)$customer['paidTotal'];
        }
        unset($customer);
        api_ok($customers, 200, ['page' => $page, 'limit' => $limit, 'total' => $totalRows, 'pages' => (int)ceil($totalRows / $limit)]);
    }

    if ($path === '/' && $method === 'GET') api_ok(['service' => 'DENAVAND API', 'version' => '1.0']);
    api_error(404, 'ROUTE_NOT_FOUND', 'مسیر درخواست‌شده وجود ندارد.');
} catch (Throwable $e) {
    error_log('[DENAVAND API] ' . $e->getMessage());
    api_error(500, 'INTERNAL_ERROR', 'خطای داخلی رخ داده است. لطفاً بعداً دوباره تلاش کنید.');
}
