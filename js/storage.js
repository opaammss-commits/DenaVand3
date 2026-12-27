/**
 * DENAVAND — Storage Repository
 * Admin data uses the authenticated server/MySQL adapter when the admin session is active.
 * Shopper preferences and cart state remain browser-local until their own integration stage.
 *
 * NOTE: Never use localStorage for real authentication tokens or payment data.
 */

import { INITIAL_PRODUCTS } from '../data/products.js';
import { INITIAL_CATEGORIES } from '../data/categories.js';
import { INITIAL_JOURNAL } from '../data/journal.js';
import {
  DEMO_ORDERS,
  DEMO_COUPONS,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_CUSTOMIZE_BTN_CONFIG,
  DEFAULT_TRUST_MODAL_CONFIG,
  DEFAULT_DISCOUNT_SETTINGS,
  INITIAL_DISCOUNT_CAMPAIGNS
} from '../data/admin-demo.js';
import { DEFAULT_THEMES } from '../data/theme-defaults.js';
import { DEFAULT_SEO_SETTINGS, DEFAULT_STATIC_PAGES_SEO } from './seo-engine.js';

let remoteAdmin = null;

function readAdmin(key, fallback) {
  if (!remoteAdmin) return readJSON(key, fallback);
  const value = remoteAdmin.state[key];
  return value === undefined ? structuredClone(fallback) : structuredClone(value);
}

function writeAdmin(key, value) {
  if (!remoteAdmin) return writeJSON(key, value);
  remoteAdmin.state[key] = structuredClone(value);
  remoteAdmin.persist(remoteAdmin.state).catch((error) => remoteAdmin.onError?.(error));
  return true;
}

