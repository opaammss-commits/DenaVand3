/**
 * DENAVAND — Manual, Rule-Based Advanced SEO Engine (ZERO AI / ZERO External APIs)
 * Pure deterministic module for:
 *  - Input sanitization (Persian UTF-8 slugs, URLs, meta text, GA4/GSC formats)
 *  - Canonical URL resolution & deduplication
 *  - XML Sitemap & robots.txt generation + safety validation
 *  - Schema.org JSON-LD builders using real catalog data only (no fabricated ratings/reviews)
 *  - 301/302 Redirect validation with direct & transitive loop detection
 *  - Rule-based SEO auditing (passed / warnings / errors / suggestions)
 *  - Runtime <head> synchronization for dynamic product/category/article routes
 */

export const DEFAULT_SEO_SETTINGS = {
  siteTitle: 'دِناوند — DENAVAND | اصالت در اوج ظرافت',
  defaultMetaDescription: 'فروشگاه آنلاین آثار دکوراتیو، دیوارکوب‌های چوبی، پلاک‌های حکاکی‌شده و اکسسوری‌های برش دقیق لیزری دِناوند با الهام از معماری ایرانی.',
  siteUrl: 'https://denavand.ir',
  canonicalBaseUrl: 'https://denavand.ir',
  defaultRobots: 'index, follow',
  defaultOgImage: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
  language: 'fa-IR',
  locale: 'fa_IR',
  organizationName: 'دِناوند (DENAVAND)',
  organizationLogo: '/assets/aistudio/Redesigning_luxury_brand_logo_mo__bd38b586_211e02fc.jpg',
  gscVerification: '',
  ga4MeasurementId: '',
  robotsTxt: `User-agent: *
Allow: /
Allow: /css/
Allow: /js/
Allow: /assets/
Allow: /src/assets/
Disallow: /pages/admin.html
Disallow: /pages/account.html
Disallow: /pages/cart.html
Disallow: /pages/checkout.html
Disallow: /pages/wishlist.html
Disallow: /pages/compare.html

Sitemap: https://denavand.ir/sitemap.xml
`
};

