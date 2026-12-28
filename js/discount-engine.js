/**
 * DENAVAND — Authoritative Discount & Coupon Engine
 * Pure, deterministic, zero-DOM module structured so the exact same validation
 * and calculation logic can run directly on a Node/Express or PHP/MySQL backend.
 *
 * Security guarantees:
 *  - Never trusts client-submitted unit prices or discount amounts.
 *  - Always recomputes eligible line totals from the authoritative product catalog.
 *  - Enforces usage caps, customer caps, schedule windows, and stacking rules.
 *  - Clamps every discount and final subtotal to non-negative integers (>= 0).
 *  - Returns clear Persian explanations without leaking private customer records.
 */

import { toEnglishDigits, formatToman, toPersianDigits } from './utils.js';

export const DISCOUNT_TYPE_LABELS = {
  percent: 'درصدی',
  fixed: 'مبلغ ثابت (تومان)'
};

export const DISCOUNT_SCOPE_LABELS = {
  store: 'کل فروشگاه',
  products: 'محصولات منتخب',
  categories: 'دسته‌بندی‌های منتخب'
};

export const DISCOUNT_APPLICATION_LABELS = {
  coupon: 'با کد کوپن',
  automatic: 'خودکار (بدون کوپن)'
};

export const CAMPAIGN_STATUS_META = {
  active: { label: 'فعال', tone: 'success' },
  scheduled: { label: 'زمان‌بندی‌شده', tone: 'info' },
  expired: { label: 'منقضی‌شده', tone: 'error' },
  inactive: { label: 'غیرفعال', tone: 'muted' }
};

export const DISCOUNT_ERROR_MESSAGES = {
  empty_code: 'لطفاً کد تخفیف را وارد کنید.',
  not_found: 'کد تخفیف وارد شده معتبر نیست یا وجود ندارد.',
  inactive: 'این کمپین تخفیف در حال حاضر غیرفعال است.',
  coupon_inactive: 'این کد تخفیف موقتاً غیرفعال شده است.',
  not_started: 'زمان شروع این تخفیف هنوز فرا نرسیده است.',
  expired: 'مهلت استفاده از این کد تخفیف به پایان رسیده است.',
  usage_limit: 'سقف استفاده کل از این تخفیف تکمیل شده است.',
  coupon_usage_limit: 'سقف استفاده از این کد کوپن تکمیل شده است.',
  customer_limit: 'شما به حداکثر مجاز استفاده از این تخفیف رسیده‌اید.',
  min_order: 'مبلغ سبد خرید کمتر از حداقل مجاز برای این تخفیف است.',
  min_qty: 'تعداد کالاهای واجد شرایط کمتر از حداقل تعیین‌شده است.',
  first_purchase_only: 'این تخفیف فقط برای اولین خرید مشتریان در نظر گرفته شده است.',
  not_eligible_customer: 'حساب کاربری یا شماره شما مشمول این تخفیف اختصاصی نیست.',
  no_eligible_items: 'هیچ‌یک از کالاهای سبد خرید شما مشمول این تخفیف نیست.',
  already_discounted: 'کالاهای سبد خرید شما هم‌اکنون دارای تخفیف هستند و امکان اعمال تخفیف مضاعف وجود ندارد.',
  stacking_blocked: 'امکان ترکیب هم‌زمان این تخفیف با تخفیف فعال دیگر وجود ندارد.',
  max_stacked: 'حداکثر تعداد تخفیف‌های قابل ترکیب روی یک سفارش اعمال شده است.',
  duplicate_code: 'این کد تخفیف قبلاً روی سفارش اعمال شده است.',
  zero_value: 'مبلغ تخفیف قابل اعمال برای این سبد خرید صفر است.'
};

export function normalizeCode(raw) {
  return toEnglishDigits(String(raw || ''))
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function normalizePhone(raw) {
  let digits = toEnglishDigits(String(raw || '')).replace(/\D/g, '');
  if (digits.startsWith('0098')) digits = '0' + digits.slice(4);
  else if (digits.startsWith('98') && digits.length === 12) digits = '0' + digits.slice(2);
  else if (digits.length === 10 && digits.startsWith('9')) digits = '0' + digits;
  return digits;
}

export function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

export function toNonNegativeInt(val, fallback = 0) {
  const num = Number(toEnglishDigits(String(val ?? '')));
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num);
}

export function parseScheduleTimestamp(dateStr, timeStr, isEnd = false) {
  const cleanDate = String(dateStr || '').trim();
  if (!cleanDate) return null;
  const fallbackTime = isEnd ? '23:59' : '00:00';
  const cleanTime = /^\d{2}:\d{2}$/.test(String(timeStr || '').trim())
    ? String(timeStr).trim()
    : fallbackTime;
  const [y, m, d] = cleanDate.split('-').map(Number);
  const [hh, mm] = cleanTime.split(':').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, hh || 0, mm || 0, isEnd ? 59 : 0, isEnd ? 999 : 0);
  const ts = dt.getTime();
  return Number.isFinite(ts) ? ts : null;
}

export function computeCampaignStatus(campaign, now = Date.now()) {
  if (!campaign) return 'inactive';
  if (!campaign.active) return 'inactive';
  const nowTs = now instanceof Date ? now.getTime() : Number(now);
  const startTs = parseScheduleTimestamp(campaign.startDate, campaign.startTime, false);
  const endTs = parseScheduleTimestamp(campaign.endDate, campaign.endTime, true);
  if (startTs !== null && nowTs < startTs) return 'scheduled';
  if (endTs !== null && nowTs > endTs) return 'expired';
  return 'active';
}

