<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config.php';

ini_set('display_errors', '0');
ini_set('log_errors', '1');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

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

function json_body(): array
{
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($data)) api_error(400, 'INVALID_JSON', 'ساختار اطلاعات ارسالی معتبر نیست.');
    return $data;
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
    if ($path === '/health' && $method === 'GET') {
        api_ok(['status' => 'ok', 'php' => PHP_VERSION, 'database' => 'not_checked']);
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
            $where[] = '(p.title LIKE :query OR p.description LIKE :query)';
            $params[':query'] = '%' . substr(trim((string)$_GET['q']), 0, 100) . '%';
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
    if ($path === '/' && $method === 'GET') api_ok(['service' => 'DENAVAND API', 'version' => '1.0']);
    api_error(404, 'ROUTE_NOT_FOUND', 'مسیر درخواست‌شده وجود ندارد.');
} catch (Throwable $e) {
    error_log('[DENAVAND API] ' . $e->getMessage());
    api_error(500, 'INTERNAL_ERROR', 'خطای داخلی رخ داده است. لطفاً بعداً دوباره تلاش کنید.');
}
