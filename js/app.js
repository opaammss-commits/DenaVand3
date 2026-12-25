/**
 * DENAVAND — Storefront Application Bootstrapper
 * Includes configured redirect resolution and page-level SEO head synchronization.
 */

import { initTheme } from './theme-manager.js';
import { Store } from './storage.js';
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

// Execute configured client-side redirects when visiting an old URL
try {
  const redir = resolveRedirect(`${window.location.pathname}${window.location.search}`, Store.getSeoRedirects());
  if (redir && redir.destination && redir.destination !== `${window.location.pathname}${window.location.search}`) {
    window.location.replace(redir.destination);
  }
} catch {
  // ignore redirect check errors
}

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

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page || '';

  if (page !== 'admin') {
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