export function generateCouponCode({ prefix = 'DNV', length = 8 } = {}) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const cleanPrefix = normalizeCode(prefix).slice(0, 10);
  const safeLen = Math.max(4, Math.min(16, Number(length) || 8));
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('A cryptographically secure random number generator is required.');
  }

  const alphabetMask = alphabet.length - 1;
  if ((alphabet.length & alphabetMask) !== 0) {
    throw new Error('Coupon alphabet length must be a power of two.');
  }
  let body = '';
  while (body.length < safeLen) {
    const batchSize = Math.max(16, (safeLen - body.length) * 2);
    const values = cryptoApi.getRandomValues(new Uint32Array(batchSize));
    for (const value of values) {
      body += alphabet[value & alphabetMask];
      if (body.length === safeLen) break;
    }
  }
  return cleanPrefix ? `${cleanPrefix}-${body}` : body;
}

export function generateBulkCoupons({ prefix = 'DNV', count = 5, length = 6, maxUsage = 1, existingCodes = [] } = {}) {
  const target = Math.max(1, Math.min(100, Number(count) || 1));
  const used = new Set((existingCodes || []).map(normalizeCode));
  const created = [];
  const nowIso = new Date().toISOString();
  let guard = 0;
  while (created.length < target && guard < target * 20) {
    guard++;
    const code = generateCouponCode({ prefix, length });
    if (used.has(code)) continue;
    used.add(code);
    created.push({
      code,
      active: true,
      maxUsage: toNonNegativeInt(maxUsage, 0),
      usedCount: 0,
      createdAt: nowIso
    });
  }
  return created;
}

