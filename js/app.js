/**
 * DENAVAND — Storefront Application Bootstrapper
 * Includes configured redirect resolution and page-level SEO head synchronization.
 */

import { initTheme } from './theme-manager.js';
import { Store } from './storage.js';
import { Api } from './api-client.js';
import { mountStoreShell } from './shell.js';
import { initHomepage } from './homepage.js';
import { initCatalogPage } from './filters.js';
import { initProductDetailPage } from './product-page.js';
import { initCustomizePage } from './customize-page.js';
import { initCartPage } from './cart-page.js';
import { initCheckoutPage } from './checkout-page.js';
import { initAccountPage } from './account-page.js';
import { initWishlistPage, initComparePage, initBlogPage, initContactPage } from './editorial-pages.js';
import {
  applyPageSeo,
  buildOrganizationSchema,
  buildWebSiteSchema,
  formatRobotsDirective,
  resolveRedirect
} from './seo-engine.js';

initTheme();

function applyStaticPageSeo(page) {
  const globalSeo = Store.getSeoSettings();
  const pagesSeo = Store.getSeoPages();
  const siteSettings = Store.getSettings();

  if (['cart', 'checkout', 'account', 'wishlist', 'compare', 'admin'].includes(page)) {
    applyPageSeo({
      globalSeo,
      title: document.title,
      robots: 'noindex, nofollow'
    });
    return;
  }

  const pageKey = page === 'category' ? 'categories' : page;
  const pageCfg = pagesSeo[pageKey];
  if (!pageCfg) return;

  const schemas = page === 'home'
    ? [buildOrganizationSchema(globalSeo, siteSettings), buildWebSiteSchema(globalSeo)]
    : [];

  applyPageSeo({
    globalSeo,
    title: pageCfg.seoTitle || document.title,
    description: pageCfg.metaDescription || globalSeo.defaultMetaDescription,
    keywords: pageCfg.keywords || '',
    canonicalUrl: pageCfg.canonicalUrl || '',
    robots: formatRobotsDirective(pageCfg.robotsIndex, pageCfg.robotsFollow),
    ogType: 'website',
    ogTitle: pageCfg.ogTitle || pageCfg.seoTitle,
    ogDescription: pageCfg.ogDescription || pageCfg.metaDescription,
    ogImage: pageCfg.ogImage || globalSeo.defaultOgImage,
    jsonLd: schemas
  });
}

async function hydratePublicStore() {
  try {
    const [categories, journal, config, discounts] = await Promise.all([
      Api.get('/categories'), Api.get('/journal'), Api.get('/site-config'), Api.get('/discounts')
    ]);
    if (Array.isArray(categories) && categories.length) Store.setCategories(categories);
    if (Array.isArray(journal) && journal.length) Store.setJournal(journal);
    if (Array.isArray(discounts?.campaigns)) Store.setDiscountCampaigns(discounts.campaigns);
    if (discounts?.settings) Store.setDiscountSettings(discounts.settings);
    if (config && typeof config === 'object') {
      if (config.site_settings) Store.setSettings(config.site_settings);
      if (config.discount_settings) Store.setDiscountSettings(config.discount_settings);
      if (config.homepage_config) Store.setHomepageConfig(config.homepage_config);
      if (config.theme_config) Store.setThemeConfig(config.theme_config);
      if (config.seo_settings) Store.setSeoSettings(config.seo_settings);
      if (config.seo_pages) Store.setSeoPages(config.seo_pages);
      if (config.seo_redirects) Store.setSeoRedirects(config.seo_redirects);
      if (config.trust_modal) Store.setTrustModalConfig(config.trust_modal);
      if (config.customize_button) Store.setCustomizeBtnConfig(config.customize_button);
    }
    const first = await Api.get('/products?page=1&limit=60');
    const all = Array.isArray(first) ? [...first] : [];
    let page = 2;
    let more = Array.isArray(first) && first.length === 60;
    while (more && page <= 50) {
      const next = await Api.get(`/products?page=${page}&limit=60`);
      if (!Array.isArray(next) || next.length === 0) break;
      all.push(...next);
      more = next.length === 60;
      page++;
    }
    if (all.length) Store.setProducts(all);
  } catch (error) {
    console.warn('[DENAVAND] Server hydration skipped:', error?.message || error);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const page = document.body.dataset.page || '';
  if (page !== 'admin') {
    await hydratePublicStore();
    try {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      const redir = resolveRedirect(currentPath, Store.getSeoRedirects());
      if (redir && redir.destination && redir.destination !== currentPath) {
        window.location.replace(redir.destination);
        return;
      }
    } catch {
      // ignore redirect check errors
    }
    mountStoreShell();
    applyStaticPageSeo(page);
  }

  switch (page) {
    case 'home': initHomepage(); break;
    case 'shop': initCatalogPage({ isCategoryPage: false }); break;
    case 'category': initCatalogPage({ isCategoryPage: true }); break;
    case 'product': initProductDetailPage(); break;
    case 'customize': initCustomizePage(); break;
    case 'cart': initCartPage(); break;
    case 'checkout': initCheckoutPage(); break;
    case 'account': initAccountPage(); break;
    case 'wishlist': initWishlistPage(); break;
    case 'compare': initComparePage(); break;
    case 'blog': initBlogPage(); break;
    case 'contact': initContactPage(); break;
    default: break;
  }
});