export const DEFAULT_STATIC_PAGES_SEO = {
  home: {
    id: 'home',
    type: 'page',
    label: 'صفحه اصلی',
    path: '/',
    seoTitle: 'دِناوند — DENAVAND | آثار دکوراتیو چوبی و معماری ایرانی',
    metaDescription: 'فروشگاه آنلاین آثار دکوراتیو، دیوارکوب‌های چندلایه چوب گردو، اکریلیک مات و برش دقیق لیزری دِناوند. اصالت در اوج ظرافت با امکان شخصی‌سازی.',
    slug: '',
    focusKeyword: 'آثار دکوراتیو چوبی دِناوند',
    keywords: 'دِناوند, دیوارکوب چوبی, دکوراتیو معماری ایرانی, برش لیزری چوب, پلاک چوبی',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'دِناوند — DENAVAND | اصالت در اوج ظرافت',
    ogDescription: 'آثار دکوراتیو چوبی، اکریلیک و برش دقیق لیزری با الهام از معماری ایرانی.',
    ogImage: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
    isCustom: false,
    published: true
  },
  shop: {
    id: 'shop',
    type: 'page',
    label: 'فروشگاه آثار',
    path: '/pages/shop.html',
    seoTitle: 'فروشگاه آثار دکوراتیو چوبی | دِناوند — DENAVAND',
    metaDescription: 'کاتالوگ کامل دیوارکوب‌ها، پلاک‌های چوبی، جاشمعی، عودسوز و هدایای شخصی‌سازی‌شده دِناوند با امکان فیلتر بر اساس متریال و ابعاد.',
    slug: 'فروشگاه',
    focusKeyword: 'فروشگاه دکوراتیو چوبی',
    keywords: 'خرید دیوارکوب چوبی, فروشگاه دِناوند, اکسسوری چوبی مدرن',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'فروشگاه آثار دِناوند',
    ogDescription: 'مجموعه کامل آثار چوبی و برش لیزری دِناوند.',
    ogImage: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
    isCustom: false,
    published: true
  },
  categories: {
    id: 'categories',
    type: 'page',
    label: 'دسته‌بندی محصولات',
    path: '/pages/category.html',
    seoTitle: 'دسته‌بندی محصولات | دِناوند — DENAVAND',
    metaDescription: 'مرور مجموعه‌های دِناوند بر اساس دسته‌بندی: تابلو و دیوارکوب، پلاک‌های چوبی، جاشمعی، جاکلیدی دیواری، عودسوز و هدایای سفارشی.',
    slug: 'دسته‌بندی',
    focusKeyword: 'دسته‌بندی محصولات دِناوند',
    keywords: 'دیوارکوب, پلاک چوبی, جاشمعی گردو, جاکلیدی دیواری, عودسوز',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'دسته‌بندی آثار دِناوند',
    ogDescription: 'آثار دِناوند را بر اساس کاربرد، متریال و فضای منزل انتخاب کنید.',
    ogImage: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg',
    isCustom: false,
    published: true
  },
  about: {
    id: 'about',
    type: 'page',
    label: 'درباره ما',
    path: '/pages/about.html',
    seoTitle: 'درباره دِناوند | فلسفه طراحی و ساخت آثار چوبی',
    metaDescription: 'داستان برند مستقل دِناوند، الهام از هندسه و معماری ایرانی و فرآیند ساخت دستی و برش لیزری در کارگاه تهران.',
    slug: 'درباره-ما',
    focusKeyword: 'برند دِناوند',
    keywords: 'درباره دِناوند, کارگاه طراحی چوب, معماری ایرانی معاصر',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'درباره برند دِناوند',
    ogDescription: 'پیوند معماری ایرانی با مینیمالیسم معاصر در کارگاه طراحی دِناوند.',
    ogImage: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg',
    isCustom: false,
    published: true
  },
  contact: {
    id: 'contact',
    type: 'page',
    label: 'تماس با ما',
    path: '/pages/contact.html',
    seoTitle: 'تماس با دِناوند | مشاوره سفارش و همکاری معماری',
    metaDescription: 'برای مشاوره خرید آثار دکوراتیو، ثبت سفارش اختصاصی و حکاکی، همکاری با معماران یا پیگیری سفارش با کارگاه دِناوند در تماس باشید.',
    slug: 'تماس-با-ما',
    focusKeyword: 'تماس با دِناوند',
    keywords: 'شماره تماس دِناوند, سفارش اختصاصی چوب, همکاری معماری',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'تماس با کارگاه دِناوند',
    ogDescription: 'مشاوره پیش از خرید، سفارش اختصاصی و همکاری با طراحان داخلی.',
    ogImage: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg',
    isCustom: false,
    published: true
  },
  blog: {
    id: 'blog',
    type: 'page',
    label: 'مجله و مقالات',
    path: '/pages/blog.html',
    seoTitle: 'مجله دِناوند | معماری ایرانی، متریال و طراحی فضا',
    metaDescription: 'مقالات تخصصی درباره هندسه پارسه، شناخت چوب گردو و اکریلیک مات، نورپردازی آثار چندلایه و راهنمای هدیه‌های ماندگار.',
    slug: 'مجله',
    focusKeyword: 'مجله دِناوند',
    keywords: 'مقالات دکوراسیون چوبی, نگهداری چوب گردو, هندسه ایرانی',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'مجله طراحی دِناوند',
    ogDescription: 'یادداشت‌هایی پیرامون معماری ایرانی، متریال و چیدمان معاصر.',
    ogImage: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg',
    isCustom: false,
    published: true
  },
  customize: {
    id: 'customize',
    type: 'page',
    label: 'شخصی‌سازی محصول',
    path: '/pages/customize.html',
    seoTitle: 'سفارش شخصی‌سازی و حکاکی اختصاصی | دِناوند',
    metaDescription: 'ثبت درخواست شخصی‌سازی ابعاد، متریال، رنگ و حکاکی نام یا طرح اختصاصی روی آثار چوبی و هدایای سازمانی دِناوند.',
    slug: 'شخصی‌سازی',
    focusKeyword: 'شخصی‌سازی آثار چوبی',
    keywords: 'حکاکی اختصاصی چوب, هدیه سازمانی دِناوند, سفارش عمده دکوراتیو',
    canonicalUrl: '',
    robotsIndex: 'index',
    robotsFollow: 'follow',
    ogTitle: 'شخصی‌سازی و سفارش اختصاصی دِناوند',
    ogDescription: 'طراحی و ساخت اختصاصی متناسب با فضا و نیاز برند یا هدیه شما.',
    ogImage: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg',
    isCustom: false,
    published: true
  }
};