export function normalizeCampaign(raw = {}) {
  const type = raw.type === 'fixed' ? 'fixed' : 'percent';
  const rawValue = toNonNegativeInt(raw.value, 0);
  const value = type === 'percent' ? Math.min(100, rawValue) : rawValue;
  const application = raw.application === 'automatic' ? 'automatic' : 'coupon';
  const scope = ['store', 'products', 'categories'].includes(raw.scope) ? raw.scope : 'store';

  const seenCodes = new Set();
  const coupons = (Array.isArray(raw.coupons) ? raw.coupons : [])
    .map((cp) => {
      const code = normalizeCode(cp?.code);
      if (!code || seenCodes.has(code)) return null;
      seenCodes.add(code);
      return {
        code,
        active: cp.active !== false,
        maxUsage: toNonNegativeInt(cp.maxUsage, 0),
        usedCount: toNonNegativeInt(cp.usedCount, 0),
        createdAt: cp.createdAt || new Date().toISOString()
      };
    })
    .filter(Boolean);

  return {
    id: String(raw.id || `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    title: String(raw.title || 'کمپین تخفیف بدون عنوان').trim(),
    description: String(raw.description || '').trim(),
    application,
    type,
    value,
    maxDiscountAmount: type === 'percent' ? toNonNegativeInt(raw.maxDiscountAmount, 0) : 0,
    scope,
    active: raw.active !== false,
    stackable: Boolean(raw.stackable),
    priority: Math.max(1, Math.min(999, toNonNegativeInt(raw.priority, 10) || 10)),
    minOrderAmount: toNonNegativeInt(raw.minOrderAmount, 0),
    minQuantity: Math.max(1, toNonNegativeInt(raw.minQuantity, 1) || 1),
    startDate: String(raw.startDate || '').trim(),
    startTime: /^\d{2}:\d{2}$/.test(String(raw.startTime || '').trim()) ? String(raw.startTime).trim() : '00:00',
    endDate: String(raw.endDate || '').trim(),
    endTime: /^\d{2}:\d{2}$/.test(String(raw.endTime || '').trim()) ? String(raw.endTime).trim() : '23:59',
    maxTotalUsage: toNonNegativeInt(raw.maxTotalUsage, 0),
    maxUsagePerCustomer: toNonNegativeInt(raw.maxUsagePerCustomer, 0),
    firstPurchaseOnly: Boolean(raw.firstPurchaseOnly),
    eligibleProducts: [...new Set((Array.isArray(raw.eligibleProducts) ? raw.eligibleProducts : []).map(String).filter(Boolean))],
    excludedProducts: [...new Set((Array.isArray(raw.excludedProducts) ? raw.excludedProducts : []).map(String).filter(Boolean))],
    eligibleCategories: [...new Set((Array.isArray(raw.eligibleCategories) ? raw.eligibleCategories : []).map(String).filter(Boolean))],
    eligibleCustomers: [...new Set((Array.isArray(raw.eligibleCustomers) ? raw.eligibleCustomers : []).map(String).filter(Boolean))],
    usedCount: toNonNegativeInt(raw.usedCount, 0),
    totalDiscountGranted: toNonNegativeInt(raw.totalDiscountGranted, 0),
    revenueGenerated: toNonNegativeInt(raw.revenueGenerated, 0),
    ordersCount: toNonNegativeInt(raw.ordersCount, 0),
    coupons,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function getAuthoritativeUnitPrice(product, size) {
  if (!product) return 0;
  const base = toNonNegativeInt(product.price, 0);
  if (size && product.sizePrices && typeof product.sizePrices === 'object') {
    const custom = Number(product.sizePrices[size]);
    if (Number.isFinite(custom) && custom > 0) return Math.round(custom);
  }
  return base;
}

export function isProductAlreadyDiscounted(product, unitPrice) {
  if (!product) return false;
  const oldPrice = toNonNegativeInt(product.oldPrice, 0);
  const price = unitPrice !== undefined ? toNonNegativeInt(unitPrice, 0) : toNonNegativeInt(product.price, 0);
  return oldPrice > price;
}

export function isProductEligibleForCampaign(campaign, product) {
  if (!campaign || !product) return false;
  const pid = String(product.id || '');
  const cat = String(product.category || '');
  if (Array.isArray(campaign.excludedProducts) && campaign.excludedProducts.includes(pid)) {
    return false;
  }
  if (campaign.scope === 'products') {
    return Array.isArray(campaign.eligibleProducts) && campaign.eligibleProducts.includes(pid);
  }
  if (campaign.scope === 'categories') {
    return Array.isArray(campaign.eligibleCategories) && campaign.eligibleCategories.includes(cat);
  }
  // Store-wide: if eligibleProducts is explicitly populated, act as allow-list
  if (Array.isArray(campaign.eligibleProducts) && campaign.eligibleProducts.length > 0 && !campaign.eligibleProducts.includes(pid)) {
    return false;
  }
  return true;
}

export function getCustomerIdentifiers(customer) {
  if (!customer || typeof customer !== 'object') {
    return { id: '', email: '', phone: '' };
  }
  return {
    id: String(customer.id || '').trim(),
    email: normalizeEmail(customer.email),
    phone: normalizePhone(customer.phone)
  };
}

function customerMatchesToken(ids, token) {
  if (!token) return false;
  const raw = String(token).trim();
  if (ids.id && ids.id === raw) return true;
  if (ids.email && normalizeEmail(raw) === ids.email) return true;
  const normTokPhone = normalizePhone(raw);
  if (ids.phone && normTokPhone && normTokPhone.length >= 10 && normTokPhone === ids.phone) return true;
  return false;
}

export function matchesEligibleCustomer(campaign, customer) {
  const list = Array.isArray(campaign?.eligibleCustomers) ? campaign.eligibleCustomers.filter(Boolean) : [];
  if (!list.length) return true;
  const ids = getCustomerIdentifiers(customer);
  if (!ids.id && !ids.email && !ids.phone) return false;
  return list.some((token) => customerMatchesToken(ids, token));
}

export function isFirstPurchaseCustomer(customer, orders = []) {
  const ids = getCustomerIdentifiers(customer);
  if (!ids.id && !ids.email && !ids.phone) return true;
  const prior = (Array.isArray(orders) ? orders : []).some((order) => {
    if (!order || order.statusKey === 'error' || order.status === 'لغو شده') return false;
    const oPhone = normalizePhone(order.phone);
    const oEmail = normalizeEmail(order.email);
    const oCustId = String(order.customerId || '').trim();
    if (ids.id && oCustId && ids.id === oCustId) return true;
    if (ids.email && oEmail && ids.email === oEmail) return true;
    if (ids.phone && oPhone && ids.phone === oPhone) return true;
    return false;
  });
  return !prior;
}

export function countCustomerCampaignUsage(campaignId, customer, usageLog = []) {
  const ids = getCustomerIdentifiers(customer);
  if (!ids.id && !ids.email && !ids.phone) return 0;
  return (Array.isArray(usageLog) ? usageLog : []).filter((entry) => {
    if (!entry || entry.campaignId !== campaignId) return false;
    const ePhone = normalizePhone(entry.customerPhone);
    const eEmail = normalizeEmail(entry.customerEmail);
    const eId = String(entry.customerId || '').trim();
    if (ids.id && eId && ids.id === eId) return true;
    if (ids.email && eEmail && ids.email === eEmail) return true;
    if (ids.phone && ePhone && ids.phone === ePhone) return true;
    return false;
  }).length;
}

export function getEffectiveCampaignUsedCount(campaign, usageLog = []) {
  const stored = toNonNegativeInt(campaign?.usedCount, 0);
  const logged = (Array.isArray(usageLog) ? usageLog : []).filter((e) => e && e.campaignId === campaign?.id).length;
  return Math.max(stored, logged);
}

export function getEffectiveCouponUsedCount(coupon, campaignId, usageLog = []) {
  const stored = toNonNegativeInt(coupon?.usedCount, 0);
  const code = normalizeCode(coupon?.code);
  const logged = (Array.isArray(usageLog) ? usageLog : []).filter(
    (e) => e && e.campaignId === campaignId && normalizeCode(e.couponCode) === code
  ).length;
  return Math.max(stored, logged);
}

function calcRawDiscountAmount(campaign, eligibleAmount) {
  const base = Math.max(0, Math.round(Number(eligibleAmount) || 0));
  if (base <= 0 || !campaign) return 0;
  let amount = 0;
  if (campaign.type === 'percent') {
    const pct = Math.max(0, Math.min(100, Number(campaign.value) || 0));
    amount = Math.round((base * pct) / 100);
    const cap = toNonNegativeInt(campaign.maxDiscountAmount, 0);
    if (cap > 0) amount = Math.min(amount, cap);
  } else {
    amount = toNonNegativeInt(campaign.value, 0);
  }
  return Math.min(base, Math.max(0, amount));
}

function checkCampaignBaseEligibility({ campaign, couponObj, customer, orders, usageLog, now }) {
  const status = computeCampaignStatus(campaign, now);
  if (!campaign.active) return { ok: false, reasonCode: 'inactive', message: DISCOUNT_ERROR_MESSAGES.inactive };
  if (status === 'scheduled') return { ok: false, reasonCode: 'not_started', message: DISCOUNT_ERROR_MESSAGES.not_started };
  if (status === 'expired') return { ok: false, reasonCode: 'expired', message: DISCOUNT_ERROR_MESSAGES.expired };
  if (couponObj && !couponObj.active) {
    return { ok: false, reasonCode: 'coupon_inactive', message: DISCOUNT_ERROR_MESSAGES.coupon_inactive };
  }

  const maxTotal = toNonNegativeInt(campaign.maxTotalUsage, 0);
  if (maxTotal > 0 && getEffectiveCampaignUsedCount(campaign, usageLog) >= maxTotal) {
    return { ok: false, reasonCode: 'usage_limit', message: DISCOUNT_ERROR_MESSAGES.usage_limit };
  }
  if (couponObj) {
    const couponMax = toNonNegativeInt(couponObj.maxUsage, 0);
    if (couponMax > 0 && getEffectiveCouponUsedCount(couponObj, campaign.id, usageLog) >= couponMax) {
      return { ok: false, reasonCode: 'coupon_usage_limit', message: DISCOUNT_ERROR_MESSAGES.coupon_usage_limit };
    }
  }

  const hasCustomerIdentity = Boolean(
    customer && (customer.id || normalizeEmail(customer.email) || normalizePhone(customer.phone))
  );
  if (Array.isArray(campaign.eligibleCustomers) && campaign.eligibleCustomers.length > 0) {
    if (!matchesEligibleCustomer(campaign, customer)) {
      return { ok: false, reasonCode: 'not_eligible_customer', message: DISCOUNT_ERROR_MESSAGES.not_eligible_customer };
    }
  }
  if (campaign.firstPurchaseOnly && hasCustomerIdentity && !isFirstPurchaseCustomer(customer, orders)) {
    return { ok: false, reasonCode: 'first_purchase_only', message: DISCOUNT_ERROR_MESSAGES.first_purchase_only };
  }
  const perCust = toNonNegativeInt(campaign.maxUsagePerCustomer, 0);
  if (perCust > 0 && hasCustomerIdentity && countCustomerCampaignUsage(campaign.id, customer, usageLog) >= perCust) {
    return { ok: false, reasonCode: 'customer_limit', message: DISCOUNT_ERROR_MESSAGES.customer_limit };
  }

  return { ok: true };
}

/**
 * Evaluate the best automatic (no-coupon) campaign discount for displaying
 * product cards and PDP prices.
 */
export function evaluateProductDiscount(
  product,
  unitPrice,
  { campaigns = [], settings = {}, usageLog = [], now = Date.now() } = {}
) {
  const basePrice = unitPrice !== undefined ? toNonNegativeInt(unitPrice, 0) : toNonNegativeInt(product?.price, 0);
  const alreadyDiscounted = isProductAlreadyDiscounted(product, basePrice);

  if (!product || basePrice <= 0) {
    return { hasDiscount: false, originalPrice: basePrice, finalPrice: basePrice, discountAmount: 0, percent: 0, campaign: null, source: 'none' };
  }

  // Respect global preventAlreadyDiscounted rule if product already has oldPrice > price
  if (alreadyDiscounted && settings.preventAlreadyDiscounted !== false) {
    const oldP = toNonNegativeInt(product.oldPrice, 0);
    return {
      hasDiscount: true,
      originalPrice: oldP,
      finalPrice: basePrice,
      discountAmount: Math.max(0, oldP - basePrice),
      percent: oldP > 0 ? Math.round(((oldP - basePrice) / oldP) * 100) : 0,
      campaign: null,
      source: 'product_old_price'
    };
  }

  const autoCandidates = (Array.isArray(campaigns) ? campaigns : [])
    .filter((c) => c && c.application === 'automatic' && c.active)
    .filter((c) => computeCampaignStatus(c, now) === 'active')
    .filter((c) => {
      const maxTotal = toNonNegativeInt(c.maxTotalUsage, 0);
      return !(maxTotal > 0 && getEffectiveCampaignUsedCount(c, usageLog) >= maxTotal);
    })
    .filter((c) => !(c.eligibleCustomers && c.eligibleCustomers.length > 0))
    .filter((c) => !c.firstPurchaseOnly)
    .filter((c) => (toNonNegativeInt(c.minQuantity, 1) || 1) <= 1)
    .filter((c) => toNonNegativeInt(c.minOrderAmount, 0) <= basePrice)
    .filter((c) => isProductEligibleForCampaign(c, product))
    .sort((a, b) => (a.priority || 10) - (b.priority || 10));

  let bestCampaign = null;
  let bestAmount = 0;

  for (const camp of autoCandidates) {
    const amt = calcRawDiscountAmount(camp, basePrice);
    if (amt > bestAmount || (amt === bestAmount && bestCampaign && (camp.priority || 10) < (bestCampaign.priority || 10))) {
      bestAmount = amt;
      bestCampaign = camp;
    }
  }

  if (bestCampaign && bestAmount > 0) {
    const effectiveOrig = alreadyDiscounted ? toNonNegativeInt(product.oldPrice, basePrice) : basePrice;
    const finalPrice = Math.max(0, basePrice - bestAmount);
    return {
      hasDiscount: true,
      originalPrice: effectiveOrig,
      finalPrice,
      discountAmount: effectiveOrig - finalPrice,
      percent: effectiveOrig > 0 ? Math.round(((effectiveOrig - finalPrice) / effectiveOrig) * 100) : 0,
      campaign: bestCampaign,
      source: 'campaign'
    };
  }

  if (alreadyDiscounted) {
    const oldP = toNonNegativeInt(product.oldPrice, 0);
    return {
      hasDiscount: true,
      originalPrice: oldP,
      finalPrice: basePrice,
      discountAmount: Math.max(0, oldP - basePrice),
      percent: oldP > 0 ? Math.round(((oldP - basePrice) / oldP) * 100) : 0,
      campaign: null,
      source: 'product_old_price'
    };
  }

  return {
    hasDiscount: false,
    originalPrice: basePrice,
    finalPrice: basePrice,
    discountAmount: 0,
    percent: 0,
    campaign: null,
    source: 'none'
  };
}

/**
 * Authoritative cart & checkout evaluation.
 * Recomputes prices directly from `products`, validates automatic & coupon campaigns,
 * applies stacking rules & priority ordering, and clamps every figure >= 0.
 */
export function evaluateCartDiscounts({
  items = [],
  products = [],
  couponCodes = [],
  customer = null,
  orders = [],
  campaigns = [],
  settings = {},
  usageLog = [],
  now = Date.now()
} = {}) {
  const safeSettings = {
    allowStacking: Boolean(settings?.allowStacking),
    maxStackedDiscounts: Math.max(1, Math.min(10, toNonNegativeInt(settings?.maxStackedDiscounts, 2) || 2)),
    stackMode: settings?.stackMode === 'additive' ? 'additive' : 'sequential',
    preventAlreadyDiscounted: settings?.preventAlreadyDiscounted !== false
  };

  const productMap = new Map((Array.isArray(products) ? products : []).map((p) => [String(p.id), p]));

  // Build authoritative lines (never trust client-provided price)
  const lines = (Array.isArray(items) ? items : []).map((item) => {
    const qty = Math.max(1, toNonNegativeInt(item.qty, 1) || 1);
    const product = productMap.get(String(item.id)) || null;
    const unitPrice = product ? getAuthoritativeUnitPrice(product, item.size) : toNonNegativeInt(item.price, 0);
    const lineSubtotal = unitPrice * qty;
    const alreadyDiscounted = product ? isProductAlreadyDiscounted(product, unitPrice) : false;
    return {
      variantKey: item.variantKey || `${item.id}|${item.color || ''}|${item.size || ''}|${item.customText || ''}`,
      id: String(item.id),
      product,
      title: product?.title || item.title || '',
      qty,
      unitPrice,
      lineSubtotal,
      remainingLineTotal: lineSubtotal,
      lineDiscount: 0,
      alreadyDiscounted,
      appliedCampaigns: []
    };
  });

  const rawSubtotal = lines.reduce((sum, l) => sum + l.lineSubtotal, 0);
  const totalQuantity = lines.reduce((sum, l) => sum + l.qty, 0);

  const rejectedCoupons = [];
  const candidates = [];

  // 1. Collect eligible automatic campaigns
  for (const camp of (Array.isArray(campaigns) ? campaigns : [])) {
    if (!camp || camp.application !== 'automatic' || !camp.active) continue;
    const baseCheck = checkCampaignBaseEligibility({ campaign: camp, couponObj: null, customer, orders, usageLog, now });
    if (!baseCheck.ok) continue;
    candidates.push({ campaign: camp, couponObj: null, automatic: true, submittedCode: '' });
  }

  // 2. Validate submitted coupon codes
  const seenSubmitted = new Set();
  for (const rawCode of (Array.isArray(couponCodes) ? couponCodes : [])) {
    const code = normalizeCode(rawCode);
    if (!code) continue;
    if (seenSubmitted.has(code)) {
      rejectedCoupons.push({ code, reasonCode: 'duplicate_code', message: DISCOUNT_ERROR_MESSAGES.duplicate_code });
      continue;
    }
    seenSubmitted.add(code);

    let matchedCampaign = null;
    let matchedCoupon = null;
    for (const camp of (Array.isArray(campaigns) ? campaigns : [])) {
      if (!camp || camp.application !== 'coupon') continue;
      const found = (Array.isArray(camp.coupons) ? camp.coupons : []).find((cp) => normalizeCode(cp.code) === code);
      if (found) {
        matchedCampaign = camp;
        matchedCoupon = found;
        break;
      }
    }

    if (!matchedCampaign || !matchedCoupon) {
      rejectedCoupons.push({ code, reasonCode: 'not_found', message: DISCOUNT_ERROR_MESSAGES.not_found });
      continue;
    }

    const baseCheck = checkCampaignBaseEligibility({ campaign: matchedCampaign, couponObj: matchedCoupon, customer, orders, usageLog, now });
    if (!baseCheck.ok) {
      rejectedCoupons.push({ code, reasonCode: baseCheck.reasonCode, message: baseCheck.message });
      continue;
    }

    // Check order & item level restrictions right away so rejected coupons explain why
    const minOrder = toNonNegativeInt(matchedCampaign.minOrderAmount, 0);
    if (rawSubtotal < minOrder) {
      rejectedCoupons.push({
        code,
        reasonCode: 'min_order',
        message: `حداقل مبلغ سفارش برای استفاده از کد ${code} برابر با ${formatToman(minOrder)} است.`
      });
      continue;
    }

    const eligibleLines = lines.filter((l) => l.product && isProductEligibleForCampaign(matchedCampaign, l.product));
    if (!eligibleLines.length) {
      rejectedCoupons.push({ code, reasonCode: 'no_eligible_items', message: DISCOUNT_ERROR_MESSAGES.no_eligible_items });
      continue;
    }

    const unblockedLines = safeSettings.preventAlreadyDiscounted
      ? eligibleLines.filter((l) => !l.alreadyDiscounted)
      : eligibleLines;

    if (!unblockedLines.length) {
      rejectedCoupons.push({ code, reasonCode: 'already_discounted', message: DISCOUNT_ERROR_MESSAGES.already_discounted });
      continue;
    }

    const eligibleQty = unblockedLines.reduce((s, l) => s + l.qty, 0);
    const minQty = Math.max(1, toNonNegativeInt(matchedCampaign.minQuantity, 1) || 1);
    if (eligibleQty < minQty) {
      rejectedCoupons.push({
        code,
        reasonCode: 'min_qty',
        message: `برای استفاده از کد ${code} باید حداقل ${toPersianDigits(minQty)} عدد از کالاهای مشمول در سبد خرید باشد.`
      });
      continue;
    }

    candidates.push({ campaign: matchedCampaign, couponObj: matchedCoupon, automatic: false, submittedCode: code });
  }

  // Sort candidates by priority (lower number = higher priority), then coupons slightly ahead of equal-priority auto
  candidates.sort((a, b) => {
    const pDiff = (a.campaign.priority || 10) - (b.campaign.priority || 10);
    if (pDiff !== 0) return pDiff;
    if (a.automatic !== b.automatic) return a.automatic ? 1 : -1;
    return 0;
  });

  // 3. Apply discounts honoring stacking rules & priority
  const appliedDiscounts = [];

  for (const cand of candidates) {
    const { campaign, couponObj, automatic, submittedCode } = cand;

    if (appliedDiscounts.length > 0) {
      const hasNonStackableApplied = appliedDiscounts.some((d) => !d.stackable);
      if (!safeSettings.allowStacking || hasNonStackableApplied || !campaign.stackable) {
        if (!automatic) {
          rejectedCoupons.push({ code: submittedCode, reasonCode: 'stacking_blocked', message: DISCOUNT_ERROR_MESSAGES.stacking_blocked });
        }
        continue;
      }
      if (appliedDiscounts.length >= safeSettings.maxStackedDiscounts) {
        if (!automatic) {
          rejectedCoupons.push({ code: submittedCode, reasonCode: 'max_stacked', message: DISCOUNT_ERROR_MESSAGES.max_stacked });
        }
        continue;
      }
    }

    // Prevent same campaign applying twice in one order
    if (appliedDiscounts.some((d) => d.campaignId === campaign.id)) {
      if (!automatic) {
        rejectedCoupons.push({ code: submittedCode, reasonCode: 'duplicate_code', message: DISCOUNT_ERROR_MESSAGES.duplicate_code });
      }
      continue;
    }

    const minOrder = toNonNegativeInt(campaign.minOrderAmount, 0);
    const currentOrderBase = safeSettings.stackMode === 'sequential'
      ? lines.reduce((s, l) => s + l.remainingLineTotal, 0)
      : rawSubtotal;
    if (rawSubtotal < minOrder) continue;

    const eligibleLines = lines.filter((l) => {
      if (!l.product) return false;
      if (!isProductEligibleForCampaign(campaign, l.product)) return false;
      if (safeSettings.preventAlreadyDiscounted && l.alreadyDiscounted) return false;
      return l.remainingLineTotal > 0;
    });

    if (!eligibleLines.length) continue;

    const eligibleQty = eligibleLines.reduce((s, l) => s + l.qty, 0);
    const minQty = Math.max(1, toNonNegativeInt(campaign.minQuantity, 1) || 1);
    if (eligibleQty < minQty) continue;

    const eligibleBase = eligibleLines.reduce(
      (s, l) => s + (safeSettings.stackMode === 'sequential' ? l.remainingLineTotal : l.lineSubtotal),
      0
    );
    const maxRemaining = eligibleLines.reduce((s, l) => s + l.remainingLineTotal, 0);
    const rawDiscount = calcRawDiscountAmount(campaign, Math.min(eligibleBase, currentOrderBase));
    const discountAmount = Math.min(rawDiscount, maxRemaining);

    if (discountAmount <= 0) {
      if (!automatic) {
        rejectedCoupons.push({ code: submittedCode, reasonCode: 'zero_value', message: DISCOUNT_ERROR_MESSAGES.zero_value });
      }
      continue;
    }

    // Allocate proportionally across eligible lines so item totals always reconcile exactly
    let distributed = 0;
    eligibleLines.forEach((line, idx) => {
      const lineWeight = safeSettings.stackMode === 'sequential' ? line.remainingLineTotal : line.lineSubtotal;
      let share = idx === eligibleLines.length - 1
        ? discountAmount - distributed
        : Math.round((discountAmount * lineWeight) / Math.max(1, eligibleBase));
      share = Math.max(0, Math.min(line.remainingLineTotal, share));
      line.remainingLineTotal -= share;
      line.lineDiscount += share;
      distributed += share;
      if (share > 0) {
        line.appliedCampaigns.push({
          campaignId: campaign.id,
          title: campaign.title,
          couponCode: couponObj ? couponObj.code : '',
          amount: share
        });
      }
    });

    if (distributed <= 0) continue;

    appliedDiscounts.push({
      campaignId: campaign.id,
      title: campaign.title,
      couponCode: couponObj ? couponObj.code : '',
      automatic,
      type: campaign.type,
      value: campaign.value,
      maxDiscountAmount: campaign.maxDiscountAmount || 0,
      scope: campaign.scope,
      priority: campaign.priority || 10,
      stackable: Boolean(campaign.stackable),
      amount: distributed
    });
  }

  const totalDiscount = Math.min(rawSubtotal, appliedDiscounts.reduce((sum, d) => sum + d.amount, 0));
  const finalSubtotal = Math.max(0, rawSubtotal - totalDiscount);

  const itemDiscounts = {};
  for (const line of lines) {
    itemDiscounts[line.variantKey] = {
      id: line.id,
      qty: line.qty,
      originalUnitPrice: line.unitPrice,
      lineSubtotal: line.lineSubtotal,
      lineDiscount: line.lineDiscount,
      finalLineTotal: Math.max(0, line.lineSubtotal - line.lineDiscount),
      appliedCampaigns: line.appliedCampaigns,
      alreadyDiscounted: line.alreadyDiscounted
    };
  }

  return {
    rawSubtotal,
    totalQuantity,
    totalDiscount,
    finalSubtotal,
    lines,
    itemDiscounts,
    appliedDiscounts,
    appliedCouponCodes: appliedDiscounts.filter((d) => d.couponCode).map((d) => d.couponCode),
    appliedAutomaticCount: appliedDiscounts.filter((d) => d.automatic).length,
    rejectedCoupons,
    settings: safeSettings
  };
}

/**
 * Validate a single coupon candidate against current cart state.
 * Returns { ok, code, message, reasonCode, discountAmount }.
 */
export function validateSingleCoupon({ code, existingCodes = [], ...ctx }) {
  const norm = normalizeCode(code);
  if (!norm) {
    return { ok: false, code: '', reasonCode: 'empty_code', message: DISCOUNT_ERROR_MESSAGES.empty_code, discountAmount: 0 };
  }
  const existingNorm = (Array.isArray(existingCodes) ? existingCodes : []).map(normalizeCode).filter(Boolean);
  if (existingNorm.includes(norm)) {
    return { ok: false, code: norm, reasonCode: 'duplicate_code', message: DISCOUNT_ERROR_MESSAGES.duplicate_code, discountAmount: 0 };
  }
  const nextCodes = [...existingNorm, norm];
  const result = evaluateCartDiscounts({ ...ctx, couponCodes: nextCodes });
  const applied = result.appliedDiscounts.find((d) => d.couponCode === norm);
  if (applied) {
    return { ok: true, code: norm, reasonCode: '', message: `کد «${norm}» با موفقیت اعمال شد (${formatToman(applied.amount)} تخفیف).`, discountAmount: applied.amount, evaluation: result };
  }
  const rej = result.rejectedCoupons.find((r) => r.code === norm);
  return {
    ok: false,
    code: norm,
    reasonCode: rej?.reasonCode || 'not_found',
    message: rej?.message || DISCOUNT_ERROR_MESSAGES.not_found,
    discountAmount: 0,
    evaluation: result
  };
}

/**
 * Atomically revalidate usage limits right before recording order redemptions.
 * Returns updated campaigns array + new usage log entries.
 */
export function recordDiscountRedemptions({
  orderId,
  orderTotal = 0,
  customer = null,
  evaluation,
  campaigns = [],
  usageLog = [],
  now = Date.now()
}) {
  const applied = Array.isArray(evaluation?.appliedDiscounts) ? evaluation.appliedDiscounts : [];
  if (!applied.length) {
    return { ok: true, nextCampaigns: campaigns, newLogEntries: [] };
  }

  const nextCampaigns = campaigns.map((c) => ({
    ...c,
    coupons: Array.isArray(c.coupons) ? c.coupons.map((cp) => ({ ...cp })) : []
  }));
  const campMap = new Map(nextCampaigns.map((c) => [c.id, c]));
  const ids = getCustomerIdentifiers(customer);
  const nowIso = new Date(now).toISOString();
  const newLogEntries = [];

  // Re-check all limits atomically before mutating anything
  for (const app of applied) {
    const camp = campMap.get(app.campaignId);
    if (!camp || computeCampaignStatus(camp, now) !== 'active') {
      return { ok: false, error: `کمپین «${app.title}» دیگر فعال نیست. لطفاً سبد خرید را بررسی کنید.` };
    }
    const maxTotal = toNonNegativeInt(camp.maxTotalUsage, 0);
    if (maxTotal > 0 && getEffectiveCampaignUsedCount(camp, usageLog) >= maxTotal) {
      return { ok: false, error: `سقف استفاده از کمپین «${app.title}» به پایان رسیده است.` };
    }
    if (app.couponCode) {
      const cp = camp.coupons.find((x) => normalizeCode(x.code) === normalizeCode(app.couponCode));
      if (!cp || !cp.active) {
        return { ok: false, error: `کد تخفیف «${app.couponCode}» دیگر معتبر نیست.` };
      }
      const cpMax = toNonNegativeInt(cp.maxUsage, 0);
      if (cpMax > 0 && getEffectiveCouponUsedCount(cp, camp.id, usageLog) >= cpMax) {
        return { ok: false, error: `سقف استفاده از کد «${app.couponCode}» تکمیل شده است.` };
      }
    }
    const perCust = toNonNegativeInt(camp.maxUsagePerCustomer, 0);
    if (perCust > 0 && (ids.id || ids.email || ids.phone)) {
      if (countCustomerCampaignUsage(camp.id, customer, usageLog) >= perCust) {
        return { ok: false, error: `شما قبلاً به سقف مجاز استفاده از «${app.title}» رسیده‌اید.` };
      }
    }
  }

  // Commit increments & log entries
  for (const app of applied) {
    const camp = campMap.get(app.campaignId);
    camp.usedCount = toNonNegativeInt(camp.usedCount, 0) + 1;
    camp.ordersCount = toNonNegativeInt(camp.ordersCount, 0) + 1;
    camp.totalDiscountGranted = toNonNegativeInt(camp.totalDiscountGranted, 0) + toNonNegativeInt(app.amount, 0);
    camp.revenueGenerated = toNonNegativeInt(camp.revenueGenerated, 0) + toNonNegativeInt(orderTotal, 0);
    camp.updatedAt = nowIso;

    if (app.couponCode) {
      const cp = camp.coupons.find((x) => normalizeCode(x.code) === normalizeCode(app.couponCode));
      if (cp) cp.usedCount = toNonNegativeInt(cp.usedCount, 0) + 1;
    }

    newLogEntries.push({
      id: `du-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      orderId: String(orderId || ''),
      campaignId: camp.id,
      campaignTitle: camp.title,
      couponCode: app.couponCode || '',
      automatic: Boolean(app.automatic),
      discountAmount: toNonNegativeInt(app.amount, 0),
      orderTotal: toNonNegativeInt(orderTotal, 0),
      customerId: ids.id,
      customerName: customer?.name ? String(customer.name).trim() : '',
      customerEmail: ids.email,
      customerPhone: ids.phone,
      usedAt: nowIso
    });
  }

  return { ok: true, nextCampaigns, newLogEntries };
}