const KEYS = {
  THEME_MODE: 'denavand_theme_mode',
  THEME_CONFIG: 'denavand_theme_config',
  CART: 'denavand_cart',
  WISHLIST: 'denavand_wishlist',
  COMPARE: 'denavand_compare',
  RECENT: 'denavand_recently_viewed',
  SEARCH_HISTORY: 'denavand_search_history',
  PRODUCTS: 'denavand_products',
  CATEGORIES: 'denavand_categories',
  JOURNAL: 'denavand_journal',
  ORDERS: 'denavand_orders',
  COUPONS: 'denavand_coupons',
  DISCOUNT_CAMPAIGNS: 'denavand_discount_campaigns',
  DISCOUNT_SETTINGS: 'denavand_discount_settings',
  APPLIED_COUPONS: 'denavand_applied_coupons',
  DISCOUNT_USAGE_LOG: 'denavand_discount_usage_log',
  HOMEPAGE: 'denavand_homepage_config',
  SETTINGS: 'denavand_site_settings',
  CUSTOMIZE_BTN: 'denavand_customize_btn',
  CUSTOM_REQUESTS: 'denavand_custom_requests',
  TRUST_MODAL: 'denavand_trust_modal_config',
  SEO_SETTINGS: 'denavand_seo_settings',
  SEO_PAGES: 'denavand_seo_pages',
  SEO_REDIRECTS: 'denavand_seo_redirects',
  SEO_MEDIA_ALTS: 'denavand_seo_media_alts',
  ACCOUNT: 'denavand_demo_account'
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw);
  } catch {
    return structuredClone(fallback);
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const Store = {
  KEYS,
  enableRemoteAdmin: (state, persist, onError) => { remoteAdmin = { state: structuredClone(state || {}), persist, onError }; },
  disableRemoteAdmin: () => { remoteAdmin = null; },

  // Theme
  getThemeMode: () => {
    const val = localStorage.getItem(KEYS.THEME_MODE);
    return val === 'light' || val === 'dim' || val === 'dark' ? val : 'dark';
  },
  setThemeMode: (mode) => localStorage.setItem(KEYS.THEME_MODE, mode),
  getThemeConfig: () => {
    const saved = readAdmin(KEYS.THEME_CONFIG, null);
    if (!saved) return structuredClone(DEFAULT_THEMES);
    return {
      dark: { ...DEFAULT_THEMES.dark, ...(saved.dark || {}) },
      light: { ...DEFAULT_THEMES.light, ...(saved.light || {}) },
      dim: { ...DEFAULT_THEMES.dim, ...(saved.dim || {}) }
    };
  },
  setThemeConfig: (cfg) => writeAdmin(KEYS.THEME_CONFIG, cfg),

  // Catalog
  getProducts: () => readAdmin(KEYS.PRODUCTS, INITIAL_PRODUCTS),
  setProducts: (list) => writeAdmin(KEYS.PRODUCTS, list),
  getCategories: () => readAdmin(KEYS.CATEGORIES, INITIAL_CATEGORIES),
  setCategories: (list) => writeAdmin(KEYS.CATEGORIES, list),
  getJournal: () => readAdmin(KEYS.JOURNAL, INITIAL_JOURNAL),
  setJournal: (list) => writeAdmin(KEYS.JOURNAL, list),

  // Cart & Shopping
  getCart: () => readJSON(KEYS.CART, []),
  setCart: (items) => writeJSON(KEYS.CART, items),
  getWishlist: () => readJSON(KEYS.WISHLIST, []),
  setWishlist: (ids) => writeJSON(KEYS.WISHLIST, ids),
  getCompare: () => readJSON(KEYS.COMPARE, []),
  setCompare: (ids) => writeJSON(KEYS.COMPARE, ids),
  getRecentlyViewed: () => readJSON(KEYS.RECENT, []),
  addRecentlyViewed: (id) => {
    const current = readJSON(KEYS.RECENT, []).filter((x) => x !== id);
    current.unshift(id);
    writeJSON(KEYS.RECENT, current.slice(0, 8));
  },
  getSearchHistory: () => readJSON(KEYS.SEARCH_HISTORY, []),
  addSearchHistory: (q) => {
    const term = q.trim();
    if (!term) return;
    const list = readJSON(KEYS.SEARCH_HISTORY, []).filter((x) => x !== term);
    list.unshift(term);
    writeJSON(KEYS.SEARCH_HISTORY, list.slice(0, 6));
  },
  clearSearchHistory: () => writeJSON(KEYS.SEARCH_HISTORY, []),

  // Orders & Coupons (Demo)
  getOrders: () => readAdmin(KEYS.ORDERS, []),
  getCustomers: () => readAdmin('denavand_customers', []),
  setOrders: (orders) => writeAdmin(KEYS.ORDERS, orders),
  getCoupons: () => readAdmin(KEYS.COUPONS, DEMO_COUPONS),
  setCoupons: (coupons) => writeAdmin(KEYS.COUPONS, coupons),

  // Advanced Discount Management System (API-Ready Repository)
  getDiscountCampaigns: () => {
    const saved = readAdmin(KEYS.DISCOUNT_CAMPAIGNS, null);
    if (Array.isArray(saved)) return saved;
    const seeded = structuredClone(INITIAL_DISCOUNT_CAMPAIGNS);
    const existingCodes = new Set(
      seeded.flatMap((c) => (Array.isArray(c.coupons) ? c.coupons.map((cp) => String(cp.code || '').toUpperCase()) : []))
    );
    const legacy = readAdmin(KEYS.COUPONS, []);
    if (Array.isArray(legacy)) {
      legacy.forEach((lc, idx) => {
        const code = String(lc?.code || '').trim().toUpperCase();
        if (!code || existingCodes.has(code)) return;
        existingCodes.add(code);
        seeded.push({
          id: `cmp-legacy-${idx}-${code.toLowerCase()}`,
          title: lc.note || `کد تخفیف ${code}`,
          description: 'منتقل‌شده از بخش تخفیف‌ها و کدها',
          application: 'coupon',
          type: lc.type === 'fixed' ? 'fixed' : 'percent',
          value: Number(lc.value) || 0,
          maxDiscountAmount: 0,
          scope: 'store',
          active: lc.active !== false,
          stackable: false,
          priority: 50,
          minOrderAmount: Number(lc.minOrder) || 0,
          minQuantity: 1,
          startDate: '',
          startTime: '00:00',
          endDate: '',
          endTime: '23:59',
          maxTotalUsage: 0,
          maxUsagePerCustomer: 0,
          firstPurchaseOnly: false,
          eligibleProducts: [],
          excludedProducts: [],
          eligibleCategories: [],
          eligibleCustomers: [],
          usedCount: 0,
          totalDiscountGranted: 0,
          revenueGenerated: 0,
          ordersCount: 0,
          coupons: [{ code, active: lc.active !== false, maxUsage: 0, usedCount: 0, createdAt: new Date().toISOString() }],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      });
    }
    return seeded;
  },
  setDiscountCampaigns: (list) => writeAdmin(KEYS.DISCOUNT_CAMPAIGNS, Array.isArray(list) ? list : []),
  getDiscountSettings: () => ({ ...DEFAULT_DISCOUNT_SETTINGS, ...readAdmin(KEYS.DISCOUNT_SETTINGS, {}) }),
  setDiscountSettings: (cfg) => writeAdmin(KEYS.DISCOUNT_SETTINGS, { ...DEFAULT_DISCOUNT_SETTINGS, ...(cfg || {}) }),
  getAppliedCoupons: () => {
    const list = readAdmin(KEYS.APPLIED_COUPONS, []);
    return Array.isArray(list) ? list.filter((c) => typeof c === 'string' && c.trim()) : [];
  },
  setAppliedCoupons: (codes) => writeAdmin(KEYS.APPLIED_COUPONS, [...new Set((Array.isArray(codes) ? codes : []).map((c) => String(c || '').trim().toUpperCase()).filter(Boolean))]),
  getDiscountUsageLog: () => {
    const list = readAdmin(KEYS.DISCOUNT_USAGE_LOG, []);
    return Array.isArray(list) ? list : [];
  },
  setDiscountUsageLog: (entries) => writeAdmin(KEYS.DISCOUNT_USAGE_LOG, Array.isArray(entries) ? entries : []),
  addDiscountUsageEntries: (entries) => {
    const current = readAdmin(KEYS.DISCOUNT_USAGE_LOG, []);
    const next = [...(Array.isArray(entries) ? entries : []), ...(Array.isArray(current) ? current : [])];
    return writeAdmin(KEYS.DISCOUNT_USAGE_LOG, next.slice(0, 500));
  },

  // CMS & Settings
  getHomepageConfig: () => {
    const saved = readAdmin(KEYS.HOMEPAGE, null);
    if (!saved) return structuredClone(DEFAULT_HOMEPAGE_CONFIG);
    const normalizeBrand = (str) => (typeof str === 'string' ? str.replaceAll('دناوند', 'دِناوند') : str);
    return {
      ...DEFAULT_HOMEPAGE_CONFIG,
      ...saved,
      hero: { ...DEFAULT_HOMEPAGE_CONFIG.hero, ...(saved.hero || {}) },
      promoBanner: { ...DEFAULT_HOMEPAGE_CONFIG.promoBanner, ...(saved.promoBanner || {}) },
      sections: (Array.isArray(saved.sections) ? saved.sections : DEFAULT_HOMEPAGE_CONFIG.sections)
        .filter((s) => !['categories', 'collections', 'story', 'journal'].includes(s.id))
        .map((s) => ({ ...s, title: normalizeBrand(s.title) }))
    };
  },
  setHomepageConfig: (cfg) => writeAdmin(KEYS.HOMEPAGE, cfg),
  getSettings: () => {
    const merged = { ...DEFAULT_SITE_SETTINGS, ...readAdmin(KEYS.SETTINGS, {}) };
    return {
      ...merged,
      persianName: typeof merged.persianName === 'string' ? merged.persianName.replaceAll('دناوند', 'دِناوند') : merged.persianName,
      address: typeof merged.address === 'string' ? merged.address.replaceAll('دناوند', 'دِناوند') : merged.address
    };
  },
  setSettings: (s) => writeAdmin(KEYS.SETTINGS, s),

  // Customize Button Theme & Submitted Customer Requests
  getCustomizeBtnConfig: () => ({ ...DEFAULT_CUSTOMIZE_BTN_CONFIG, ...readAdmin(KEYS.CUSTOMIZE_BTN, {}) }),
  setCustomizeBtnConfig: (cfg) => writeAdmin(KEYS.CUSTOMIZE_BTN, cfg),
  getCustomRequests: () => readAdmin(KEYS.CUSTOM_REQUESTS, []),
  addCustomRequest: (req) => {
    const list = readAdmin(KEYS.CUSTOM_REQUESTS, []);
    list.unshift(req);
    return writeAdmin(KEYS.CUSTOM_REQUESTS, list);
  },
  deleteCustomRequest: (id) => {
    const normalizedId = String(id);
    const next = readAdmin(KEYS.CUSTOM_REQUESTS, []).filter((r) => String(r.id) !== normalizedId);
    if (remoteAdmin) {
      const deleted = Array.isArray(remoteAdmin.state.denavand_deleted_custom_requests)
        ? remoteAdmin.state.denavand_deleted_custom_requests : [];
      remoteAdmin.state.denavand_deleted_custom_requests = [...new Set([...deleted, normalizedId])];
    }
    return writeAdmin(KEYS.CUSTOM_REQUESTS, next);
  },

  // Trust Modal ("خرید مطمئن از دِناوند" — eNamad, Instagram & 4 custom sections)
  getTrustModalConfig: () => {
    const saved = readAdmin(KEYS.TRUST_MODAL, null);
    if (!saved) return structuredClone(DEFAULT_TRUST_MODAL_CONFIG);
    const savedItems = Array.isArray(saved.items) ? saved.items : [];
    const items = DEFAULT_TRUST_MODAL_CONFIG.items.map((def, idx) => ({
      ...def,
      ...(savedItems[idx] || {})
    }));
    return {
      ...DEFAULT_TRUST_MODAL_CONFIG,
      ...saved,
      items
    };
  },
  setTrustModalConfig: (cfg) => writeAdmin(KEYS.TRUST_MODAL, cfg),

  // Advanced Manual SEO Management System (Zero AI)
  getSeoSettings: () => ({
    ...DEFAULT_SEO_SETTINGS,
    ...(readAdmin(KEYS.SEO_SETTINGS, {}) || {})
  }),
  setSeoSettings: (cfg) => writeAdmin(KEYS.SEO_SETTINGS, { ...DEFAULT_SEO_SETTINGS, ...(cfg || {}) }),
  getSeoPages: () => {
    const saved = readAdmin(KEYS.SEO_PAGES, null);
    if (!saved || typeof saved !== 'object') return structuredClone(DEFAULT_STATIC_PAGES_SEO);
    const merged = structuredClone(DEFAULT_STATIC_PAGES_SEO);
    for (const [k, v] of Object.entries(saved)) {
      if (v && typeof v === 'object') {
        merged[k] = merged[k] ? { ...merged[k], ...v } : v;
      }
    }
    return merged;
  },
  setSeoPages: (pagesMap) => writeAdmin(KEYS.SEO_PAGES, pagesMap && typeof pagesMap === 'object' ? pagesMap : {}),
  getSeoRedirects: () => {
    const list = readAdmin(KEYS.SEO_REDIRECTS, []);
    return Array.isArray(list) ? list : [];
  },
  setSeoRedirects: (list) => writeAdmin(KEYS.SEO_REDIRECTS, Array.isArray(list) ? list : []),
  getSeoMediaAlts: () => {
    const map = readAdmin(KEYS.SEO_MEDIA_ALTS, {});
    return map && typeof map === 'object' ? map : {};
  },
  setSeoMediaAlts: (map) => writeAdmin(KEYS.SEO_MEDIA_ALTS, map && typeof map === 'object' ? map : {}),
  getResolvedImageAlt: (src, fallback = '') => {
    if (!src) return fallback;
    const map = readAdmin(KEYS.SEO_MEDIA_ALTS, {});
    const val = map && typeof map === 'object' ? map[src] : '';
    return (typeof val === 'string' && val.trim()) ? val.trim() : fallback;
  },

  // Demo Customer Account Profile (Strictly UI prototype only)
  getAccount: () => readJSON(KEYS.ACCOUNT, {
    loggedIn: false,
    name: 'آرش مهرابی',
    email: 'arash.demo@example.ir',
    phone: '۰۹۱۲۳۴۵۶۷۸۹',
    addresses: [
      {
        id: 'addr-1',
        title: 'منزل',
        province: 'تهران',
        city: 'تهران',
        address: 'خیابان فرشته، بن‌بست نمونه، پلاک ۱۴، واحد ۳',
        postalCode: '1965812345'
      }
    ]
  }),
  setAccount: (acc) => writeJSON(KEYS.ACCOUNT, acc)
};
