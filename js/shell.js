/**
 * DENAVAND — Shared Storefront Shell (Header, Mega Menu, Mobile Drawer, Cart Drawer, Theme Switcher, Footer)
 */

import { Store } from './storage.js';
import { MAIN_NAV, FOOTER_COLUMNS } from '../data/navigation.js';
import { THEME_LABELS } from '../data/theme-defaults.js';
import { ICONS } from './icons.js';
import { escapeHTML, showToast } from './utils.js';
import { setThemeMode, cycleThemeMode, getThemeMode } from './theme-manager.js';
import { syncCartUI } from './cart.js';
import { syncWishlistUI } from './wishlist.js';
import { initSearchOverlay } from './search.js';
import { closeQuickView, bindProductCardActions } from './products.js';

function getCurrentPageId() {
  const path = window.location.pathname;
  if (path === '/' || path.endsWith('/index.html')) return 'home';
  if (path.includes('shop.html')) return 'shop';
  if (path.includes('category.html')) return 'categories';
  if (path.includes('about.html')) return 'about';
  if (path.includes('blog.html')) return 'blog';
  return '';
}

export function mountStoreShell() {
  const headerMount = document.getElementById('site-header-mount');
  const footerMount = document.getElementById('site-footer-mount');
  const overlaysMount = document.getElementById('site-overlays-mount');
  const categories = Store.getCategories();
  const settings = Store.getSettings();
  const hp = Store.getHomepageConfig();
  const activePage = getCurrentPageId();
  const mode = getThemeMode();

  if (headerMount) {
    const promoHtml = hp.promoBanner?.enabled
      ? `<div style="background:var(--brand-primary);color:var(--btn-primary-text);font-size:0.78rem;text-align:center;padding:0.42rem 1rem;font-weight:500;">${escapeHTML(hp.promoBanner.text)}</div>`
      : '';

    headerMount.innerHTML = `
      <a href="#main-content" class="skip-link">رفتن به محتوای اصلی</a>
      ${promoHtml}
      <header class="site-header" role="banner">
        <div class="container header-inner">
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <button type="button" class="icon-btn mobile-menu-toggle" data-open-mobile-nav aria-label="منوی اصلی">
              ${ICONS.menu}
            </button>
            <a href="/index.html" class="brand-logo" aria-label="صفحه اصلی دِناوند">
              <span class="brand-logo-fa">${escapeHTML(settings.persianName || 'دِناوند')}</span>
              ${ICONS.brandMark}
              <span class="brand-logo-text">${escapeHTML(settings.brandName || 'DENAVAND')}</span>
            </a>
          </div>

          <nav class="primary-nav" aria-label="ناوبری اصلی">
            ${MAIN_NAV.map((item) => {
              const isActive = item.id === activePage ? 'active' : '';
              if (item.megaMenu) {
                return `
                  <div class="nav-item">
                    <a href="${item.href}" class="nav-link ${isActive}">
                      ${escapeHTML(item.label)}
                      ${ICONS.chevronDown}
                    </a>
                    <div class="mega-menu" role="region" aria-label="دسته‌بندی محصولات">
                      <div class="container mega-menu-grid">
                        <div>
                          <div class="mega-menu-title">دسته‌بندی‌های دِناوند</div>
                          <div class="mega-links">
                            ${categories.map((cat) => `
                              <a href="/pages/category.html?cat=${encodeURIComponent(cat.slug)}" class="mega-link">
                                <strong>${escapeHTML(cat.name)}</strong>
                                <span>${escapeHTML(cat.description.slice(0, 44))}...</span>
                              </a>`).join('')}
                          </div>
                        </div>
                        <div class="mega-featured">
                          <a href="/pages/category.html?cat=wall-art" class="mega-feature-card">
                            <img src="/src/assets/images/hero_denavand_wall_art_1798132419759.jpg" alt="تابلو و دیوارکوب دِناوند" referrerpolicy="no-referrer" />
                            <span class="mega-feature-caption">دیوارکوب‌های معماری و چندلایه</span>
                          </a>
                          <a href="/pages/category.html?cat=candle-holders" class="mega-feature-card">
                            <img src="/src/assets/images/product_candle_holder_set_1798132420420.jpg" alt="جاشمعی گردو و اکریلیک" referrerpolicy="no-referrer" />
                            <span class="mega-feature-caption">نور و بافت: جاشمعی و عودسوز</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>`;
              }
              return `<div class="nav-item"><a href="${item.href}" class="nav-link ${isActive}">${escapeHTML(item.label)}</a></div>`;
            }).join('')}
          </nav>

          <div class="header-actions">
            <button type="button" class="icon-btn" data-open-search aria-label="جستجو در محصولات">
              ${ICONS.search}
            </button>

            <button type="button" class="icon-btn theme-toggle-btn" id="theme-toggle-btn" aria-label="تغییر تم (فعلی: ${THEME_LABELS[mode]})" title="تغییر تم: ${THEME_LABELS[mode]}">
              <span class="theme-toggle-icon" id="theme-toggle-icon">${mode === 'light' ? ICONS.sun : mode === 'dim' ? ICONS.dim : ICONS.moon}</span>
            </button>

            <a href="/pages/wishlist.html" class="icon-btn header-hide-xs" aria-label="علاقه‌مندی‌ها">
              ${ICONS.heart}
              <span class="action-count" data-wishlist-count></span>
            </a>

            <a href="/pages/account.html" class="icon-btn" aria-label="حساب کاربری">
              ${ICONS.user}
            </a>

            <button type="button" class="icon-btn" data-open-cart aria-label="سبد خرید">
              ${ICONS.bag}
              <span class="action-count" data-cart-count></span>
            </button>
          </div>
        </div>
      </header>`;
  }

  if (footerMount) {
    footerMount.innerHTML = `
      <footer class="site-footer" role="contentinfo">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand">
              <a href="/index.html" class="brand-logo brand-logo--footer" aria-label="صفحه اصلی دِناوند">
                <span class="brand-logo-fa brand-logo-fa--lg">${escapeHTML(settings.persianName || 'دِناوند')}</span>
                ${ICONS.brandLockup}
              </a>
              <span class="footer-slogan">«${escapeHTML(settings.slogan || 'اصالت در اوج ظرافت')}»</span>
              <p>برند مستقل طراحی و ساخت آثار دکوراتیو چوبی، اکریلیک و برش دقیق لیزری. ترکیب هویت معماری ایرانی با زیبایی‌شناسی مینیمال معاصر.</p>
              <div style="margin-top:1rem;font-size:0.78rem;color:var(--text-muted);display:flex;flex-direction:column;gap:4px;">
                <span>ایمیل: <span class="mono">${escapeHTML(settings.contactEmail)}</span></span>
                <span>تلفن کارگاه: <span class="tabular">${escapeHTML(settings.contactPhone)}</span></span>
              </div>
            </div>

            ${FOOTER_COLUMNS.map((col) => `
              <div class="footer-col">
                <h4>${escapeHTML(col.title)}</h4>
                <div class="footer-links">
                  ${col.links.map((l) => `<a href="${l.href}">${escapeHTML(l.label)}</a>`).join('')}
                </div>
              </div>`).join('')}

            <div class="footer-col">
              <h4>خبرنامه دِناوند</h4>
              <p style="font-size:0.82rem;color:var(--text-muted);line-height:1.7;">از معرفی آثار جدید و تولیدات محدود کارگاه باخبر شوید.</p>
              <form class="newsletter-form" id="footer-newsletter-form">
                <label for="newsletter-email" class="sr-only">نشانی ایمیل</label>
                <input type="email" id="newsletter-email" class="input" placeholder="نشانی ایمیل شما" required />
                <button type="submit" class="btn btn-primary btn-sm">عضویت</button>
              </form>
              <div style="margin-top:1.25rem;display:flex;gap:1rem;font-size:0.78rem;color:var(--text-muted);">
                <a href="/pages/about.html">درباره ما</a>
                <a href="/pages/admin.html" style="color:var(--brand-primary);">ورود به پنل مدیریت</a>
              </div>
            </div>
          </div>

          <div class="footer-bottom">
            <span>© ۱۴۰۵ دِناوند (DENAVAND). تمامی حقوق محفوظ است.</span>
            <span>نسخه پیش‌نمایش فرانت‌اند با داده‌های نمونه · آماده اتصال به PHP/MySQL</span>
          </div>
        </div>
      </footer>`;
  }

  if (overlaysMount) {
    overlaysMount.innerHTML = `
      <div class="backdrop" id="site-backdrop"></div>

      <!-- Search Overlay -->
      <div class="search-overlay" id="search-overlay" role="dialog" aria-modal="true" aria-label="جستجو" aria-hidden="true">
        <div class="container">
          <div class="search-input-wrap">
            ${ICONS.search}
            <label for="global-search-input" class="sr-only">جستجوی محصول یا دسته‌بندی</label>
            <input type="search" id="global-search-input" placeholder="نام محصول، کد، متریال یا دسته‌بندی را بنویسید..." autocomplete="off" />
            <button type="button" class="btn btn-ghost btn-sm hidden" id="global-search-clear">پاک کردن</button>
            <button type="button" class="icon-btn" id="global-search-close" aria-label="بستن جستجو">${ICONS.close}</button>
          </div>
          <div id="global-search-results"></div>
        </div>
      </div>

      <!-- Cart Slide-Over Drawer -->
      <aside class="drawer drawer--left" id="cart-drawer" role="dialog" aria-modal="true" aria-label="سبد خرید" aria-hidden="true">
        <div class="drawer-header">
          <h2 style="font-size:1.1rem;">سبد خرید</h2>
          <button type="button" class="icon-btn" data-close-drawer="cart-drawer" aria-label="بستن">${ICONS.close}</button>
        </div>
        <div class="drawer-body" id="cart-drawer-body"></div>
        <div class="drawer-footer" id="cart-drawer-footer"></div>
      </aside>

      <!-- Slide-Over Navigation Drawer -->
      <aside class="drawer drawer--right" id="mobile-nav-drawer" role="dialog" aria-modal="true" aria-label="منوی اصلی" aria-hidden="true">
        <div class="drawer-header">
          <a href="/index.html" class="brand-logo" aria-label="صفحه اصلی دِناوند">
            <span class="brand-logo-fa">${escapeHTML(settings.persianName || 'دِناوند')}</span>
            ${ICONS.brandMark}
            <span class="brand-logo-text" style="font-size:1.15rem;">DENAVAND</span>
          </a>
          <button type="button" class="icon-btn" data-close-drawer="mobile-nav-drawer" aria-label="بستن">${ICONS.close}</button>
        </div>
        <div class="drawer-body">
          <div class="mobile-nav-list">
            ${MAIN_NAV.map((item) => `<a href="${item.href}" class="mobile-nav-link">${escapeHTML(item.label)} ${ICONS.arrowLeft}</a>`).join('')}
            <a href="/pages/category.html" class="mobile-nav-link">دسته‌بندی‌ها ${ICONS.arrowLeft}</a>
            <a href="/pages/wishlist.html" class="mobile-nav-link">علاقه‌مندی‌ها ${ICONS.arrowLeft}</a>
            <a href="/pages/contact.html" class="mobile-nav-link">تماس با ما ${ICONS.arrowLeft}</a>
            <a href="/pages/admin.html" class="mobile-nav-link" style="color:var(--brand-primary);">پنل مدیریت ${ICONS.arrowLeft}</a>
          </div>
          <div style="margin-top:1.75rem;">
            <div class="mega-menu-title">ظاهر وب‌سایت</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;">
              ${['dark', 'light', 'dim'].map((m) => `
                <button type="button" class="filter-tab ${m === mode ? 'active' : ''}" data-set-theme="${m}">${THEME_LABELS[m]}</button>`).join('')}
            </div>
          </div>
        </div>
      </aside>

      <!-- Quick View Modal -->
      <div class="modal" id="quickview-modal" role="dialog" aria-modal="true" aria-label="مشاهده سریع محصول" aria-hidden="true">
        <div class="modal-dialog">
          <button type="button" class="modal-close" id="quickview-close" aria-label="بستن">${ICONS.close}</button>
          <div id="quickview-content"></div>
        </div>
      </div>`;
  }

  bindShellEvents();
  initSearchOverlay();
  bindProductCardActions(document);
  syncCartUI();
  syncWishlistUI();
}