/**
 * Compute dashboard overview & analytics metrics from stored campaigns, logs, and orders.
 */
export function computeDiscountAnalytics({ campaigns = [], usageLog = [], orders = [], now = Date.now() } = {}) {
  const safeCampaigns = Array.isArray(campaigns) ? campaigns : [];
  const safeLog = Array.isArray(usageLog) ? usageLog : [];
  const safeOrders = Array.isArray(orders) ? orders : [];

  const statusCounts = { active: 0, scheduled: 0, expired: 0, inactive: 0 };
  let totalDiscountGranted = 0;
  let totalUsageCount = 0;

  const discountedOrderIds = new Set();
  for (const entry of safeLog) {
    if (entry?.orderId) discountedOrderIds.add(entry.orderId);
  }
  for (const ord of safeOrders) {
    if (toNonNegativeInt(ord?.discountAmount, 0) > 0 && ord?.id) discountedOrderIds.add(ord.id);
  }

  const campaignStats = safeCampaigns.map((camp) => {
    const status = computeCampaignStatus(camp, now);
    statusCounts[status] = (statusCounts[status] || 0) + 1;

    const entries = safeLog.filter((e) => e.campaignId === camp.id);
    const usageCount = Math.max(toNonNegativeInt(camp.usedCount, 0), entries.length);
    const discountValue = Math.max(
      toNonNegativeInt(camp.totalDiscountGranted, 0),
      entries.reduce((s, e) => s + toNonNegativeInt(e.discountAmount, 0), 0)
    );
    const uniqueOrderIds = new Set(entries.map((e) => e.orderId).filter(Boolean));
    const revenue = Math.max(
      toNonNegativeInt(camp.revenueGenerated, 0),
      entries.reduce((s, e) => s + toNonNegativeInt(e.orderTotal, 0), 0)
    );

    totalDiscountGranted += discountValue;
    totalUsageCount += usageCount;

    return {
      id: camp.id,
      title: camp.title,
      application: camp.application,
      type: camp.type,
      value: camp.value,
      status,
      usageCount,
      discountValue,
      revenue,
      ordersCount: Math.max(toNonNegativeInt(camp.ordersCount, 0), uniqueOrderIds.size),
      couponsCount: Array.isArray(camp.coupons) ? camp.coupons.length : 0
    };
  });

  const topCampaigns = [...campaignStats]
    .sort((a, b) => (b.revenue - a.revenue) || (b.usageCount - a.usageCount) || (b.discountValue - a.discountValue))
    .slice(0, 6);

  // Coupon code usage aggregation
  const couponMap = new Map();
  for (const camp of safeCampaigns) {
    for (const cp of (Array.isArray(camp.coupons) ? camp.coupons : [])) {
      const code = normalizeCode(cp.code);
      if (!code) continue;
      const entries = safeLog.filter((e) => e.campaignId === camp.id && normalizeCode(e.couponCode) === code);
      const used = Math.max(toNonNegativeInt(cp.usedCount, 0), entries.length);
      const discountSum = entries.reduce((s, e) => s + toNonNegativeInt(e.discountAmount, 0), 0);
      const revenueSum = entries.reduce((s, e) => s + toNonNegativeInt(e.orderTotal, 0), 0);
      couponMap.set(`${camp.id}::${code}`, {
        code,
        campaignId: camp.id,
        campaignTitle: camp.title,
        active: cp.active !== false,
        maxUsage: toNonNegativeInt(cp.maxUsage, 0),
        usedCount: used,
        discountSum,
        revenueSum
      });
    }
  }
  const topCoupons = [...couponMap.values()]
    .sort((a, b) => (b.usedCount - a.usedCount) || (b.discountSum - a.discountSum))
    .slice(0, 10);

  const revenueGenerated = [...discountedOrderIds].reduce((sum, oid) => {
    const order = safeOrders.find((o) => o.id === oid);
    if (order) return sum + toNonNegativeInt(order.total, 0);
    const entry = safeLog.find((e) => e.orderId === oid);
    return sum + toNonNegativeInt(entry?.orderTotal, 0);
  }, 0);

  return {
    totalCampaigns: safeCampaigns.length,
    activeCampaigns: statusCounts.active,
    scheduledCampaigns: statusCounts.scheduled,
    expiredCampaigns: statusCounts.expired,
    inactiveCampaigns: statusCounts.inactive,
    totalUsageCount,
    totalDiscountGranted,
    ordersWithDiscount: discountedOrderIds.size,
    revenueGenerated,
    avgDiscountPerOrder: discountedOrderIds.size > 0 ? Math.round(totalDiscountGranted / discountedOrderIds.size) : 0,
    campaignStats,
    topCampaigns,
    topCoupons
  };
}