export const PRIVATE_ROUTES = [
  '/pages/admin.html',
  '/pages/account.html',
  '/pages/cart.html',
  '/pages/checkout.html',
  '/pages/wishlist.html',
  '/pages/compare.html'
];

/* ---------------------- Sanitizers & Validators ---------------------- */

export function sanitizeText(val, maxLen = 500) {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Preserves Persian/Arabic UTF-8 letters, half-spaces normalized to hyphen,
 * Latin letters/digits, and hyphens. Strips dangerous characters.
 */
export function sanitizeSlug(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[\u200c\s_]+/g, '-')
    .replace(/[^\u0600-\u06FFa-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export function isValidSlug(slug) {
  if (!slug) return false;
  return /^[\u0600-\u06FFa-z0-9]+(?:-[\u0600-\u06FFa-z0-9]+)*$/.test(String(slug).trim());
}

export function sanitizeUrl(raw, { allowRelative = true } = {}) {
  const val = String(raw ?? '').trim().replace(/[\u0000-\u001F\u007F"'<>]/g, '');
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) {
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href.replace(/\/$/, u.pathname === '/' && !val.endsWith('/') ? '' : '/') : '';
    } catch {
      return '';
    }
  }
  if (allowRelative && val.startsWith('/') && !val.startsWith('//')) {
    return val;
  }
  return '';
}

export function sanitizeBaseUrl(raw, fallback = 'https://denavand.ir') {
  const clean = String(raw ?? '').trim().replace(/[\u0000-\u001F\u007F"'<>]/g, '');
  if (!clean) return fallback;
  try {
    const u = new URL(/^https?:\/\//i.test(clean) ? clean : `https://${clean}`);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return fallback;
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return fallback;
  }
}

export function sanitizeGscToken(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  const metaMatch = str.match(/content\s*=\s*["']([^"']+)["']/i);
  const token = metaMatch ? metaMatch[1].trim() : str;
  return token.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function sanitizeGa4Id(raw) {
  const clean = String(raw ?? '').trim().toUpperCase();
  if (!clean) return '';
  return /^G-[A-Z0-9]{6,15}$/.test(clean) ? clean : '';
}

export function isValidGa4Id(raw) {
  const clean = String(raw ?? '').trim().toUpperCase();
  return !clean || /^G-[A-Z0-9]{6,15}$/.test(clean);
}

export function normalizePath(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  try {
    if (/^https?:\/\//i.test(str)) {
      const u = new URL(str);
      return `${u.pathname}${u.search}` || '/';
    }
  } catch {
    // treat as relative
  }
  const withSlash = str.startsWith('/') ? str : `/${str}`;
  const clean = withSlash.replace(/#.*$/, '').replace(/\/{2,}/g, '/');
  if (clean.length > 1 && clean.endsWith('/')) return clean.slice(0, -1);
  return clean;
}

export function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildAbsoluteUrl(globalSeo, pathOrUrl) {
  const base = sanitizeBaseUrl(globalSeo?.canonicalBaseUrl || globalSeo?.siteUrl || 'https://denavand.ir');
  const raw = String(pathOrUrl || '').trim();
  if (!raw) return base;
  if (/^https?:\/\//i.test(raw)) return sanitizeUrl(raw, { allowRelative: false }) || base;
  const rel = raw.startsWith('/') ? raw : `/${raw}`;
  return `${base}${rel}`;
}

export function formatRobotsDirective(indexVal = 'index', followVal = 'follow') {
  const idx = indexVal === 'noindex' ? 'noindex' : 'index';
  const flw = followVal === 'nofollow' ? 'nofollow' : 'follow';
  return `${idx}, ${flw}`;
}

export function parseRobotsDirective(str = 'index, follow') {
  const low = String(str || '').toLowerCase();
  return {
    robotsIndex: low.includes('noindex') ? 'noindex' : 'index',
    robotsFollow: low.includes('nofollow') ? 'nofollow' : 'follow'
  };
}

/* ---------------------- Redirect Rules & Loop Prevention ---------------------- */

export function validateRedirectRule(rule, existingRedirects = [], editingId = null) {
  const source = normalizePath(rule?.source);
  const destination = String(rule?.destination || '').trim();
  const normDest = /^https?:\/\//i.test(destination)
    ? sanitizeUrl(destination, { allowRelative: false })
    : normalizePath(destination);
  const code = Number(rule?.code) === 302 ? 302 : 301;

  if (!source) return { ok: false, error: 'نشانی مبدأ الزامی است.' };
  if (!normDest) return { ok: false, error: 'نشانی مقصد معتبر نیست.' };
  if (source === normDest) return { ok: false, error: 'نشانی مبدأ و مقصد نمی‌توانند یکسان باشند (حلقه مستقیم).' };
  if (PRIVATE_ROUTES.includes(source) && source === '/pages/admin.html') {
    return { ok: false, error: 'تغییر مسیر صفحه مدیریت مجاز نیست.' };
  }

  const others = (Array.isArray(existingRedirects) ? existingRedirects : []).filter((r) => r && r.id !== editingId);
  const conflict = others.find((r) => normalizePath(r.source) === source);
  if (conflict) {
    return { ok: false, error: `برای نشانی مبدأ «${source}» قبلاً یک قانون تغییر مسیر تعریف شده است.` };
  }

  // Transitive loop detection (source -> normDest -> ... -> source)
  if (!/^https?:\/\//i.test(normDest)) {
    const map = new Map();
    for (const r of others) {
      if (r.active === false) continue;
      const s = normalizePath(r.source);
      const d = /^https?:\/\//i.test(r.destination) ? r.destination : normalizePath(r.destination);
      if (s && d) map.set(s, d);
    }
    map.set(source, normDest);

    const visited = new Set([source]);
    let cursor = normDest;
    let steps = 0;
    while (cursor && map.has(cursor) && steps < 50) {
      if (visited.has(cursor)) {
        return { ok: false, error: `این قانون باعث ایجاد حلقه تغییر مسیر (Redirect Loop) روی «${cursor}» می‌شود.` };
      }
      visited.add(cursor);
      cursor = map.get(cursor);
      steps++;
    }
  }

  return {
    ok: true,
    normalized: {
      id: rule?.id || `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      source,
      destination: normDest,
      code,
      active: rule?.active !== false,
      note: sanitizeText(rule?.note || '', 200),
      createdAt: rule?.createdAt || new Date().toISOString()
    }
  };
}

export function resolveRedirect(pathnameAndSearch, redirects = []) {
  const target = normalizePath(pathnameAndSearch);
  if (!target) return null;
  const list = Array.isArray(redirects) ? redirects : [];
  const exact = list.find((r) => r && r.active !== false && normalizePath(r.source) === target);
  if (exact) return exact;
  // Also match pathname-only if no query match
  const pathOnly = target.split('?')[0];
  if (pathOnly !== target) {
    return list.find((r) => r && r.active !== false && normalizePath(r.source) === pathOnly) || null;
  }
  return null;
}

/* ---------------------- XML Sitemap & Robots.txt ---------------------- */

export function generateDefaultRobotsTxt(globalSeo = DEFAULT_SEO_SETTINGS) {
  const base = sanitizeBaseUrl(globalSeo?.siteUrl || globalSeo?.canonicalBaseUrl || 'https://denavand.ir');
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /css/',
    'Allow: /js/',
    'Allow: /assets/',
    'Allow: /src/assets/',
    ...PRIVATE_ROUTES.map((r) => `Disallow: ${r}`),
    '',
    `Sitemap: ${base}/sitemap.xml`,
    ''
  ].join('\n');
}

export function validateRobotsTxt(text = '') {
  const warnings = [];
  const errors = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim());
  const hasUserAgent = lines.some((l) => /^user-agent\s*:/i.test(l));
  if (!hasUserAgent) errors.push('دستور User-agent در robots.txt یافت نشد.');

  const disallowLines = lines
    .filter((l) => /^disallow\s*:/i.test(l))
    .map((l) => l.split(':').slice(1).join(':').trim());

  if (disallowLines.some((d) => d === '/')) {
    errors.push('کل وب‌سایت با «Disallow: /» مسدود شده است.');
  }
  if (disallowLines.some((d) => /^\/(css|js|assets|src\/assets)\/?$/i.test(d))) {
    errors.push('مسیر فایل‌های حیاتی CSS/JS یا تصاویر مسدود شده‌اند.');
  }
  if (!disallowLines.some((d) => d.includes('admin'))) {
    warnings.push('پیشنهاد می‌شود مسیر پنل مدیریت (/pages/admin.html) مسدود شود.');
  }
  if (!lines.some((l) => /^sitemap\s*:\s*https?:\/\//i.test(l))) {
    warnings.push('نشانی Sitemap در robots.txt تعریف نشده است.');
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function generateSitemapXml({
  globalSeo = DEFAULT_SEO_SETTINGS,
  pagesSeo = DEFAULT_STATIC_PAGES_SEO,
  products = [],
  categories = [],
  journal = [],
  now = new Date()
} = {}) {
  const today = (now instanceof Date ? now : new Date(now)).toISOString().slice(0, 10);
  const urls = [];
  const seen = new Set();

  const pushUrl = (loc, priority = '0.7', changefreq = 'weekly', lastmod = today) => {
    const abs = buildAbsoluteUrl(globalSeo, loc);
    if (!abs || seen.has(abs)) return;
    if (PRIVATE_ROUTES.some((pr) => abs.endsWith(pr))) return;
    seen.add(abs);
    urls.push({ loc: abs, priority, changefreq, lastmod });
  };

  // Static & custom landing pages
  for (const page of Object.values(pagesSeo || {})) {
    if (!page || page.published === false || page.robotsIndex === 'noindex') continue;
    const rawPath = page.canonicalUrl || page.path || (page.slug ? `/pages/${encodeURIComponent(page.slug)}.html` : '/');
    pushUrl(rawPath, page.id === 'home' ? '1.0' : '0.8', page.id === 'home' ? 'daily' : 'weekly');
  }

  // Categories
  for (const cat of (Array.isArray(categories) ? categories : [])) {
    if (!cat || cat.deleted || cat.seo?.robotsIndex === 'noindex') continue;
    const loc = cat.seo?.canonicalUrl || `/pages/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`;
    pushUrl(loc, '0.8', 'weekly');
  }

  // Products
  for (const prod of (Array.isArray(products) ? products : [])) {
    if (!prod || prod.deleted || prod.published === false || prod.seo?.robotsIndex === 'noindex') continue;
    const loc = prod.seo?.canonicalUrl || `/pages/product.html?id=${encodeURIComponent(prod.id)}`;
    pushUrl(loc, prod.featured ? '0.9' : '0.8', 'weekly');
  }

  // Journal articles
  for (const art of (Array.isArray(journal) ? journal : [])) {
    if (!art || art.deleted || art.published === false || art.seo?.robotsIndex === 'noindex') continue;
    const loc = `/pages/blog.html?article=${encodeURIComponent(art.slug || art.id)}`;
    pushUrl(loc, '0.7', 'monthly');
  }

  const xmlBody = urls.map((u) => [
    '  <url>',
    `    <loc>${escapeXml(u.loc)}</loc>`,
    `    <lastmod>${escapeXml(u.lastmod)}</lastmod>`,
    `    <changefreq>${escapeXml(u.changefreq)}</changefreq>`,
    `    <priority>${escapeXml(u.priority)}</priority>`,
    '  </url>'
  ].join('\n')).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlBody}\n</urlset>\n`;
  return { xml, count: urls.length, urls };
}

/* ---------------------- Schema.org JSON-LD (Real Data Only) ---------------------- */

export function buildOrganizationSchema(globalSeo = DEFAULT_SEO_SETTINGS, siteSettings = {}) {
  const base = sanitizeBaseUrl(globalSeo?.siteUrl || 'https://denavand.ir');
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: globalSeo?.organizationName || siteSettings?.persianName || 'دِناوند (DENAVAND)',
    url: base,
    logo: buildAbsoluteUrl(globalSeo, globalSeo?.organizationLogo || DEFAULT_SEO_SETTINGS.organizationLogo)
  };
  if (siteSettings?.contactPhone) schema.telephone = siteSettings.contactPhone;
  if (siteSettings?.contactEmail) schema.email = siteSettings.contactEmail;
  if (siteSettings?.instagram) {
    const handle = String(siteSettings.instagram).replace(/^@/, '').trim();
    if (handle) schema.sameAs = [`https://instagram.com/${handle}`];
  }
  return schema;
}

export function buildWebSiteSchema(globalSeo = DEFAULT_SEO_SETTINGS) {
  const base = sanitizeBaseUrl(globalSeo?.siteUrl || 'https://denavand.ir');
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: globalSeo?.siteTitle || DEFAULT_SEO_SETTINGS.siteTitle,
    url: base,
    inLanguage: globalSeo?.language || 'fa-IR',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${base}/pages/shop.html?q={search_term_string}`,
      'query-input': 'required name=search_term_string'
    }
  };
}

export function buildBreadcrumbSchema(globalSeo = DEFAULT_SEO_SETTINGS, crumbs = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: c.name,
      item: buildAbsoluteUrl(globalSeo, c.url)
    }))
  };
}

/**
 * Product JSON-LD strictly using real product fields.
 * Never fabricates ratings, reviews, or fake stock/prices.
 */
export function buildProductSchema(globalSeo = DEFAULT_SEO_SETTINGS, product, categoryName = '') {
  if (!product) return null;
  const images = [];
  if (product.image) images.push(buildAbsoluteUrl(globalSeo, product.image));
  if (Array.isArray(product.gallery)) {
    for (const g of product.gallery) {
      if (g?.type === 'image' && g.src) {
        const abs = buildAbsoluteUrl(globalSeo, g.src);
        if (!images.includes(abs)) images.push(abs);
      }
    }
  }

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.seo?.metaDescription || product.description || '',
    sku: product.code || product.id,
    brand: {
      '@type': 'Brand',
      name: globalSeo?.organizationName || 'دِناوند (DENAVAND)'
    }
  };
  if (images.length) schema.image = images;
  if (categoryName) schema.category = categoryName;

  if (Number.isFinite(Number(product.price)) && Number(product.price) > 0) {
    // Iranian Toman -> IRR (1 Toman = 10 Rials) for standard ISO-4217 currency
    schema.offers = {
      '@type': 'Offer',
      url: buildAbsoluteUrl(globalSeo, product.seo?.canonicalUrl || `/pages/product.html?id=${encodeURIComponent(product.id)}`),
      priceCurrency: 'IRR',
      price: String(Math.round(Number(product.price) * 10)),
      availability: product.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
    };
  }
  return schema;
}

export function buildArticleSchema(globalSeo = DEFAULT_SEO_SETTINGS, article) {
  if (!article) return null;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt || '',
    inLanguage: globalSeo?.language || 'fa-IR',
    author: {
      '@type': 'Organization',
      name: globalSeo?.organizationName || 'دِناوند (DENAVAND)'
    },
    publisher: {
      '@type': 'Organization',
      name: globalSeo?.organizationName || 'دِناوند (DENAVAND)',
      logo: {
        '@type': 'ImageObject',
        url: buildAbsoluteUrl(globalSeo, globalSeo?.organizationLogo || DEFAULT_SEO_SETTINGS.organizationLogo)
      }
    },
    mainEntityOfPage: buildAbsoluteUrl(globalSeo, `/pages/blog.html?article=${encodeURIComponent(article.slug || article.id)}`)
  };
  if (article.image) schema.image = [buildAbsoluteUrl(globalSeo, article.image)];
  if (article.isoDate) schema.datePublished = article.isoDate;
  return schema;
}

/* ---------------------- Rule-Based SEO Analyzer (NO AI) ---------------------- */

/**
 * Evaluates SEO completeness using explicit deterministic rules.
 * Never claims or guarantees search engine ranking outcomes.
 */
export function analyzeSeoEntity({
  label = '',
  type = 'page', // 'page' | 'product' | 'category' | 'article'
  title = '',
  description = '',
  slug = '',
  requireSlug = false,
  canonical = '',
  robotsIndex = 'index',
  focusKeyword = '',
  images = [],
  h1Count = null,
  hasStructuredData = true,
  allSlugs = [],
  internalLinks = [],
  knownPaths = null
} = {}) {
  const passed = [];
  const warnings = [];
  const errors = [];
  const suggestions = [];

  const cleanTitle = String(title || '').trim();
  const cleanDesc = String(description || '').trim();
  const cleanSlug = String(slug || '').trim();
  const cleanKw = String(focusKeyword || '').trim();

  // Title checks
  if (!cleanTitle) {
    errors.push('عنوان سئو (SEO Title) وارد نشده است.');
  } else if (cleanTitle.length < 25) {
    warnings.push(`عنوان سئو کوتاه است (${cleanTitle.length} کاراکتر — بازه پیشنهادی ۳۰ تا ۶۵ کاراکتر).`);
  } else if (cleanTitle.length > 65) {
    warnings.push(`عنوان سئو طولانی است (${cleanTitle.length} کاراکتر — ممکن است در نتایج جستجو بریده شود).`);
  } else {
    passed.push(`طول عنوان سئو استاندارد است (${cleanTitle.length} کاراکتر).`);
  }

  // Meta description checks
  if (!cleanDesc) {
    errors.push('توضیحات متا (Meta Description) وارد نشده است.');
  } else if (cleanDesc.length < 80) {
    warnings.push(`توضیحات متا کوتاه است (${cleanDesc.length} کاراکتر — بازه پیشنهادی ۱۲۰ تا ۱۶۰ کاراکتر).`);
  } else if (cleanDesc.length > 165) {
    warnings.push(`توضیحات متا طولانی است (${cleanDesc.length} کاراکتر — بازه پیشنهادی ۱۲۰ تا ۱۶۰ کاراکتر).`);
  } else {
    passed.push(`طول توضیحات متا مناسب است (${cleanDesc.length} کاراکتر).`);
  }

  // Slug checks
  if (requireSlug && !cleanSlug) {
    errors.push('نامک (URL Slug) خالی است.');
  } else if (cleanSlug) {
    if (!isValidSlug(cleanSlug)) {
      errors.push(`نامک «${cleanSlug}» شامل کاراکترهای غیرمجاز است.`);
    } else {
      const dupCount = (Array.isArray(allSlugs) ? allSlugs : []).filter((s) => String(s || '').trim() === cleanSlug).length;
      if (dupCount > 1) {
        errors.push(`نامک «${cleanSlug}» تکراری است.`);
      } else {
        passed.push('ساختار نامک (Slug) معتبر و یکتا است.');
      }
    }
  }

  // Canonical URL check
  if (!String(canonical || '').trim()) {
    warnings.push('نشانی Canonical اختصاصی تنظیم نشده است (از نشانی پیش‌فرض صفحه استفاده می‌شود).');
  } else if (!sanitizeUrl(canonical)) {
    errors.push('نشانی Canonical وارد شده معتبر نیست.');
  } else {
    passed.push('نشانی Canonical معتبر تنظیم شده است.');
  }

  // Robots check
  if (robotsIndex === 'noindex') {
    warnings.push('این صفحه روی noindex قرار دارد و در نقشه سایت (Sitemap) قرار نمی‌گیرد.');
  } else {
    passed.push('وضعیت نمایه‌سازی (index) فعال است.');
  }

  // H1 checks (when DOM inspection count is supplied)
  if (h1Count !== null && h1Count !== undefined) {
    if (h1Count === 0) errors.push('تگ H1 در صفحه یافت نشد.');
    else if (h1Count > 1) warnings.push(`تعداد ${h1Count} تگ H1 در صفحه وجود دارد؛ توصیه می‌شود تنها یک H1 باشد.`);
    else passed.push('صفحه دقیقاً دارای یک تگ H1 است.');
  }

  // Image ALT checks
  const imgList = Array.isArray(images) ? images : [];
  if (imgList.length > 0) {
    const missingAlt = imgList.filter((im) => !String(im?.alt || '').trim());
    if (missingAlt.length > 0) {
      warnings.push(`${missingAlt.length} تصویر فاقد متن جایگزین (ALT) است.`);
    } else {
      passed.push(`تمام ${imgList.length} تصویر دارای متن جایگزین (ALT) هستند.`);
    }
  }

  // Structured data check
  if (['product', 'article', 'page'].includes(type)) {
    if (!hasStructuredData) {
      warnings.push('داده ساختاریافته (Schema.org JSON-LD) برای این نوع صفحه فعال نیست.');
    } else {
      passed.push('داده ساختاریافته (JSON-LD) متصل است.');
    }
  }

  // Focus keyword suggestions (explicit deterministic substring checks)
  if (!cleanKw) {
    suggestions.push('یک کلمه کلیدی اصلی (Focus Keyword) برای بررسی دقیق‌تر وارد کنید.');
  } else {
    if (!cleanTitle.includes(cleanKw)) {
      suggestions.push(`کلمه کلیدی «${cleanKw}» در عنوان سئو وجود ندارد.`);
    } else {
      passed.push(`کلمه کلیدی «${cleanKw}» در عنوان سئو به‌کار رفته است.`);
    }
    if (!cleanDesc.includes(cleanKw)) {
      suggestions.push(`کلمه کلیدی «${cleanKw}» در توضیحات متا وجود ندارد.`);
    } else {
      passed.push(`کلمه کلیدی «${cleanKw}» در توضیحات متا به‌کار رفته است.`);
    }
  }

  // Optional broken internal links check
  if (Array.isArray(internalLinks) && internalLinks.length && knownPaths instanceof Set) {
    const broken = internalLinks.filter((href) => {
      const p = normalizePath(href).split('?')[0];
      return p.startsWith('/') && !p.startsWith('/assets') && !p.startsWith('/src/') && !knownPaths.has(p);
    });
    if (broken.length > 0) {
      errors.push(`${broken.length} لینک داخلی نامعتبر شناسایی شد: ${broken.slice(0, 3).join('، ')}`);
    } else {
      passed.push('لینک‌های داخلی بررسی‌شده معتبر هستند.');
    }
  }

  const penalty = errors.length * 18 + warnings.length * 7 + suggestions.length * 2;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return { label, type, score, passed, warnings, errors, suggestions };
}

/* ---------------------- Runtime <head> Sync ---------------------- */

function upsertMeta(attrName, attrValue, content) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el && el.dataset.dnvSeo === '1') el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    el.dataset.dnvSeo = '1';
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href) {
  if (typeof document === 'undefined') return;
  const existing = document.head.querySelectorAll('link[rel="canonical"]');
  if (existing.length > 1) {
    existing.forEach((el, i) => { if (i > 0) el.remove(); });
  }
  let el = existing[0];
  if (!href) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(schemas) {
  if (typeof document === 'undefined') return;
  const valid = (Array.isArray(schemas) ? schemas : [schemas]).filter(Boolean);
  let el = document.getElementById('denavand-jsonld');
  if (!valid.length) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = 'denavand-jsonld';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(valid.length === 1 ? valid[0] : valid);
}

function injectGa4IfConfigured(measurementId) {
  if (typeof document === 'undefined') return;
  const id = sanitizeGa4Id(measurementId);
  if (!id || document.getElementById('denavand-ga4-loader')) return;
  const script = document.createElement('script');
  script.id = 'denavand-ga4-loader';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', id);
}

/**
 * Applies configured SEO tags, single canonical link, OG/Twitter tags,
 * optional GSC verification & GA4 tag, and JSON-LD structured data to current document.
 */
export function applyPageSeo({
  globalSeo = DEFAULT_SEO_SETTINGS,
  title,
  description,
  keywords,
  canonicalUrl,
  robots,
  ogType = 'website',
  ogTitle,
  ogDescription,
  ogImage,
  jsonLd = []
} = {}) {
  if (typeof document === 'undefined') return;

  const finalTitle = sanitizeText(title || globalSeo?.siteTitle || DEFAULT_SEO_SETTINGS.siteTitle, 140);
  const finalDesc = sanitizeText(description || globalSeo?.defaultMetaDescription || '', 300);
  const finalKeywords = sanitizeText(keywords || '', 300);
  const finalRobots = sanitizeText(robots || globalSeo?.defaultRobots || 'index, follow', 60);
  const finalCanonical = canonicalUrl
    ? buildAbsoluteUrl(globalSeo, canonicalUrl)
    : buildAbsoluteUrl(globalSeo, `${window.location.pathname}${window.location.search}`);
  const finalOgImage = buildAbsoluteUrl(globalSeo, ogImage || globalSeo?.defaultOgImage || DEFAULT_SEO_SETTINGS.defaultOgImage);

  document.title = finalTitle;
  document.documentElement.setAttribute('lang', (globalSeo?.language || 'fa-IR').split('-')[0]);
  document.documentElement.setAttribute('dir', 'rtl');

  upsertMeta('name', 'description', finalDesc);
  upsertMeta('name', 'keywords', finalKeywords);
  upsertMeta('name', 'robots', finalRobots);
  upsertCanonical(finalCanonical);

  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:locale', globalSeo?.locale || 'fa_IR');
  upsertMeta('property', 'og:site_name', globalSeo?.organizationName || 'دِناوند (DENAVAND)');
  upsertMeta('property', 'og:title', sanitizeText(ogTitle || finalTitle, 140));
  upsertMeta('property', 'og:description', sanitizeText(ogDescription || finalDesc, 300));
  upsertMeta('property', 'og:url', finalCanonical);
  upsertMeta('property', 'og:image', finalOgImage);

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', sanitizeText(ogTitle || finalTitle, 140));
  upsertMeta('name', 'twitter:description', sanitizeText(ogDescription || finalDesc, 300));
  upsertMeta('name', 'twitter:image', finalOgImage);

  const gsc = sanitizeGscToken(globalSeo?.gscVerification);
  if (gsc) upsertMeta('name', 'google-site-verification', gsc);

  upsertJsonLd(jsonLd);
  injectGa4IfConfigured(globalSeo?.ga4MeasurementId);
}