function bindShellEvents() {
  const backdrop = document.getElementById('site-backdrop');
  const cartDrawer = document.getElementById('cart-drawer');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');
  const themeBtn = document.getElementById('theme-toggle-btn');

  function closeAllOverlays() {
    cartDrawer?.classList.remove('open');
    cartDrawer?.setAttribute('aria-hidden', 'true');
    mobileDrawer?.classList.remove('open');
    mobileDrawer?.setAttribute('aria-hidden', 'true');
    document.getElementById('search-overlay')?.classList.remove('open');
    closeQuickView();
    backdrop?.classList.remove('open');
  }

  document.querySelectorAll('[data-open-cart]').forEach((b) =>
    b.addEventListener('click', () => {
      syncCartUI();
      cartDrawer?.classList.add('open');
      cartDrawer?.setAttribute('aria-hidden', 'false');
      backdrop?.classList.add('open');
    })
  );

  document.querySelectorAll('[data-open-mobile-nav]').forEach((b) =>
    b.addEventListener('click', () => {
      mobileDrawer?.classList.add('open');
      mobileDrawer?.setAttribute('aria-hidden', 'false');
      backdrop?.classList.add('open');
    })
  );

  document.querySelectorAll('[data-close-drawer]').forEach((b) =>
    b.addEventListener('click', closeAllOverlays)
  );

  document.getElementById('quickview-close')?.addEventListener('click', closeQuickView);
  backdrop?.addEventListener('click', closeAllOverlays);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllOverlays();
  });

  // Direct single-click theme cycler with smooth transition
  themeBtn?.addEventListener('click', () => {
    const next = cycleThemeMode();
    showToast(`حالت نمایش به «${THEME_LABELS[next]}» تغییر یافت.`, 'info');
  });

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.setTheme;
      setThemeMode(m, { animate: true });
      showToast(`حالت نمایش به «${THEME_LABELS[m]}» تغییر یافت.`, 'info');
    });
  });

  window.addEventListener('denavand:theme-change', (e) => updateThemeUI(e.detail.mode));

  // Newsletter form
  document.getElementById('footer-newsletter-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    if (input && input.value.trim()) {
      showToast('نشانی ایمیل شما در نسخه نمایشی خبرنامه ثبت شد.', 'success');
      input.value = '';
    }
  });
}

function updateThemeUI(mode) {
  const btnEl = document.getElementById('theme-toggle-btn');
  const iconEl = document.getElementById('theme-toggle-icon');
  if (btnEl) {
    btnEl.setAttribute('aria-label', `تغییر تم (فعلی: ${THEME_LABELS[mode]})`);
    btnEl.setAttribute('title', `تغییر تم: ${THEME_LABELS[mode]}`);
  }
  if (iconEl) {
    iconEl.innerHTML = mode === 'light' ? ICONS.sun : mode === 'dim' ? ICONS.dim : ICONS.moon;
    iconEl.classList.remove('is-switching');
    void iconEl.offsetWidth;
    iconEl.classList.add('is-switching');
  }
  document.querySelectorAll('#mobile-nav-drawer [data-set-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === mode);
  });
}
