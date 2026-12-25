/**
 * DENAVAND — Complete Independent Admin Dashboard (13 Sections)
 * SaaS-style layout, clearly labeled demo data, real localStorage CRUD ready for PHP/MySQL.
 */

import { Store } from './storage.js';
import { Api } from './api-client.js';
import { initTheme, setThemeMode, getThemeMode, applyCustomizeBtnTokens } from './theme-manager.js';
import { ICONS } from './icons.js';
import { THEME_LABELS } from '../data/theme-defaults.js';
import { MATERIALS } from '../data/products.js';
import { DEMO_CUSTOMERS, DEMO_SALES_MONTHLY, DEFAULT_CUSTOMIZE_BTN_CONFIG, CUSTOMIZE_BTN_PRESETS, DEFAULT_TRUST_MODAL_CONFIG } from '../data/admin-demo.js';
import { escapeHTML, formatToman, getEstimatedShippingDate, getProductLeadDays, renderMedia, renderTrustModalHTML, sanitizeSafeImgSrc, showToast, toPersianDigits } from './utils.js';
import { renderThemeEditor } from './theme-editor.js';
import { renderAdvancedDiscountsSection } from './discount-admin.js';
import { renderSeoAdminSection } from './seo-admin.js';
import { sanitizeSlug, sanitizeText, sanitizeUrl, validateRedirectRule } from './seo-engine.js';

initTheme();

const ADMIN_SECTIONS = [
  { id: 'overview', label: 'نمای کلی داشبورد', icon: ICONS.grid },
  { id: 'add-product', label: 'افزودن محصول', icon: ICONS.plus },
  { id: 'products', label: 'مدیریت محصولات', icon: ICONS.box },
  { id: 'production-time', label: 'زمان تولید و ارسال', icon: ICONS.truck },
  { id: 'categories', label: 'مدیریت دسته‌بندی‌ها', icon: ICONS.layers },
  { id: 'orders', label: 'سفارش‌ها', icon: ICONS.bag },
  { id: 'customers', label: 'مشتریان', icon: ICONS.user },
  { id: 'messages', label: 'پیام‌های تماس', icon: ICONS.fileText },
  { id: 'inventory', label: 'مدیریت موجودی', icon: ICONS.filter },
  { id: 'coupons', label: 'تخفیف‌ها و کدها', icon: ICONS.check },
  { id: 'discounts-pro', label: 'سیستم تخفیف پیشرفته', icon: ICONS.percent },
  { id: 'homepage', label: 'مدیریت صفحه اصلی', icon: ICONS.expand },
  { id: 'blog', label: 'مجله و محتوا', icon: ICONS.fileText },
  { id: 'theme', label: 'ظاهر و ویرایشگر سه تم', icon: ICONS.palette },
  { id: 'customize-btn', label: 'دکمه شخصی‌سازی', icon: ICONS.sparkles },
  { id: 'trust-modal', label: 'خرید مطمئن و اینماد', icon: ICONS.shield },
  { id: 'media', label: 'کتابخانه رسانه', icon: ICONS.image },
  { id: 'seo-manager', label: 'مدیریت سئو پیشرفته', icon: ICONS.search },
  { id: 'reports', label: 'گزارش‌ها و تحلیل', icon: ICONS.barChart },
  { id: 'settings', label: 'تنظیمات وب‌سایت', icon: ICONS.settings }
];

const MEDIA_LIBRARY = [
  { name: 'دیوارکوب اصلی (Hero)', path: '/src/assets/images/hero_denavand_wall_art_1798132419759.jpg', ratio: '16:9' },
  { name: 'پلاک گره‌چینی تخت‌جمشید', path: '/src/assets/images/product_wall_art_persepolis_1798132419761.jpg', ratio: '3:4' },
  { name: 'ست جاشمعی گردو', path: '/src/assets/images/product_candle_holder_set_1798132420420.jpg', ratio: '1:1' },
  { name: 'جاکلیدی دیواری البرز', path: '/src/assets/images/product_key_holder_arch_1798132420560.jpg', ratio: '4:3' },
  { name: 'عودسوز عمودی گردو', path: '/src/assets/images/product_incense_holder_walnut_1798132422851.jpg', ratio: '3:4' },
  { name: 'کارگاه ساخت و لیزر', path: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg', ratio: '16:9' }
];

let activeSection = 'overview';
let editingProductId = null;
let adminVerified = false;

function renderAdminLogin(root, message = '') {
  root.innerHTML = `
    <main class="container-narrow" style="max-width:440px;padding:8vh 1rem;">
      <section class="panel" style="display:grid;gap:1rem;">
        <div style="text-align:center;">
          <div class="brand-logo-fa" style="font-size:1.5rem;">دِناوند</div>
          <div class="brand-logo-text">DENAVAND</div>
          <h1 style="font-size:1.2rem;margin-top:1rem;">ورود امن مدیریت</h1>
          <p class="text-muted" style="font-size:.85rem;">برای دسترسی به داشبورد، با حساب مدیر وارد شوید.</p>
        </div>
        ${message ? `<p class="field-error" role="alert">${escapeHTML(message)}</p>` : ''}
        <form id="admin-login-form" style="display:grid;gap:1rem;">
          <div class="field"><label for="admin-username">نام کاربری مدیر</label><input id="admin-username" class="input" autocomplete="username" required /></div>
          <div class="field"><label for="admin-password">رمز عبور</label><input id="admin-password" type="password" class="input" autocomplete="current-password" required /></div>
          <button type="submit" class="btn btn-primary btn-block">ورود به پنل مدیریت</button>
        </form>
        <a href="/index.html" class="btn btn-outline btn-block">بازگشت به فروشگاه</a>
      </section>
    </main>`;

  root.querySelector('#admin-login-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const user = await Api.post('/auth/login', {
        identifier: document.getElementById('admin-username').value.trim(),
        password: document.getElementById('admin-password').value
      });
      if (user.role !== 'admin') {
        await Api.post('/auth/logout', {});
        renderAdminLogin(root, 'این حساب دسترسی مدیریت ندارد.');
        return;
      }
      adminVerified = true;
      mountAdmin();
    } catch (error) {
      renderAdminLogin(root, error.message || 'ورود انجام نشد.');
    } finally {
      if (button?.isConnected) button.disabled = false;
    }
  });
}

async function mountAdmin() {
  const root = document.getElementById('admin-app');
  if (!root) return;
  if (!adminVerified) {
    try {
      const user = await Api.get('/auth/me');
      if (user.role !== 'admin') {
        renderAdminLogin(root, 'این حساب دسترسی مدیریت ندارد.');
        return;
      }
      adminVerified = true;
    } catch {
      renderAdminLogin(root);
      return;
    }
  }

  const sectionMeta = ADMIN_SECTIONS.find((s) => s.id === activeSection) || ADMIN_SECTIONS[0];
  const mode = getThemeMode();

  root.innerHTML = `
    <div class="admin-shell">
      <aside class="admin-sidebar" id="admin-sidebar" aria-label="منوی مدیریت">
        <div class="admin-sidebar-brand">
          <a href="/index.html" class="brand-logo" aria-label="صفحه اصلی دِناوند">
            <span class="brand-logo-fa" style="font-size:0.98rem;">دِناوند</span>
            ${ICONS.brandMark}
            <span class="brand-logo-text" style="font-size:1.05rem;">DENAVAND</span>
          </a>
        </div>
        <nav class="admin-nav">
          ${ADMIN_SECTIONS.map((s) => `
            <button type="button" class="admin-nav-btn ${s.id === activeSection ? 'active' : ''}" data-admin-nav="${s.id}">
              ${s.icon}
              <span>${s.label}</span>
            </button>`).join('')}
        </nav>
        <div class="admin-sidebar-foot">
          <a href="/index.html" class="btn btn-outline btn-sm btn-block">مشاهده فروشگاه</a>
          <div class="text-muted" style="font-size:0.7rem;text-align:center;">دسترسی محافظت‌شده مدیر</div>
        </div>
      </aside>

      <div class="admin-main">
        <header class="admin-topbar">
          <div class="admin-topbar-title">
            <button type="button" class="icon-btn admin-mobile-toggle" id="admin-mobile-toggle" aria-label="منو">${ICONS.menu}</button>
            <h1>${sectionMeta.label}</h1>
          </div>
          <div class="admin-topbar-actions">
            <select class="select" id="admin-quick-theme" style="width:auto;padding:0.4rem 0.7rem;font-size:0.8rem;" aria-label="تغییر تم">
              ${['dark', 'light', 'dim'].map((m) => `<option value="${m}" ${m === mode ? 'selected' : ''}>تم: ${THEME_LABELS[m]}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-secondary btn-sm" id="admin-sync-data">همگام‌سازی داده‌ها</button>
            <a href="/index.html" class="btn btn-secondary btn-sm header-hide-xs">بازگشت به سایت</a>
            <button type="button" class="btn btn-outline btn-sm" id="admin-logout">خروج امن</button>
          </div>
        </header>

        <div class="admin-content" id="admin-content"></div>
      </div>
    </div>

    <div class="modal" id="admin-modal" role="dialog" aria-modal="true" aria-hidden="true">
      <div class="modal-dialog modal-dialog--sm" style="padding:1.5rem;">
        <button type="button" class="modal-close" id="admin-modal-close" aria-label="بستن">${ICONS.close}</button>
        <div id="admin-modal-body"></div>
      </div>
    </div>
    <div class="backdrop" id="admin-backdrop"></div>`;

  const content = document.getElementById('admin-content');
  document.querySelectorAll('[data-admin-nav]').forEach((b) =>
    b.addEventListener('click', () => {
      activeSection = b.dataset.adminNav;
      if (activeSection === 'add-product') editingProductId = null;
      mountAdmin();
    })
  );

  document.getElementById('admin-sync-data')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    const original = button.textContent;
    button.textContent = 'در حال همگام‌سازی…';
    try {
      const result = await Api.post('/admin/catalog/sync', {
        categories: Store.getCategories(),
        products: Store.getProducts(),
        journal: Store.getJournal(),
        campaigns: Store.getDiscountCampaigns(),
        siteSettings: Store.getSettings(),
        discountSettings: Store.getDiscountSettings(),
        homepageConfig: Store.getHomepageConfig(),
        themeConfig: Store.getThemeConfig(),
        seoSettings: Store.getSeoSettings(),
        seoPages: Store.getSeoPages(),
        seoRedirects: Store.getSeoRedirects(),
        trustModal: Store.getTrustModalConfig(),
        customizeButton: Store.getCustomizeBtnConfig()
      });
      showToast(`همگام‌سازی انجام شد: ${toPersianDigits(result.products)} محصول، ${toPersianDigits(result.categories)} دسته‌بندی، ${toPersianDigits(result.campaigns)} کمپین.`, 'success');
    } catch (error) {
      showToast(error.message || 'همگام‌سازی ناموفق بود.', 'error');
    } finally {
      if (button.isConnected) { button.disabled = false; button.textContent = original; }
    }
  });

  document.getElementById('admin-mobile-toggle')?.addEventListener('click', () => {
    document.getElementById('admin-sidebar').classList.toggle('open');
    document.getElementById('admin-backdrop').classList.toggle('open');
  });

  document.getElementById('admin-backdrop')?.addEventListener('click', () => {
    document.getElementById('admin-sidebar').classList.remove('open');
    closeAdminModal();
  });

  document.getElementById('admin-modal-close')?.addEventListener('click', closeAdminModal);

  document.getElementById('admin-quick-theme')?.addEventListener('change', (e) => {
    setThemeMode(e.target.value);
    showToast(`حالت نمایش به «${THEME_LABELS[e.target.value]}» تغییر یافت.`, 'info');
  });

  document.getElementById('admin-logout')?.addEventListener('click', async () => {
    try {
      await Api.post('/auth/logout', {});
      adminVerified = false;
      Api.clearCsrf();
      renderAdminLogin(document.getElementById('admin-app'));
    } catch (error) {
      showToast(error.message || 'خروج امن انجام نشد.', 'error');
    }
  });

  switch (activeSection) {
    case 'overview': renderOverview(content); break;
    case 'add-product': {
      const targetProd = editingProductId
        ? Store.getProducts().find((p) => p.id === editingProductId) || null
        : null;
      renderProductEditor(content, targetProd);
      break;
    }
    case 'products': renderProductsSection(content); break;
    case 'production-time': renderProductionTimeSection(content); break;
    case 'categories': renderCategoriesSection(content); break;
    case 'orders': renderOrdersSection(content); break;
    case 'customers': renderCustomersSection(content); break;
    case 'messages': renderContactMessagesSection(content); break;
    case 'inventory': renderInventorySection(content); break;
    case 'coupons': renderCouponsSection(content); break;
    case 'discounts-pro': renderAdvancedDiscountsSection(content, { openAdminModal, closeAdminModal }); break;
    case 'homepage': renderHomepageSection(content); break;
    case 'blog': renderBlogSection(content); break;
    case 'theme': renderThemeEditor(content); break;
    case 'customize-btn': renderCustomizeBtnSection(content); break;
    case 'trust-modal': renderTrustModalSection(content); break;
    case 'media': renderMediaSection(content); break;
    case 'seo-manager': renderSeoAdminSection(content, {
      mediaLibrary: MEDIA_LIBRARY,
      openProductEditor: (pid) => {
        editingProductId = pid;
        activeSection = 'add-product';
        mountAdmin();
      },
      openCategoriesSection: () => {
        activeSection = 'categories';
        mountAdmin();
      }
    }); break;
    case 'reports': renderReportsSection(content); break;
    case 'settings': renderSettingsSection(content); break;
  }
}

function openAdminModal(html) {
  document.getElementById('admin-modal-body').innerHTML = html;
  document.getElementById('admin-modal').classList.add('open');
  document.getElementById('admin-backdrop').classList.add('open');
}

function closeAdminModal() {
  document.getElementById('admin-modal')?.classList.remove('open');
  document.getElementById('admin-backdrop')?.classList.remove('open');
}

function renderOverview(el) {
  const products = Store.getProducts();
  const orders = Store.getOrders();
  const lowStock = products.filter((p) => p.stock <= 5);
  const totalSales = orders.reduce((s, o) => s + o.total, 0);
  const maxBar = Math.max(...DEMO_SALES_MONTHLY.map((x) => x.value));

  el.innerHTML = `
    <div class="notice-bar" style="margin-bottom:1.25rem;">
      توجه: آمارها و سفارش‌های زیر داده‌های نمونه نمایشی برای بررسی ساختار داشبورد هستند. تغییرات محصولات، دسته‌ها، صفحه اصلی و سه تم در مرورگر ذخیره می‌شوند.
    </div>

    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">مجموع محصولات</div><div class="kpi-value">${toPersianDigits(products.length)}</div><div class="kpi-sub">${toPersianDigits(products.filter((p) => p.available).length)} محصول موجود</div></div>
      <div class="kpi-card"><div class="kpi-label">کل سفارش‌ها (نمونه)</div><div class="kpi-value">${toPersianDigits(orders.length)}</div><div class="kpi-sub">در وضعیت‌های فعال و تکمیل‌شده</div></div>
      <div class="kpi-card"><div class="kpi-label">جمع فروش نمایشی</div><div class="kpi-value" style="font-size:1.2rem;">${formatToman(totalSales)}</div><div class="kpi-sub">بر اساس سفارش‌های نمونه</div></div>
      <div class="kpi-card"><div class="kpi-label">کالاهای کم‌موجود</div><div class="kpi-value text-warning">${toPersianDigits(lowStock.length)}</div><div class="kpi-sub">موجودی ۵ عدد یا کمتر</div></div>
    </div>

    <div class="admin-grid-2">
      <div class="panel">
        <h3 style="font-size:1rem;margin-bottom:0.5rem;">نمودار سفارش‌های ۶ ماهه (نمونه)</h3>
        <div class="chart-bars">
          ${DEMO_SALES_MONTHLY.map((m) => `
            <div class="chart-col">
              <span class="chart-bar-val">${toPersianDigits(m.value)}</span>
              <div class="chart-bar" style="height:${Math.round((m.value / maxBar) * 140)}px;"></div>
              <span class="chart-bar-label">${m.month}</span>
            </div>`).join('')}
        </div>
      </div>

      <div class="panel">
        <h3 style="font-size:1rem;margin-bottom:1rem;">هشدار موجودی</h3>
        <div style="display:flex;flex-direction:column;gap:0.65rem;">
          ${lowStock.map((p) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;padding-bottom:0.6rem;border-bottom:1px solid var(--divider-color);font-size:0.84rem;">
              <span>${escapeHTML(p.title)}</span>
              <span class="tabular ${p.stock === 0 ? 'text-error' : 'text-warning'}">${toPersianDigits(p.stock)} عدد</span>
            </div>`).join('') || '<p class="text-muted">موجودی تمامی کالاها در سطح مناسب است.</p>'}
        </div>
      </div>
    </div>

    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:1rem;">آخرین سفارش‌ها (نمونه)</h3>
      <div class="table-wrap">
        <table class="admin-table">
          <thead><tr><th>شماره</th><th>مشتری</th><th>شهر</th><th>تاریخ</th><th>مبلغ</th><th>وضعیت</th></tr></thead>
          <tbody>
            ${orders.map((o) => `
              <tr>
                <td class="mono">${escapeHTML(o.id)}</td>
                <td>${escapeHTML(o.customer)}</td>
                <td>${escapeHTML(o.city)}</td>
                <td class="tabular">${escapeHTML(o.date)}</td>
                <td class="tabular">${formatToman(o.total)}</td>
                <td><span class="status-text status-text--${o.statusKey}">${escapeHTML(o.status)}</span></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function compressImageFile(file, maxWidth = 960, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('فرمت تصویر معتبر نیست.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const DEFAULT_COLOR_SWATCHES = ['#5a3d2b', '#9b7b56', '#232427', '#c6a46c', '#6c5a49', '#3a342e'];

function renderProductEditor(el, prod = null) {
  const isEdit = Boolean(prod);
  const categories = Store.getCategories();

  // Initialize gallery array from existing product
  let galleryItems = [];
  if (isEdit) {
    if (Array.isArray(prod.gallery) && prod.gallery.length) {
      galleryItems = prod.gallery.filter((g) => g.type === 'image' && g.src).map((g) => ({ src: g.src, alt: g.alt || prod.title }));
    } else if (prod.image) {
      galleryItems = [{ src: prod.image, alt: prod.title }];
    }
  }

  const initialColors = isEdit && Array.isArray(prod.colors)
    ? prod.colors.map((c) => c.name).join('، ')
    : 'گردویی طبیعی، مشکی مات';
  const existingSizePrices = isEdit && prod.sizePrices && typeof prod.sizePrices === 'object' ? prod.sizePrices : {};
  const parseSizeEntry = (str) => {
    const raw = String(str || '').trim();
    const mappedPrice = existingSizePrices[raw];
    const priceVal = (Number.isFinite(Number(mappedPrice)) && Number(mappedPrice) > 0) ? String(mappedPrice) : '';
    const m = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (m) return { name: m[1].trim(), dim: m[2].trim(), price: priceVal };
    return { name: raw, dim: '', price: priceVal };
  };

  let sizeItems = isEdit && Array.isArray(prod.sizes) && prod.sizes.length
    ? prod.sizes.map(parseSizeEntry)
    : [{ name: 'استاندارد', dim: '', price: '' }];

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:1.25rem;">
      <div>
        <h2 style="font-size:1.2rem;margin-bottom:4px;">${isEdit ? `ویرایش محصول: ${escapeHTML(prod.title)}` : 'افزودن محصول جدید به فروشگاه'}</h2>
        <p class="text-muted" style="font-size:0.82rem;margin:0;">هر تعداد محصول با قیمت، جزئیات و چند تصویر آپلودشده از دستگاه یا گالری استودیو ثبت کنید.</p>
      </div>
      <div style="display:flex;gap:0.5rem;">
        ${isEdit ? `<a href="/pages/product.html?id=${encodeURIComponent(prod.id)}" target="_blank" class="btn btn-outline btn-sm">مشاهده صفحه محصول</a>` : ''}
        <button type="button" class="btn btn-secondary btn-sm" id="pe-back-list">بازگشت به لیست محصولات</button>
      </div>
    </div>

    <form id="prod-editor-form">
      <div class="pe-layout">
        <!-- Left Column: Product Information -->
        <div class="panel" style="display:flex;flex-direction:column;gap:1.1rem;">
          <h3 style="font-size:1rem;padding-bottom:0.65rem;border-bottom:1px solid var(--divider-color);">مشخصات و قیمت‌گذاری</h3>

          <div class="field">
            <label for="pe-title">نام محصول *</label>
            <input id="pe-title" class="input" required placeholder="مثلاً: دیوارکوب چندلایه طرح کوهستان" value="${escapeHTML(prod?.title || '')}" />
          </div>

          <div class="form-grid">
            <div class="field">
              <label for="pe-code">کد محصول (خودکار یا دلخواه)</label>
              <input id="pe-code" class="input mono" required value="${escapeHTML(prod?.code || `DNV-${Math.floor(1000 + Math.random() * 8999)}`)}" />
            </div>
            <div class="field">
              <label for="pe-cat">دسته‌بندی</label>
              <select id="pe-cat" class="select">
                ${categories.map((c) => `<option value="${escapeHTML(c.slug)}" ${prod?.category === c.slug ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
              </select>
            </div>

            <div class="field">
              <label for="pe-price">قیمت فروش (تومان) *</label>
              <input id="pe-price" type="number" min="0" step="1000" class="input mono" required value="${prod?.price ?? ''}" placeholder="1500000" />
              <span class="text-brand tabular" id="pe-price-preview" style="font-size:0.74rem;min-height:16px;">${prod?.price ? formatToman(prod.price) : ''}</span>
            </div>
            <div class="field">
              <label for="pe-old">قیمت قبلی برای نمایش تخفیف (اختیاری)</label>
              <input id="pe-old" type="number" min="0" step="1000" class="input mono" value="${prod?.oldPrice || ''}" placeholder="مثلاً: 1900000" />
              <span class="text-muted tabular" id="pe-discount-preview" style="font-size:0.74rem;min-height:16px;"></span>
            </div>

            <div class="field">
              <label for="pe-stock">تعداد موجودی</label>
              <input id="pe-stock" type="number" min="0" class="input mono" required value="${prod?.stock ?? 10}" />
            </div>
            <div class="field">
              <label for="pe-type">نوع محصول</label>
              <input id="pe-type" class="input" value="${escapeHTML(prod?.productType || 'اثر دکوراتیو')}" placeholder="مثلاً: دیوارکوب معماری" />
            </div>

            <div class="field">
              <label for="pe-mat">متریال اصلی</label>
              <select id="pe-mat" class="select">
                ${MATERIALS.map((m) => `<option value="${escapeHTML(m.id)}" ${prod?.material === m.id ? 'selected' : ''}>${escapeHTML(m.label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="pe-ratio">تناسب تصویر در چیدمان Masonry</label>
              <select id="pe-ratio" class="select">
                <option value="ratio-portrait" ${(prod?.masonryRatio || 'ratio-portrait') === 'ratio-portrait' ? 'selected' : ''}>عمودی استاندارد (۳:۴)</option>
                <option value="ratio-tall" ${prod?.masonryRatio === 'ratio-tall' ? 'selected' : ''}>عمودی بلند (۲:۳)</option>
                <option value="ratio-square" ${prod?.masonryRatio === 'ratio-square' ? 'selected' : ''}>مربعی (۱:۱)</option>
                <option value="ratio-land" ${prod?.masonryRatio === 'ratio-land' ? 'selected' : ''}>افقی (۴:۳)</option>
              </select>
            </div>

            <div class="field">
              <label for="pe-dims">ابعاد</label>
              <input id="pe-dims" class="input" value="${escapeHTML(prod?.dimensions || '')}" placeholder="مثلاً: ۸۰ × ۵۰ سانتی‌متر" />
            </div>
            <div class="field">
              <label for="pe-weight">وزن تقریبی</label>
              <input id="pe-weight" class="input" value="${escapeHTML(prod?.weight || '')}" placeholder="مثلاً: ۱.۸ کیلوگرم" />
            </div>

            <div class="field span-2">
              <label for="pe-colors">رنگ‌ها / پرداخت‌ها (با کاما جدا کنید)</label>
              <input id="pe-colors" class="input" value="${escapeHTML(initialColors)}" placeholder="گردویی طبیعی، مشکی مات" />
            </div>

            <div class="field span-2 size-builder-box">
              <div class="size-builder-head">
                <label style="margin:0;color:var(--text-heading);font-weight:600;">سایزها و ابعاد قابل انتخاب در صفحه محصول</label>
                <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
                  <button type="button" class="btn btn-outline btn-sm" id="pe-size-preset-btn">پیش‌فرض: کوچک / متوسط / بزرگ</button>
                  <button type="button" class="btn btn-secondary btn-sm" id="pe-size-add-btn">${ICONS.plus} افزودن سایز</button>
                </div>
              </div>
              <div id="pe-sizes-list" class="size-builder-list"></div>
              <div class="size-preview-wrap">
                <span class="text-muted" style="font-size:0.74rem;">پیش‌نمایش نمایش در صفحه محصول:</span>
                <div id="pe-sizes-preview" class="size-preview-row"></div>
              </div>
            </div>
          </div>

          <div class="field">
            <label for="pe-desc">توضیحات کامل محصول *</label>
            <textarea id="pe-desc" class="textarea" rows="4" required placeholder="توضیحات متریال، ظرافت ساخت، کاربرد و نکات نگهداری محصول را بنویسید...">${escapeHTML(prod?.description || '')}</textarea>
          </div>

          <div class="field">
            <label for="pe-ship">یادداشت ارسال</label>
            <input id="pe-ship" class="input" value="${escapeHTML(prod?.shippingNote || 'ارسال با بسته‌بندی ایمن در سراسر ایران طی ۳ تا ۵ روز کاری.')}" />
          </div>

          <div class="form-grid" style="align-items:end;padding:0.9rem;border:1px solid var(--divider-color);border-radius:var(--radius-sm);background:var(--bg-secondary);">
            <div class="field">
              <label for="pe-ship-days">زمان تولید و آماده‌سازی (روز)</label>
              <input id="pe-ship-days" type="number" min="0" max="120" step="1" class="input mono" value="${getProductLeadDays(prod)}" ${getProductLeadDays(prod) === 0 ? 'disabled' : ''} />
            </div>
            <div class="field" style="justify-content:center;padding-bottom:0.45rem;">
              <label class="check-label">
                <input type="checkbox" id="pe-ready" ${getProductLeadDays(prod) === 0 ? 'checked' : ''} />
                <span>آماده به ارسال (ارسال فوری)</span>
              </label>
            </div>
            <div class="span-2 text-muted" id="pe-ship-preview" style="font-size:0.78rem;line-height:1.6;"></div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:1.25rem;padding-top:0.25rem;">
            <label class="check-label"><input type="checkbox" id="pe-custom" ${prod?.customizable ? 'checked' : ''} /><span>قابل شخصی‌سازی (حکاکی نام/متن)</span></label>
            <label class="check-label"><input type="checkbox" id="pe-feat" ${prod?.featured ? 'checked' : ''} /><span>محصول منتخب</span></label>
            <label class="check-label"><input type="checkbox" id="pe-new" ${(isEdit ? prod.isNew : true) ? 'checked' : ''} /><span>تازه / جدید</span></label>
            <label class="check-label"><input type="checkbox" id="pe-best" ${prod?.bestSeller ? 'checked' : ''} /><span>پرفروش</span></label>
          </div>

          <details class="pe-seo-panel">
            <summary>تنظیمات سئو محصول (دستی و اختیاری)</summary>
            <div class="form-grid" style="margin-top:0.5rem;">
              <div class="field span-2">
                <label for="pe-seo-title">عنوان سئو (SEO Title)</label>
                <input id="pe-seo-title" class="input" value="${escapeHTML(prod?.seo?.seoTitle || '')}" placeholder="بازه پیشنهادی: ۳۰ تا ۶۵ کاراکتر" />
              </div>
              <div class="field span-2">
                <label for="pe-seo-desc">توضیحات متا (Meta Description)</label>
                <textarea id="pe-seo-desc" class="textarea" rows="2" placeholder="بازه پیشنهادی: ۱۲۰ تا ۱۶۰ کاراکتر">${escapeHTML(prod?.seo?.metaDescription || '')}</textarea>
              </div>
              <div class="field">
                <label for="pe-seo-slug">نامک فارسی / انگلیسی (URL Slug)</label>
                <input id="pe-seo-slug" class="input" value="${escapeHTML(prod?.slug || '')}" placeholder="مثلاً: دیوارکوب-چوبی-دماوند" />
              </div>
              <div class="field">
                <label for="pe-seo-kw">کلمه کلیدی اصلی (Focus Keyword)</label>
                <input id="pe-seo-kw" class="input" value="${escapeHTML(prod?.seo?.focusKeyword || '')}" />
              </div>
              <div class="field span-2">
                <label for="pe-seo-canonical">نشانی Canonical اختصاصی (اختیاری)</label>
                <input id="pe-seo-canonical" class="input mono" value="${escapeHTML(prod?.seo?.canonicalUrl || '')}" placeholder="خالی = نشانی پیش‌فرض صفحه محصول" />
              </div>
              <div class="field">
                <label for="pe-seo-og-title">عنوان Open Graph</label>
                <input id="pe-seo-og-title" class="input" value="${escapeHTML(prod?.seo?.ogTitle || '')}" />
              </div>
              <div class="field">
                <label for="pe-seo-og-img">تصویر Open Graph (اختیاری)</label>
                <input id="pe-seo-og-img" class="input mono" value="${escapeHTML(prod?.seo?.ogImage || '')}" placeholder="خالی = تصویر اصلی محصول" />
              </div>
              <div class="field span-2">
                <label for="pe-seo-og-desc">توضیح Open Graph</label>
                <input id="pe-seo-og-desc" class="input" value="${escapeHTML(prod?.seo?.ogDescription || '')}" />
              </div>
              <div class="field">
                <label for="pe-seo-ridx">Robots Index</label>
                <select id="pe-seo-ridx" class="select mono">
                  <option value="index" ${prod?.seo?.robotsIndex !== 'noindex' ? 'selected' : ''}>index</option>
                  <option value="noindex" ${prod?.seo?.robotsIndex === 'noindex' ? 'selected' : ''}>noindex</option>
                </select>
              </div>
              <div class="field">
                <label for="pe-seo-rflw">Robots Follow</label>
                <select id="pe-seo-rflw" class="select mono">
                  <option value="follow" ${prod?.seo?.robotsFollow !== 'nofollow' ? 'selected' : ''}>follow</option>
                  <option value="nofollow" ${prod?.seo?.robotsFollow === 'nofollow' ? 'selected' : ''}>nofollow</option>
                </select>
              </div>
              ${isEdit ? `
                <div class="span-2">
                  <label class="check-label">
                    <input type="checkbox" id="pe-seo-redirect" checked />
                    <span>در صورت تغییر نامک (Slug)، ریدایرکت ۳۰۱ از نشانی قبلی ثبت شود</span>
                  </label>
                </div>` : ''}
            </div>
          </details>
        </div>

        <!-- Right Column: Multi-Image Uploader & Gallery Picker -->
        <div class="panel" style="display:flex;flex-direction:column;gap:1rem;">
          <h3 style="font-size:1rem;padding-bottom:0.65rem;border-bottom:1px solid var(--divider-color);">تصاویر محصول (آپلود و انتخاب گالری)</h3>

          <label class="upload-dropzone" id="pe-dropzone" for="pe-file-input">
            ${ICONS.image}
            <strong style="font-size:0.9rem;color:var(--text-heading);">آپلود عکس از کامپیوتر یا موبایل</strong>
            <span class="text-muted" style="font-size:0.76rem;">کلیک کنید یا تصاویر را اینجا رها کنید (امکان انتخاب چند عکس همزمان)</span>
            <input type="file" id="pe-file-input" accept="image/*" multiple class="sr-only" />
          </label>

          <div style="display:flex;gap:0.5rem;">
            <input type="url" id="pe-url-input" class="input mono" placeholder="یا افزودن با لینک مستقیم تصویر..." style="font-size:0.78rem;" />
            <button type="button" class="btn btn-secondary btn-sm nowrap" id="pe-url-add-btn">افزودن لینک</button>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:0.8rem;font-weight:600;color:var(--text-heading);">تصاویر انتخاب‌شده (<span id="pe-gallery-count" class="tabular">${toPersianDigits(galleryItems.length)}</span>)</span>
              <span class="text-muted" style="font-size:0.72rem;">اولین تصویر، عکس اصلی کارت است</span>
            </div>
            <div id="pe-gallery-grid" class="upload-preview-grid"></div>
          </div>

          <div style="border-top:1px solid var(--divider-color);padding-top:0.9rem;">
            <span style="font-size:0.78rem;color:var(--text-secondary);">انتخاب سریع از آرشیو استودیوی دِناوند:</span>
            <div class="studio-pick-grid">
              ${MEDIA_LIBRARY.map((m) => `
                <button type="button" class="studio-pick-btn" data-pick-studio="${escapeHTML(m.path)}" title="افزودن ${escapeHTML(m.name)}">
                  <img src="${escapeHTML(m.path)}" alt="${escapeHTML(m.name)}" referrerpolicy="no-referrer" />
                </button>`).join('')}
            </div>
          </div>

          <div class="notice-bar" style="font-size:0.74rem;">
            تصاویر آپلودشده به‌صورت خودکار بهینه و فشرده می‌شوند تا بتوانید تعداد زیادی محصول را در پیش‌نمایش ذخیره کنید. در نسخه نهایی PHP/MySQL فایل‌ها روی سرور آپلود می‌شوند.
          </div>
        </div>
      </div>

      <div class="pe-actions-sticky">
        <button type="submit" class="btn btn-primary btn-lg" data-save-mode="list">
          ${isEdit ? 'ذخیره تغییرات محصول' : 'ذخیره محصول در فروشگاه'}
        </button>
        <button type="submit" class="btn btn-secondary btn-lg" data-save-mode="view">
          ذخیره و مشاهده صفحه محصول
        </button>
        ${!isEdit ? `<button type="submit" class="btn btn-outline btn-lg" data-save-mode="another">ذخیره و افزودن محصول بعدی</button>` : ''}
      </div>
    </form>`;

  let submitMode = 'list';
  el.querySelectorAll('[data-save-mode]').forEach((btn) =>
    btn.addEventListener('click', () => { submitMode = btn.dataset.saveMode; })
  );

  el.querySelector('#pe-back-list')?.addEventListener('click', () => {
    editingProductId = null;
    activeSection = 'products';
    mountAdmin();
  });

  // Live price & discount preview
  const priceInput = document.getElementById('pe-price');
  const oldInput = document.getElementById('pe-old');
  const updatePricePreview = () => {
    const p = Number(priceInput.value) || 0;
    const o = Number(oldInput.value) || 0;
    document.getElementById('pe-price-preview').textContent = p > 0 ? formatToman(p) : '';
    const dEl = document.getElementById('pe-discount-preview');
    if (o > p && p > 0) {
      const pct = Math.round(((o - p) / o) * 100);
      dEl.textContent = `تخفیف نمایشی: ${toPersianDigits(pct)}٪`;
    } else {
      dEl.textContent = '';
    }
  };
  priceInput?.addEventListener('input', updatePricePreview);
  oldInput?.addEventListener('input', updatePricePreview);
  updatePricePreview();

  // Live production & shipping date preview
  const readyCb = document.getElementById('pe-ready');
  const shipDaysInp = document.getElementById('pe-ship-days');
  const shipPreviewEl = document.getElementById('pe-ship-preview');
  const updateShipPreview = () => {
    const isReady = Boolean(readyCb?.checked);
    if (shipDaysInp) shipDaysInp.disabled = isReady;
    const days = isReady ? 0 : Math.max(0, Math.round(Number(shipDaysInp?.value) || 0));
    if (shipPreviewEl) {
      shipPreviewEl.innerHTML = (isReady || days === 0)
        ? `نمایش در صفحه محصول: <strong class="text-success">آماده به ارسال — ارسال فوری از کارگاه دِناوند</strong>`
        : `نمایش در صفحه محصول: «اگر امروز سفارش دهید، <strong class="text-brand">${escapeHTML(getEstimatedShippingDate(days))}</strong> ارسال می‌شود.»`;
    }
  };
  readyCb?.addEventListener('change', updateShipPreview);
  shipDaysInp?.addEventListener('input', updateShipPreview);
  updateShipPreview();

  // Dynamic Size Name + Dimension Builder
  const formatSizeItem = (item) => {
    const n = (item.name || '').trim();
    const d = (item.dim || '').trim();
    if (n && d) return `${n} (${d})`;
    return n || d;
  };

  const renderSizePreview = () => {
    const prevEl = document.getElementById('pe-sizes-preview');
    if (!prevEl) return;
    const valid = sizeItems.filter((it) => formatSizeItem(it));
    if (!valid.length) {
      prevEl.innerHTML = `<span class="text-muted" style="font-size:0.74rem;">در صورت خالی بودن، «استاندارد» نمایش داده می‌شود.</span>`;
      return;
    }
    prevEl.innerHTML = valid.map((it, i) => {
      const label = formatSizeItem(it);
      const m = label.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      const pNum = Number(it.price) || 0;
      const priceTag = pNum > 0 ? `<span class="text-brand tabular" style="font-size:0.7rem;">· ${formatToman(pNum)}</span>` : '';
      return `<span class="size-preview-chip ${i === 0 ? 'active' : ''}">${m ? `<strong>${escapeHTML(m[1])}</strong> <span class="text-muted">${escapeHTML(m[2])}</span>` : `<strong>${escapeHTML(label)}</strong>`} ${priceTag}</span>`;
    }).join('');
  };

  const renderSizeRows = () => {
    const listEl = document.getElementById('pe-sizes-list');
    if (!listEl) return;
    listEl.innerHTML = sizeItems.map((item, idx) => `
      <div class="size-builder-row" data-size-idx="${idx}">
        <input type="text" class="input" data-size-name="${idx}" value="${escapeHTML(item.name)}" placeholder="نام سایز (مثلاً: بزرگ)" aria-label="نام سایز ${toPersianDigits(idx + 1)}" />
        <input type="text" class="input" data-size-dim="${idx}" value="${escapeHTML(item.dim)}" placeholder="ابعاد (مثلاً: ۳۰ در ۷۰)" aria-label="ابعاد سایز ${toPersianDigits(idx + 1)}" />
        <input type="number" min="0" step="1000" class="input mono" data-size-price="${idx}" value="${escapeHTML(item.price || '')}" placeholder="قیمت (تومان - اختیاری)" aria-label="قیمت سایز ${toPersianDigits(idx + 1)}" />
        <button type="button" class="icon-btn text-error" data-size-del="${idx}" title="حذف سایز" aria-label="حذف سایز">${ICONS.trash}</button>
      </div>`).join('');

    listEl.querySelectorAll('[data-size-name]').forEach((inp) => {
      inp.addEventListener('input', () => {
        sizeItems[Number(inp.dataset.sizeName)].name = inp.value;
        renderSizePreview();
      });
    });
    listEl.querySelectorAll('[data-size-dim]').forEach((inp) => {
      inp.addEventListener('input', () => {
        sizeItems[Number(inp.dataset.sizeDim)].dim = inp.value;
        renderSizePreview();
      });
    });
    listEl.querySelectorAll('[data-size-price]').forEach((inp) => {
      inp.addEventListener('input', () => {
        sizeItems[Number(inp.dataset.sizePrice)].price = inp.value;
        renderSizePreview();
      });
    });
    listEl.querySelectorAll('[data-size-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.sizeDel);
        sizeItems.splice(idx, 1);
        if (!sizeItems.length) sizeItems.push({ name: '', dim: '', price: '' });
        renderSizeRows();
      });
    });
    renderSizePreview();
  };

  document.getElementById('pe-size-add-btn')?.addEventListener('click', () => {
    sizeItems.push({ name: '', dim: '', price: '' });
    renderSizeRows();
    const lastInp = el.querySelector(`[data-size-name="${sizeItems.length - 1}"]`);
    lastInp?.focus();
  });

  document.getElementById('pe-size-preset-btn')?.addEventListener('click', () => {
    sizeItems = [
      { name: 'بزرگ', dim: '۳۰ در ۷۰ سانتی‌متر', price: '' },
      { name: 'متوسط', dim: '۲۰ در ۵۰ سانتی‌متر', price: '' },
      { name: 'کوچک', dim: '۱۰ در ۳۰ سانتی‌متر', price: '' }
    ];
    renderSizeRows();
    showToast('سه سایز نمونه اضافه شد؛ ابعاد و قیمت هر سایز را وارد کنید.', 'info');
  });

  renderSizeRows();

  // Render Gallery Preview
  function renderGallery() {
    const grid = document.getElementById('pe-gallery-grid');
    const countEl = document.getElementById('pe-gallery-count');
    if (countEl) countEl.textContent = toPersianDigits(galleryItems.length);
    if (!grid) return;

    if (!galleryItems.length) {
      grid.innerHTML = `<div class="text-muted" style="grid-column:1/-1;font-size:0.78rem;padding:0.75rem;border:1px solid var(--divider-color);border-radius:var(--radius-xs);text-align:center;">هنوز تصویری انتخاب نشده است. در صورت خالی بودن، طرح گرافیکی پیش‌فرض نمایش داده می‌شود.</div>`;
      return;
    }

    grid.innerHTML = galleryItems.map((item, idx) => `
      <div class="upload-preview-card ${idx === 0 ? 'is-cover' : ''}">
        ${idx === 0 ? `<span class="upload-cover-tag">تصویر اصلی</span>` : ''}
        <img src="${escapeHTML(item.src)}" alt="${escapeHTML(item.alt || 'تصویر محصول')}" class="upload-preview-img" referrerpolicy="no-referrer" />
        <input type="text" class="pe-img-alt-input" data-img-alt="${idx}" value="${escapeHTML(item.alt || '')}" placeholder="متن جایگزین (ALT)..." aria-label="متن جایگزین تصویر ${toPersianDigits(idx + 1)}" />
        <div class="upload-preview-bar">
          ${idx > 0
            ? `<button type="button" class="text-brand" data-set-cover="${idx}" style="font-size:0.68rem;">اصلی کن</button>`
            : `<span class="text-muted" style="font-size:0.66rem;">کاور</span>`}
          <button type="button" class="text-error" data-rem-img="${idx}" style="font-size:0.68rem;">حذف</button>
        </div>
      </div>`).join('');

    grid.querySelectorAll('[data-img-alt]').forEach((inp) =>
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.imgAlt);
        if (galleryItems[i]) galleryItems[i].alt = inp.value;
      })
    );
    grid.querySelectorAll('[data-set-cover]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.setCover);
        const [picked] = galleryItems.splice(i, 1);
        galleryItems.unshift(picked);
        renderGallery();
      })
    );
    grid.querySelectorAll('[data-rem-img]').forEach((b) =>
      b.addEventListener('click', () => {
        galleryItems.splice(Number(b.dataset.remImg), 1);
        renderGallery();
      })
    );
  }
  renderGallery();

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    let added = 0;
    for (const f of files) {
      try {
        const dataUrl = await compressImageFile(f);
        galleryItems.push({ src: dataUrl, alt: f.name.replace(/\.[^.]+$/, '') });
        added++;
      } catch {
        showToast(`بارگذاری «${f.name}» ناموفق بود.`, 'error');
      }
    }
    if (added > 0) {
      showToast(`${toPersianDigits(added)} تصویر با موفقیت بهینه و اضافه شد.`, 'success');
      renderGallery();
    }
  }

  const fileInput = document.getElementById('pe-file-input');
  fileInput?.addEventListener('change', (e) => {
    handleFiles(e.target.files);
    e.target.value = '';
  });

  const dropzone = document.getElementById('pe-dropzone');
  dropzone?.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('is-dragover'); });
  dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    handleFiles(e.dataTransfer.files);
  });

  document.getElementById('pe-url-add-btn')?.addEventListener('click', () => {
    const inp = document.getElementById('pe-url-input');
    const url = inp.value.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      showToast('لطفاً یک لینک معتبر تصویر (با https://) وارد کنید.', 'error');
      return;
    }
    galleryItems.push({ src: url, alt: document.getElementById('pe-title').value.trim() || 'تصویر محصول' });
    inp.value = '';
    renderGallery();
  });

  el.querySelectorAll('[data-pick-studio]').forEach((btn) =>
    btn.addEventListener('click', () => {
      const path = btn.dataset.pickStudio;
      if (!galleryItems.some((g) => g.src === path)) {
        galleryItems.push({ src: path, alt: document.getElementById('pe-title').value.trim() || 'تصویر دِناوند' });
        renderGallery();
        showToast('تصویر استودیویی به گالری محصول اضافه شد.', 'info');
      }
    })
  );

  // Save handler
  document.getElementById('prod-editor-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('pe-title').value.trim();
    const price = Number(document.getElementById('pe-price').value) || 0;
    if (!title || price <= 0) {
      showToast('لطفاً نام محصول و قیمت معتبر (بزرگ‌تر از صفر) وارد کنید.', 'error');
      return;
    }

    const stock = Math.max(0, Number(document.getElementById('pe-stock').value) || 0);
    const matId = document.getElementById('pe-mat').value;
    const matLabel = MATERIALS.find((m) => m.id === matId)?.label || 'چوب طبیعی';
    const colorsRaw = document.getElementById('pe-colors').value.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    const sizesRaw = [];
    const sizePrices = {};
    sizeItems.forEach((it) => {
      const label = formatSizeItem(it);
      if (!label) return;
      sizesRaw.push(label);
      const pNum = Number(it.price) || 0;
      if (pNum > 0) sizePrices[label] = pNum;
    });
    const newId = isEdit ? prod.id : `dnv-${Date.now()}`;
    const isNew = document.getElementById('pe-new').checked;
    const isBest = document.getElementById('pe-best').checked;
    const isCustom = document.getElementById('pe-custom').checked;

    const collections = [];
    if (document.getElementById('pe-feat').checked) collections.push('pick');
    if (isNew) collections.push('new');
    if (isBest) collections.push('popular');
    if (isCustom) collections.push('custom');

    const mainImage = galleryItems[0]?.src || '';
    const formattedGallery = galleryItems.map((g, i) => ({
      type: 'image',
      src: g.src,
      alt: g.alt || `${title} — تصویر ${i + 1}`
    }));

    const customSlug = sanitizeSlug(document.getElementById('pe-seo-slug')?.value || '');
    const finalSlug = customSlug || (isEdit && prod.slug ? prod.slug : sanitizeSlug(title) || `product-${newId}`);
    const prodSeo = {
      seoTitle: sanitizeText(document.getElementById('pe-seo-title')?.value || '', 140),
      metaDescription: sanitizeText(document.getElementById('pe-seo-desc')?.value || '', 300),
      focusKeyword: sanitizeText(document.getElementById('pe-seo-kw')?.value || '', 100),
      canonicalUrl: sanitizeUrl(document.getElementById('pe-seo-canonical')?.value || ''),
      ogTitle: sanitizeText(document.getElementById('pe-seo-og-title')?.value || '', 140),
      ogDescription: sanitizeText(document.getElementById('pe-seo-og-desc')?.value || '', 300),
      ogImage: sanitizeUrl(document.getElementById('pe-seo-og-img')?.value || ''),
      imageAlt: sanitizeText(formattedGallery[0]?.alt || '', 220),
      robotsIndex: document.getElementById('pe-seo-ridx')?.value === 'noindex' ? 'noindex' : 'index',
      robotsFollow: document.getElementById('pe-seo-rflw')?.value === 'nofollow' ? 'nofollow' : 'follow'
    };

    const entry = {
      ...(prod || {
        id: newId,
        slug: finalSlug,
        artPreset: 'column-study'
      }),
      id: newId,
      slug: finalSlug,
      title,
      code: document.getElementById('pe-code').value.trim() || `DNV-${Math.floor(1000 + Math.random() * 8999)}`,
      category: document.getElementById('pe-cat').value,
      productType: document.getElementById('pe-type').value.trim() || 'اثر دکوراتیو',
      price,
      oldPrice: Number(document.getElementById('pe-old').value) || null,
      stock,
      available: stock > 0,
      material: matId,
      materialLabel: matLabel,
      masonryRatio: document.getElementById('pe-ratio').value,
      dimensions: document.getElementById('pe-dims').value.trim() || 'استاندارد کارگاه',
      weight: document.getElementById('pe-weight').value.trim() || 'نامشخص',
      colors: (colorsRaw.length ? colorsRaw : ['گردویی طبیعی']).map((name, i) => ({
        name,
        hex: DEFAULT_COLOR_SWATCHES[i % DEFAULT_COLOR_SWATCHES.length]
      })),
      sizes: sizesRaw.length ? sizesRaw : ['استاندارد'],
      sizePrices,
      image: mainImage,
      gallery: formattedGallery,
      description: document.getElementById('pe-desc').value.trim(),
      shippingNote: document.getElementById('pe-ship').value.trim(),
      readyToShip: Boolean(document.getElementById('pe-ready')?.checked) || (Number(document.getElementById('pe-ship-days')?.value) === 0),
      shippingDays: document.getElementById('pe-ready')?.checked ? 0 : Math.max(0, Math.round(Number(document.getElementById('pe-ship-days')?.value) || 0)),
      customizable: isCustom,
      featured: document.getElementById('pe-feat').checked,
      isNew,
      bestSeller: isBest,
      collections,
      seo: prodSeo
    };

    const list = Store.getProducts();
    const next = isEdit ? list.map((p) => (p.id === prod.id ? entry : p)) : [entry, ...list];
    const saved = Store.setProducts(next);

    if (isEdit && prod.slug && finalSlug && prod.slug !== finalSlug && document.getElementById('pe-seo-redirect')?.checked) {
      const redirects = Store.getSeoRedirects();
      const chk = validateRedirectRule({
        source: `/pages/product.html?slug=${encodeURIComponent(prod.slug)}`,
        destination: `/pages/product.html?id=${encodeURIComponent(entry.id)}`,
        code: 301,
        note: `تغییر نامک محصول ${title}`
      }, redirects);
      if (chk.ok) Store.setSeoRedirects([chk.normalized, ...redirects]);
    }

    if (!saved) {
      showToast('حجم تصاویر در حافظه مرورگر پر شده است. لطفاً عکس‌های کمتری آپلود کنید.', 'error');
      return;
    }

    showToast(isEdit ? 'تغییرات محصول با موفقیت ذخیره شد.' : `محصول «${title}» به فروشگاه اضافه شد.`, 'success');

    if (submitMode === 'view') {
      window.location.href = `/pages/product.html?id=${encodeURIComponent(entry.id)}`;
    } else if (submitMode === 'another') {
      editingProductId = null;
      renderProductEditor(el, null);
    } else {
      editingProductId = null;
      activeSection = 'products';
      mountAdmin();
    }
  });
}

function renderProductsSection(el) {
  const products = Store.getProducts();

  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;margin-bottom:1rem;">
      <span class="text-muted" style="font-size:0.85rem;">${toPersianDigits(products.length)} محصول ثبت شده</span>
      <button type="button" class="btn btn-primary btn-sm" id="add-prod-btn">${ICONS.plus} افزودن محصول جدید</button>
    </div>
    <div class="table-wrap">
      <table class="admin-table">
        <thead><tr><th>تصویر</th><th>کد</th><th>نام محصول</th><th>قیمت</th><th>موجودی</th><th>زمان تولید</th><th>وضعیت</th><th>عملیات</th></tr></thead>
        <tbody>
          ${products.map((p) => {
            const lead = getProductLeadDays(p);
            return `
            <tr>
              <td><div class="table-thumb">${renderMedia(p, p.title)}</div></td>
              <td class="mono">${escapeHTML(p.code)}</td>
              <td><a href="/pages/product.html?id=${encodeURIComponent(p.id)}" target="_blank" style="color:var(--text-heading);font-weight:600;">${escapeHTML(p.title)}</a></td>
              <td class="tabular">${formatToman(p.price)}</td>
              <td class="tabular">${toPersianDigits(p.stock)}</td>
              <td style="white-space:nowrap;">${lead === 0 ? `<span class="status-text status-text--success">آماده به ارسال</span>` : `<span class="tabular text-secondary">${toPersianDigits(lead)} روز</span>`}</td>
              <td><span class="status-text status-text--${p.available ? 'success' : 'error'}">${p.available ? 'موجود' : 'ناموجود'}</span></td>
              <td style="white-space:nowrap;">
                <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" target="_blank" class="btn btn-ghost btn-sm">مشاهده</a>
                <button type="button" class="btn btn-ghost btn-sm" data-edit-prod="${escapeHTML(p.id)}">ویرایش</button>
                <button type="button" class="btn btn-ghost btn-sm text-error" data-del-prod="${escapeHTML(p.id)}">حذف</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;

  el.querySelector('#add-prod-btn')?.addEventListener('click', () => {
    editingProductId = null;
    activeSection = 'add-product';
    mountAdmin();
  });
  el.querySelectorAll('[data-edit-prod]').forEach((b) =>
    b.addEventListener('click', () => {
      editingProductId = b.dataset.editProd;
      activeSection = 'add-product';
      mountAdmin();
    })
  );
  el.querySelectorAll('[data-del-prod]').forEach((b) =>
    b.addEventListener('click', () => {
      Store.setProducts(Store.getProducts().filter((p) => p.id !== b.dataset.delProd));
      showToast('محصول حذف شد.', 'info');
      renderProductsSection(el);
    })
  );
}

function renderProductionTimeSection(el) {
  const products = Store.getProducts();
  const readyCount = products.filter((p) => getProductLeadDays(p) === 0).length;
  const customCount = products.length - readyCount;

  const previewHTML = (days) => (days === 0
    ? `<span class="status-text status-text--success">آماده به ارسال — ارسال فوری</span>`
    : `<span class="text-secondary" style="font-size:0.78rem;">اگر امروز سفارش دهید: <strong class="text-brand">${escapeHTML(getEstimatedShippingDate(days))}</strong></span>`);

  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
        <div>
          <h3 style="font-size:1.05rem;margin-bottom:0.3rem;">تنظیم زمان تولید و آماده‌سازی هر محصول</h3>
          <p class="text-muted" style="font-size:0.84rem;margin:0;">
            برای هر محصول مشخص کنید چند روز برای تولید لازم است یا گزینه «آماده به ارسال» را فعال کنید. تاریخ نمایش‌داده‌شده در صفحه محصول به‌صورت خودکار به‌روز می‌شود.
          </p>
        </div>
        <button type="button" class="btn btn-primary" id="pt-save-all-btn">${ICONS.check} ذخیره همه تغییرات</button>
      </div>
    </div>

    <div class="kpi-grid" style="margin-bottom:1.25rem;">
      <div class="kpi-card">
        <span class="kpi-label">کل محصولات</span>
        <span class="kpi-value tabular">${toPersianDigits(products.length)}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">آماده به ارسال (فوری)</span>
        <span class="kpi-value tabular text-success" id="pt-ready-count">${toPersianDigits(readyCount)}</span>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">دارای زمان تولید</span>
        <span class="kpi-value tabular text-brand" id="pt-custom-count">${toPersianDigits(customCount)}</span>
      </div>
    </div>

    <div style="margin-bottom:0.9rem;">
      <input type="search" id="pt-search" class="input" placeholder="جستجو بر اساس نام یا کد محصول..." style="max-width:340px;" />
    </div>

    <div class="table-wrap">
      <table class="admin-table" id="pt-table">
        <thead>
          <tr>
            <th>تصویر</th>
            <th>محصول</th>
            <th>آماده به ارسال</th>
            <th>زمان تولید (روز)</th>
            <th>پیش‌نمایش در صفحه محصول</th>
          </tr>
        </thead>
        <tbody>
          ${products.map((p) => {
            const lead = getProductLeadDays(p);
            const isReady = lead === 0;
            return `
              <tr data-pt-row="${escapeHTML(p.id)}" data-pt-hay="${escapeHTML(`${p.title} ${p.code}`.toLowerCase())}">
                <td><div class="table-thumb">${renderMedia(p, p.title)}</div></td>
                <td>
                  <strong style="display:block;color:var(--text-heading);">${escapeHTML(p.title)}</strong>
                  <span class="mono text-muted" style="font-size:0.74rem;">${escapeHTML(p.code)}</span>
                </td>
                <td>
                  <label class="check-label" style="white-space:nowrap;">
                    <input type="checkbox" data-pt-ready="${escapeHTML(p.id)}" ${isReady ? 'checked' : ''} />
                    <span>آماده به ارسال</span>
                  </label>
                </td>
                <td>
                  <input type="number" min="0" max="120" step="1" class="input mono" data-pt-days="${escapeHTML(p.id)}" value="${lead}" ${isReady ? 'disabled' : ''} style="width:92px;padding:0.42rem 0.6rem;" aria-label="زمان تولید ${escapeHTML(p.title)}" />
                </td>
                <td data-pt-preview="${escapeHTML(p.id)}" style="min-width:210px;">${previewHTML(lead)}</td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;

  const updateCounts = () => {
    const readyBoxes = Array.from(el.querySelectorAll('[data-pt-ready]'));
    const rCount = readyBoxes.filter((cb) => cb.checked).length;
    const rcEl = document.getElementById('pt-ready-count');
    const ccEl = document.getElementById('pt-custom-count');
    if (rcEl) rcEl.textContent = toPersianDigits(rCount);
    if (ccEl) ccEl.textContent = toPersianDigits(readyBoxes.length - rCount);
  };

  el.querySelectorAll('[data-pt-ready]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const pid = cb.dataset.ptReady;
      const daysInp = el.querySelector(`[data-pt-days="${CSS.escape(pid)}"]`);
      const prevEl = el.querySelector(`[data-pt-preview="${CSS.escape(pid)}"]`);
      if (daysInp) daysInp.disabled = cb.checked;
      const days = cb.checked ? 0 : Math.max(0, Math.round(Number(daysInp?.value) || 0));
      if (!cb.checked && days === 0 && daysInp) {
        daysInp.value = 10;
        if (prevEl) prevEl.innerHTML = previewHTML(10);
      } else if (prevEl) {
        prevEl.innerHTML = previewHTML(days);
      }
      updateCounts();
    });
  });

  el.querySelectorAll('[data-pt-days]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const pid = inp.dataset.ptDays;
      const prevEl = el.querySelector(`[data-pt-preview="${CSS.escape(pid)}"]`);
      const days = Math.max(0, Math.round(Number(inp.value) || 0));
      if (prevEl) prevEl.innerHTML = previewHTML(days);
    });
  });

  el.querySelector('#pt-search')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    el.querySelectorAll('[data-pt-row]').forEach((row) => {
      const hay = row.dataset.ptHay || '';
      row.style.display = (!q || hay.includes(q)) ? '' : 'none';
    });
  });

  el.querySelector('#pt-save-all-btn')?.addEventListener('click', () => {
    const current = Store.getProducts();
    const updated = current.map((p) => {
      const cb = el.querySelector(`[data-pt-ready="${CSS.escape(p.id)}"]`);
      const inp = el.querySelector(`[data-pt-days="${CSS.escape(p.id)}"]`);
      if (!cb && !inp) return p;
      const isReady = Boolean(cb?.checked);
      const rawDays = Math.max(0, Math.round(Number(inp?.value) || 0));
      const finalDays = isReady ? 0 : rawDays;
      return {
        ...p,
        readyToShip: isReady || finalDays === 0,
        shippingDays: finalDays
      };
    });
    Store.setProducts(updated);
    showToast('زمان تولید و ارسال همه محصولات ذخیره شد و در صفحات محصول اعمال می‌شود.', 'success');
    renderProductionTimeSection(el);
  });
}

function renderCategoriesSection(el) {
  const categories = Store.getCategories();
  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <h3 style="font-size:1rem;margin-bottom:0.85rem;">افزودن دسته‌بندی جدید</h3>
      <form id="add-cat-form" class="form-grid">
        <div class="field"><label>نام دسته‌بندی</label><input id="cat-name" class="input" required /></div>
        <div class="field"><label>نامک (اسلاگ فارسی یا انگلیسی)</label><input id="cat-slug" class="input" required placeholder="مثلاً: ساعت-چوبی یا wooden-clocks" /></div>
        <div class="field span-2"><label>توضیح کوتاه</label><input id="cat-desc" class="input" required /></div>
        <div class="span-2"><button type="submit" class="btn btn-primary btn-sm">افزودن دسته</button></div>
      </form>
    </div>
    <div class="table-wrap">
      <table class="admin-table">
        <thead><tr><th>ترتیب</th><th>نام دسته</th><th>اسلاگ</th><th>سئو</th><th>توضیحات</th><th>عملیات</th></tr></thead>
        <tbody>
          ${categories.map((c) => `
            <tr>
              <td class="tabular">${toPersianDigits(c.order)}</td>
              <td><strong>${escapeHTML(c.name)}</strong></td>
              <td class="mono">${escapeHTML(c.slug)}</td>
              <td><span class="dm-badge ${c.seo?.seoTitle ? 'dm-badge--success' : 'dm-badge--muted'}">${c.seo?.seoTitle ? 'تنظیم‌شده' : 'پیش‌فرض'}</span></td>
              <td style="font-size:0.8rem;color:var(--text-secondary);">${escapeHTML((c.description || '').slice(0, 52))}...</td>
              <td>
                <div class="dm-row-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-cat="${escapeHTML(c.id)}">ویرایش / سئو</button>
                  <button type="button" class="btn btn-ghost btn-sm text-error" data-del-cat="${escapeHTML(c.id)}">حذف</button>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  el.querySelector('#add-cat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const list = Store.getCategories();
    const slug = sanitizeSlug(document.getElementById('cat-slug').value);
    if (!slug) { showToast('نامک معتبر وارد کنید.', 'error'); return; }
    if (list.some((c) => c.slug === slug)) { showToast('این نامک قبلاً ثبت شده است.', 'error'); return; }
    list.push({
      id: slug,
      slug,
      name: document.getElementById('cat-name').value.trim(),
      description: document.getElementById('cat-desc').value.trim(),
      image: '',
      artPreset: 'column-study',
      layoutClass: 'cat-tile--std',
      parentId: null,
      order: list.length + 1,
      seo: {}
    });
    Store.setCategories(list);
    showToast('دسته‌بندی جدید ذخیره شد.', 'success');
    renderCategoriesSection(el);
  });

  el.querySelectorAll('[data-edit-cat]').forEach((b) =>
    b.addEventListener('click', () => {
      const cat = Store.getCategories().find((c) => c.id === b.dataset.editCat);
      if (!cat) return;
      const s = cat.seo || {};
      openAdminModal(`
        <h3 style="font-size:1.1rem;margin-bottom:0.85rem;">ویرایش و سئوی دسته‌بندی: ${escapeHTML(cat.name)}</h3>
        <form id="cat-edit-form" class="form-grid">
          <div class="field"><label>نام دسته</label><input id="ce-name" class="input" required value="${escapeHTML(cat.name)}" /></div>
          <div class="field"><label>نامک (Slug)</label><input id="ce-slug" class="input" required value="${escapeHTML(cat.slug)}" /></div>
          <div class="field span-2"><label>توضیحات</label><textarea id="ce-desc" class="textarea" rows="2">${escapeHTML(cat.description || '')}</textarea></div>
          <div class="field"><label>تصویر دسته (URL)</label><input id="ce-img" class="input mono" value="${escapeHTML(cat.image || '')}" /></div>
          <div class="field"><label>متن جایگزین تصویر (ALT)</label><input id="ce-alt" class="input" value="${escapeHTML(s.imageAlt || '')}" /></div>
          <div class="field span-2"><label>عنوان سئو (SEO Title)</label><input id="ce-seo-title" class="input" value="${escapeHTML(s.seoTitle || '')}" /></div>
          <div class="field span-2"><label>توضیحات متا (Meta Description)</label><textarea id="ce-seo-desc" class="textarea" rows="2">${escapeHTML(s.metaDescription || '')}</textarea></div>
          <div class="field"><label>کلمه کلیدی اصلی</label><input id="ce-seo-kw" class="input" value="${escapeHTML(s.focusKeyword || '')}" /></div>
          <div class="field"><label>Canonical اختصاصی</label><input id="ce-seo-can" class="input mono" value="${escapeHTML(s.canonicalUrl || '')}" /></div>
          <div class="field"><label>عنوان Open Graph</label><input id="ce-seo-ogt" class="input" value="${escapeHTML(s.ogTitle || '')}" /></div>
          <div class="field"><label>تصویر Open Graph</label><input id="ce-seo-ogi" class="input mono" value="${escapeHTML(s.ogImage || '')}" /></div>
          <div class="field span-2"><label>توضیح Open Graph</label><input id="ce-seo-ogd" class="input" value="${escapeHTML(s.ogDescription || '')}" /></div>
          <div class="field"><label>Robots Index</label><select id="ce-ridx" class="select mono"><option value="index" ${s.robotsIndex !== 'noindex' ? 'selected' : ''}>index</option><option value="noindex" ${s.robotsIndex === 'noindex' ? 'selected' : ''}>noindex</option></select></div>
          <div class="field"><label>Robots Follow</label><select id="ce-rflw" class="select mono"><option value="follow" ${s.robotsFollow !== 'nofollow' ? 'selected' : ''}>follow</option><option value="nofollow" ${s.robotsFollow === 'nofollow' ? 'selected' : ''}>nofollow</option></select></div>
          <div class="span-2">
            <label class="check-label"><input type="checkbox" id="ce-redir" checked /><span>در صورت تغییر نامک، ریدایرکت ۳۰۱ از نشانی قبلی ثبت شود</span></label>
          </div>
          <div class="span-2" style="display:flex;gap:0.5rem;">
            <button type="submit" class="btn btn-primary btn-sm">ذخیره تغییرات</button>
          </div>
        </form>
      `);
      document.getElementById('cat-edit-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const newSlug = sanitizeSlug(document.getElementById('ce-slug').value);
        if (!newSlug) { showToast('نامک معتبر نیست.', 'error'); return; }
        const list = Store.getCategories();
        if (list.some((x) => x.id !== cat.id && x.slug === newSlug)) {
          showToast('این نامک توسط دسته دیگری استفاده شده است.', 'error');
          return;
        }
        const newImg = sanitizeUrl(document.getElementById('ce-img').value);
        const newAlt = sanitizeText(document.getElementById('ce-alt').value, 220);
        const updatedCat = {
          ...cat,
          name: sanitizeText(document.getElementById('ce-name').value, 100),
          slug: newSlug,
          description: sanitizeText(document.getElementById('ce-desc').value, 400),
          image: newImg,
          seo: {
            seoTitle: sanitizeText(document.getElementById('ce-seo-title').value, 140),
            metaDescription: sanitizeText(document.getElementById('ce-seo-desc').value, 300),
            focusKeyword: sanitizeText(document.getElementById('ce-seo-kw').value, 100),
            canonicalUrl: sanitizeUrl(document.getElementById('ce-seo-can').value),
            ogTitle: sanitizeText(document.getElementById('ce-seo-ogt').value, 140),
            ogDescription: sanitizeText(document.getElementById('ce-seo-ogd').value, 300),
            ogImage: sanitizeUrl(document.getElementById('ce-seo-ogi').value),
            imageAlt: newAlt,
            robotsIndex: document.getElementById('ce-ridx').value === 'noindex' ? 'noindex' : 'index',
            robotsFollow: document.getElementById('ce-rflw').value === 'nofollow' ? 'nofollow' : 'follow'
          }
        };
        if (newImg && newAlt) {
          const alts = Store.getSeoMediaAlts();
          alts[newImg] = newAlt;
          Store.setSeoMediaAlts(alts);
        }
        if (cat.slug !== newSlug && document.getElementById('ce-redir')?.checked) {
          const redirects = Store.getSeoRedirects();
          const chk = validateRedirectRule({
            source: `/pages/category.html?cat=${encodeURIComponent(cat.slug)}`,
            destination: `/pages/category.html?cat=${encodeURIComponent(newSlug)}`,
            code: 301,
            note: `تغییر نامک دسته‌بندی ${updatedCat.name}`
          }, redirects);
          if (chk.ok) Store.setSeoRedirects([chk.normalized, ...redirects]);
        }
        Store.setCategories(list.map((x) => (x.id === cat.id ? updatedCat : x)));
        closeAdminModal();
        showToast('دسته‌بندی و تنظیمات سئو ذخیره شد.', 'success');
        renderCategoriesSection(el);
      });
    })
  );

  el.querySelectorAll('[data-del-cat]').forEach((b) =>
    b.addEventListener('click', () => {
      const target = Store.getCategories().find((c) => c.id === b.dataset.delCat);
      if (!target) return;
      openAdminModal(`
        <h3 style="font-size:1.05rem;margin-bottom:0.65rem;">حذف دسته‌بندی «${escapeHTML(target.name)}»</h3>
        <p style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:0.9rem;">برای جلوگیری از لینک شکسته (404)، می‌توانید یک ریدایرکت ۳۰۱ به صفحه دسته‌بندی‌ها ایجاد کنید.</p>
        <label class="check-label" style="margin-bottom:1rem;">
          <input type="checkbox" id="del-cat-redir" checked />
          <span>ثبت ریدایرکت ۳۰۱ از نشانی این دسته به صفحه دسته‌بندی‌ها</span>
        </label>
        <div style="display:flex;gap:0.5rem;">
          <button type="button" class="btn btn-primary btn-sm" id="del-cat-confirm">تأیید و حذف</button>
        </div>
      `);
      document.getElementById('del-cat-confirm')?.addEventListener('click', () => {
        if (document.getElementById('del-cat-redir')?.checked) {
          const redirects = Store.getSeoRedirects();
          const chk = validateRedirectRule({
            source: `/pages/category.html?cat=${encodeURIComponent(target.slug)}`,
            destination: '/pages/category.html',
            code: 301,
            note: `حذف دسته‌بندی ${target.name}`
          }, redirects);
          if (chk.ok) Store.setSeoRedirects([chk.normalized, ...redirects]);
        }
        Store.setCategories(Store.getCategories().filter((c) => c.id !== target.id));
        closeAdminModal();
        showToast('دسته‌بندی حذف شد.', 'info');
        renderCategoriesSection(el);
      });
    })
  );
}

function renderOrdersSection(el) {
  const statuses = [
    { value: 'pending_payment', label: 'در انتظار پرداخت' },
    { value: 'processing', label: 'در حال آماده‌سازی' },
    { value: 'shipped', label: 'ارسال شده' },
    { value: 'delivered', label: 'تحویل شده' },
    { value: 'cancelled', label: 'لغو شده' }
  ];
  let page = 1;
  let busy = false;

  const load = async () => {
    el.innerHTML = '<div class="notice-bar">در حال دریافت سفارش‌های ثبت‌شده از سرور…</div>';
    try {
      const result = await Api.getWithMeta(`/admin/orders?page=${page}&limit=25`);
      const orders = Array.isArray(result.data) ? result.data : [];
      const meta = result.meta || {};
      el.innerHTML = `
        <div class="notice-bar" style="margin-bottom:1rem;">این فهرست مستقیماً از پایگاه داده خوانده می‌شود. تغییر وضعیت فقط وضعیت عملیاتی سفارش را تغییر می‌دهد و وضعیت پرداخت را دست‌کاری نمی‌کند.</div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead><tr><th>شماره سفارش</th><th>مشتری</th><th>موبایل</th><th>شهر</th><th>مبلغ</th><th>پرداخت</th><th>وضعیت سفارش</th></tr></thead>
            <tbody>
              ${orders.map((o) => `
                <tr>
                  <td class="mono">${escapeHTML(o.orderId)}</td>
                  <td>${escapeHTML(o.customer || '—')}</td>
                  <td class="tabular">${escapeHTML(o.phone || '—')}</td>
                  <td>${escapeHTML(o.city || '—')}</td>
                  <td class="tabular">${formatToman(o.total)}</td>
                  <td>${escapeHTML(({paid:'پرداخت‌شده',unpaid:'پرداخت‌نشده',pending:'در انتظار',failed:'ناموفق',refunded:'بازپرداخت‌شده'})[o.paymentStatus] || o.paymentStatus || '—')}</td>
                  <td>
                    <select class="select" data-order-status="${escapeHTML(o.orderId)}" data-current-status="${escapeHTML(o.statusCode || '')}" style="width:auto;padding:0.3rem 0.6rem;font-size:0.78rem;">
                      ${!statuses.some((s) => s.value === o.statusCode) ? `<option value="${escapeHTML(o.statusCode || '')}" selected disabled>${escapeHTML(o.status || 'وضعیت ثبت‌شده')}</option>` : ''}
                      ${statuses.map((s) => `<option value="${s.value}" ${(o.statusCode || '') === s.value ? 'selected' : ''}>${s.label}</option>`).join('')}
                    </select>
                  </td>
                </tr>`).join('') || '<tr><td colspan="7" class="text-muted">هنوز سفارشی در پایگاه داده ثبت نشده است.</td></tr>'}
            </tbody>
          </table>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:1rem;flex-wrap:wrap;">
          <span class="text-muted">صفحه ${toPersianDigits(meta.page || page)} از ${toPersianDigits(meta.pages || 1)} — مجموع ${toPersianDigits(meta.total || orders.length)} سفارش</span>
          <div style="display:flex;gap:.5rem;">
            <button type="button" class="btn btn-outline btn-sm" id="orders-prev" ${page <= 1 ? 'disabled' : ''}>قبلی</button>
            <button type="button" class="btn btn-outline btn-sm" id="orders-next" ${page >= (meta.pages || 1) ? 'disabled' : ''}>بعدی</button>
          </div>
        </div>`;
      el.querySelector('#orders-prev')?.addEventListener('click', () => { if (page > 1) { page--; load(); } });
      el.querySelector('#orders-next')?.addEventListener('click', () => { if (page < (meta.pages || 1)) { page++; load(); } });
      el.querySelectorAll('[data-order-status]').forEach((select) => {
        select.addEventListener('change', async () => {
          if (busy) return;
          const previous = select.dataset.currentStatus;
          const next = select.value;
          if (!next || next === previous) return;
          busy = true;
          select.disabled = true;
          try {
            await Api.patch(`/admin/orders/${encodeURIComponent(select.dataset.orderStatus)}`, { status: next });
            showToast('وضعیت سفارش در پایگاه داده ذخیره شد.', 'success');
            select.dataset.currentStatus = next;
          } catch (error) {
            select.value = previous;
            showToast(error.message || 'ذخیره وضعیت سفارش انجام نشد.', 'error');
          } finally {
            busy = false;
            if (select.isConnected) select.disabled = false;
          }
        });
      });
    } catch (error) {
      el.innerHTML = `<div class="notice-bar" role="alert">دریافت سفارش‌ها ناموفق بود: ${escapeHTML(error.message || 'خطای نامشخص')} <button type="button" class="btn btn-outline btn-sm" id="orders-retry">تلاش مجدد</button></div>`;
      el.querySelector('#orders-retry')?.addEventListener('click', load);
    }
  };
  load();
}

function renderCustomersSection(el) {
  let page = 1;
  let query = '';
  const load = async () => {
    el.innerHTML = '<div class="notice-bar">در حال دریافت فهرست مشتریان از سرور…</div>';
    try {
      const result = await Api.getWithMeta(`/admin/customers?page=${page}&limit=25&q=${encodeURIComponent(query)}`);
      const customers = Array.isArray(result.data) ? result.data : [];
      const meta = result.meta || {};
      el.innerHTML = `
        <form id="customers-search" style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;margin-bottom:1rem;">
          <input class="input" id="customers-query" value="${escapeHTML(query)}" placeholder="جست‌وجو بر اساس نام، ایمیل یا موبایل" style="max-width:360px;" />
          <button type="submit" class="btn btn-primary btn-sm">جست‌وجو</button>
          <button type="button" class="btn btn-outline btn-sm" id="customers-reset">پاک‌کردن</button>
        </form>
        <div class="notice-bar" style="margin-bottom:1rem;">اطلاعات مشتریان و مجموع خریدهای پرداخت‌شده از پایگاه داده خوانده می‌شود. شهر از آخرین نشانی ثبت‌شده مشتری نمایش داده می‌شود.</div>
        <div class="table-wrap">
          <table class="admin-table">
            <thead><tr><th>نام</th><th>ایمیل</th><th>موبایل</th><th>شهر</th><th>سفارش‌ها</th><th>جمع خرید پرداخت‌شده</th><th>عضویت</th><th>وضعیت حساب</th></tr></thead>
            <tbody>
              ${customers.map((c) => `
                <tr>
                  <td><strong>${escapeHTML(c.name || '—')}</strong></td>
                  <td class="mono">${escapeHTML(c.email || '—')}</td>
                  <td class="tabular">${escapeHTML(c.phone || '—')}</td>
                  <td>${escapeHTML(c.city || '—')}</td>
                  <td class="tabular">${toPersianDigits(c.ordersCount)}</td>
                  <td class="tabular">${formatToman(c.paidTotal)}</td>
                  <td class="tabular">${escapeHTML((c.createdAt || '').slice(0,10) || '—')}</td>
                  <td><span class="status-text status-text--${c.isActive ? 'success' : 'error'}">${c.isActive ? 'فعال' : 'غیرفعال'}</span></td>
                </tr>`).join('') || '<tr><td colspan="8" class="text-muted">مشتری‌ای با این مشخصات پیدا نشد.</td></tr>'}
            </tbody>
          </table>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-top:1rem;flex-wrap:wrap;">
          <span class="text-muted">صفحه ${toPersianDigits(meta.page || page)} از ${toPersianDigits(meta.pages || 1)} — مجموع ${toPersianDigits(meta.total || customers.length)} مشتری</span>
          <div style="display:flex;gap:.5rem;">
            <button type="button" class="btn btn-outline btn-sm" id="customers-prev" ${page <= 1 ? 'disabled' : ''}>قبلی</button>
            <button type="button" class="btn btn-outline btn-sm" id="customers-next" ${page >= (meta.pages || 1) ? 'disabled' : ''}>بعدی</button>
          </div>
        </div>`;
      el.querySelector('#customers-search')?.addEventListener('submit', (event) => {
        event.preventDefault();
        query = el.querySelector('#customers-query').value.trim();
        page = 1;
        load();
      });
      el.querySelector('#customers-reset')?.addEventListener('click', () => { query = ''; page = 1; load(); });
      el.querySelector('#customers-prev')?.addEventListener('click', () => { if (page > 1) { page--; load(); } });
      el.querySelector('#customers-next')?.addEventListener('click', () => { if (page < (meta.pages || 1)) { page++; load(); } });
    } catch (error) {
      el.innerHTML = `<div class="notice-bar" role="alert">دریافت مشتریان ناموفق بود: ${escapeHTML(error.message || 'خطای نامشخص')} <button type="button" class="btn btn-outline btn-sm" id="customers-retry">تلاش مجدد</button></div>`;
      el.querySelector('#customers-retry')?.addEventListener('click', load);
    }
  };
  load();
}

async function renderContactMessagesSection(el) {
  const statuses = [
    {value:'new',label:'جدید'},
    {value:'read',label:'خوانده‌شده'},
    {value:'replied',label:'پاسخ داده‌شده'},
    {value:'archived',label:'بایگانی'},
    {value:'spam',label:'هرزنامه'}
  ];
  el.innerHTML = '<div class="notice-bar">در حال دریافت پیام‌های ثبت‌شده از سرور…</div>';
  try {
    const result = await Api.getWithMeta('/admin/contact-messages?page=1&limit=100');
    const messages = Array.isArray(result.data) ? result.data : [];
    el.innerHTML = `
      <div class="notice-bar" style="margin-bottom:1rem;">پیام‌های فرم تماس مستقیماً از پایگاه داده خوانده می‌شوند؛ تغییر وضعیت و یادداشت مدیر نیز در سرور ذخیره می‌شود.</div>
      <div class="table-wrap">
        <table class="admin-table">
          <thead><tr><th>فرستنده</th><th>راه ارتباطی</th><th>موضوع</th><th>پیام</th><th>تاریخ</th><th>وضعیت</th><th>یادداشت مدیر</th></tr></thead>
          <tbody>${messages.map(m=>`
            <tr>
              <td>${escapeHTML(m.senderName)}</td>
              <td class="mono">${escapeHTML(m.senderContact)}</td>
              <td>${escapeHTML(m.subject)}</td>
              <td style="min-width:220px;white-space:normal;line-height:1.7;">${escapeHTML(m.message)}</td>
              <td class="tabular">${escapeHTML(m.createdAt)}</td>
              <td><select class="select" data-message-status="${escapeHTML(m.id)}" style="min-width:125px;">${statuses.map(s=>`<option value="${s.value}" ${m.status===s.value?'selected':''}>${s.label}</option>`).join('')}</select></td>
              <td style="min-width:200px;"><input class="input" data-message-note="${escapeHTML(m.id)}" value="${escapeHTML(m.adminNote||'')}" placeholder="یادداشت داخلی" /><button type="button" class="btn btn-outline btn-sm" data-message-save="${escapeHTML(m.id)}" style="margin-top:.35rem;">ذخیره</button></td>
            </tr>`).join('') || '<tr><td colspan="7" class="text-muted">هنوز پیامی ثبت نشده است.</td></tr>'}</tbody>
        </table>
      </div>
      <div class="text-muted" style="margin-top:.75rem;font-size:.8rem;">مجموع پیام‌ها: ${toPersianDigits(result.meta?.total || messages.length)}</div>`;
    el.querySelectorAll('[data-message-save]').forEach(btn=>btn.addEventListener('click',async()=>{
      const id=btn.dataset.messageSave;
      const status=el.querySelector(`[data-message-status="${CSS.escape(id)}"]`)?.value || 'new';
      const adminNote=el.querySelector(`[data-message-note="${CSS.escape(id)}"]`)?.value || '';
      btn.disabled=true;
      try { await Api.patch(`/admin/contact-messages/${encodeURIComponent(id)}`,{status,adminNote}); showToast('پیام در سرور به‌روزرسانی شد.','success'); }
      catch(error){ showToast(error.message||'ذخیره پیام ناموفق بود.','error'); }
      finally { if(btn.isConnected) btn.disabled=false; }
    }));
  } catch(error) {
    el.innerHTML = `<div class="notice-bar" role="alert">دریافت پیام‌ها ناموفق بود: ${escapeHTML(error.message||'خطای نامشخص')} <button type="button" class="btn btn-outline btn-sm" id="messages-retry">تلاش مجدد</button></div>`;
    el.querySelector('#messages-retry')?.addEventListener('click',()=>renderContactMessagesSection(el));
  }
}

function renderInventorySection(el) {
  const products = Store.getProducts();
  el.innerHTML = `
    <div class="table-wrap">
      <table class="admin-table">
        <thead><tr><th>کد</th><th>محصول</th><th>موجودی فعلی</th><th>ویرایش سریع</th></tr></thead>
        <tbody>
          ${products.map((p) => `
            <tr>
              <td class="mono">${escapeHTML(p.code)}</td>
              <td>${escapeHTML(p.title)}</td>
              <td class="tabular ${p.stock === 0 ? 'text-error' : p.stock <= 5 ? 'text-warning' : 'text-success'}">${toPersianDigits(p.stock)} عدد</td>
              <td style="display:flex;gap:0.4rem;align-items:center;">
                <input type="number" min="0" value="${p.stock}" class="input mono" style="width:90px;padding:0.35rem 0.5rem;" data-inv-input="${escapeHTML(p.id)}" />
                <button type="button" class="btn btn-secondary btn-sm" data-inv-save="${escapeHTML(p.id)}">ثبت</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  el.querySelectorAll('[data-inv-save]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.invSave;
      const val = Math.max(0, Number(el.querySelector(`[data-inv-input="${id}"]`).value) || 0);
      btn.disabled = true;
      try {
        await Api.patch(`/admin/products/${encodeURIComponent(id)}/inventory`, { stock: val, available: val > 0 });
        const next = Store.getProducts().map((p) => (p.id === id ? { ...p, stock: val, available: val > 0 } : p));
        Store.setProducts(next);
        showToast('موجودی انبار در پایگاه داده به‌روزرسانی شد.', 'success');
        renderInventorySection(el);
      } catch (error) {
        showToast(error.message || 'ذخیره موجودی انجام نشد. ابتدا کاتالوگ را همگام‌سازی کنید.', 'error');
      } finally {
        if (btn.isConnected) btn.disabled = false;
      }
    })
  );
}

function renderCouponsSection(el) {
  const coupons = Store.getCoupons();
  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <h3 style="font-size:1rem;margin-bottom:0.85rem;">ایجاد کد تخفیف جدید</h3>
      <form id="coupon-create-form" class="form-grid">
        <div class="field"><label>کد تخفیف</label><input id="cp-code" class="input mono" required placeholder="NOROUZ15" /></div>
        <div class="field"><label>نوع</label><select id="cp-type" class="select"><option value="percent">درصدی</option><option value="fixed">مبلغ ثابت (تومان)</option></select></div>
        <div class="field"><label>مقدار</label><input id="cp-val" type="number" class="input mono" required value="15" /></div>
        <div class="field"><label>حداقل سفارش (تومان)</label><input id="cp-min" type="number" class="input mono" value="1000000" /></div>
        <div class="span-2"><button type="submit" class="btn btn-primary btn-sm">افزودن کد تخفیف</button></div>
      </form>
    </div>
    <div class="table-wrap">
      <table class="admin-table">
        <thead><tr><th>کد</th><th>مقدار</th><th>حداقل خرید</th><th>وضعیت</th><th>عملیات</th></tr></thead>
        <tbody>
          ${coupons.map((c) => `
            <tr>
              <td class="mono"><strong>${escapeHTML(c.code)}</strong></td>
              <td class="tabular">${c.type === 'percent' ? `${toPersianDigits(c.value)}٪` : formatToman(c.value)}</td>
              <td class="tabular">${formatToman(c.minOrder || 0)}</td>
              <td><span class="status-text status-text--${c.active ? 'success' : 'error'}">${c.active ? 'فعال' : 'غیرفعال'}</span></td>
              <td><button type="button" class="btn btn-ghost btn-sm text-error" data-del-cp="${escapeHTML(c.code)}">حذف</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  el.querySelector('#coupon-create-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const list = Store.getCoupons();
    list.push({
      code: document.getElementById('cp-code').value.trim().toUpperCase(),
      type: document.getElementById('cp-type').value,
      value: Number(document.getElementById('cp-val').value) || 0,
      minOrder: Number(document.getElementById('cp-min').value) || 0,
      active: true
    });
    Store.setCoupons(list);
    showToast('کد تخفیف ذخیره شد.', 'success');
    renderCouponsSection(el);
  });

  el.querySelectorAll('[data-del-cp]').forEach((b) =>
    b.addEventListener('click', () => {
      Store.setCoupons(Store.getCoupons().filter((c) => c.code !== b.dataset.delCp));
      renderCouponsSection(el);
    })
  );
}

function renderHomepageSection(el) {
  const hp = Store.getHomepageConfig();
  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <h3 style="font-size:1rem;margin-bottom:1rem;">محتوای بخش Hero و نوار اطلاع‌رسانی</h3>
      <form id="hp-form" class="form-grid">
        <div class="field span-2"><label>تیتر اصلی</label><input id="hp-title" class="input" value="${escapeHTML(hp.hero.title)}" /></div>
        <div class="field span-2"><label>توضیح کوتاه Hero</label><textarea id="hp-sub" class="textarea">${escapeHTML(hp.hero.subtitle)}</textarea></div>
        <div class="field span-2">
          <label class="check-label"><input type="checkbox" id="hp-promo-on" ${hp.promoBanner.enabled ? 'checked' : ''} /><span>نمایش نوار اطلاع‌رسانی بالای هدر</span></label>
          <input id="hp-promo-txt" class="input" style="margin-top:0.4rem;" value="${escapeHTML(hp.promoBanner.text)}" />
        </div>
        <div class="span-2"><button type="submit" class="btn btn-primary btn-sm">ذخیره تنظیمات صفحه اصلی</button></div>
      </form>
    </div>

    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:0.85rem;">ترتیب و نمایش بخش‌های صفحه اصلی</h3>
      <div id="hp-sections-list">
        ${hp.sections.map((s, idx) => `
          <div class="section-order-row">
            <label class="check-label">
              <input type="checkbox" data-sec-vis="${idx}" ${s.visible ? 'checked' : ''} />
              <strong>${escapeHTML(s.title)}</strong>
            </label>
            <div style="display:flex;gap:0.35rem;">
              <button type="button" class="btn btn-secondary btn-sm" data-sec-up="${idx}" ${idx === 0 ? 'disabled' : ''}>بالا</button>
              <button type="button" class="btn btn-secondary btn-sm" data-sec-down="${idx}" ${idx === hp.sections.length - 1 ? 'disabled' : ''}>پایین</button>
            </div>
          </div>`).join('')}
      </div>
    </div>`;

  el.querySelector('#hp-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const next = Store.getHomepageConfig();
    next.hero.title = document.getElementById('hp-title').value.trim();
    next.hero.kicker = '';
    next.hero.subtitle = document.getElementById('hp-sub').value.trim();
    next.promoBanner.enabled = document.getElementById('hp-promo-on').checked;
    next.promoBanner.text = document.getElementById('hp-promo-txt').value.trim();
    Store.setHomepageConfig(next);
    showToast('تغییرات صفحه اصلی ذخیره شد و بلافاصله روی سایت اعمال می‌شود.', 'success');
  });

  el.querySelectorAll('[data-sec-vis]').forEach((cb) =>
    cb.addEventListener('change', () => {
      const next = Store.getHomepageConfig();
      next.sections[Number(cb.dataset.secVis)].visible = cb.checked;
      Store.setHomepageConfig(next);
      showToast('وضعیت نمایش بخش به‌روزرسانی شد.', 'info');
    })
  );

  el.querySelectorAll('[data-sec-up]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.secUp);
      const next = Store.getHomepageConfig();
      [next.sections[i - 1], next.sections[i]] = [next.sections[i], next.sections[i - 1]];
      Store.setHomepageConfig(next);
      renderHomepageSection(el);
    })
  );

  el.querySelectorAll('[data-sec-down]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.dataset.secDown);
      const next = Store.getHomepageConfig();
      [next.sections[i], next.sections[i + 1]] = [next.sections[i + 1], next.sections[i]];
      Store.setHomepageConfig(next);
      renderHomepageSection(el);
    })
  );
}

function renderBlogSection(el) {
  const articles = Store.getJournal();
  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <h3 style="font-size:1rem;margin-bottom:0.85rem;">انتشار یادداشت جدید در مجله</h3>
      <form id="blog-add-form" class="form-grid">
        <div class="field"><label>عنوان مقاله</label><input id="bl-title" class="input" required /></div>
        <div class="field"><label>دسته‌بندی</label><input id="bl-cat" class="input" value="معماری و طراحی" /></div>
        <div class="field span-2"><label>چکیده</label><input id="bl-exc" class="input" required /></div>
        <div class="field span-2"><label>متن کامل</label><textarea id="bl-body" class="textarea" required></textarea></div>
        <div class="span-2"><button type="submit" class="btn btn-primary btn-sm">انتشار مقاله</button></div>
      </form>
    </div>
    <div class="table-wrap">
      <table class="admin-table">
        <thead><tr><th>عنوان</th><th>دسته</th><th>تاریخ</th><th>عملیات</th></tr></thead>
        <tbody>
          ${articles.map((a) => `
            <tr>
              <td><strong>${escapeHTML(a.title)}</strong></td>
              <td>${escapeHTML(a.category)}</td>
              <td class="tabular">${escapeHTML(a.date)}</td>
              <td><button type="button" class="btn btn-ghost btn-sm text-error" data-del-art="${escapeHTML(a.id)}">حذف</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  el.querySelector('#blog-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const list = Store.getJournal();
    list.unshift({
      id: `art-${Date.now()}`,
      slug: `post-${Date.now()}`,
      title: document.getElementById('bl-title').value.trim(),
      category: document.getElementById('bl-cat').value.trim(),
      date: '۱۴۰۵/۱۰/۰۳',
      readTime: '۳ دقیقه مطالعه',
      image: '/src/assets/images/craftsmanship_laser_workshop_1798132422363.jpg',
      excerpt: document.getElementById('bl-exc').value.trim(),
      content: document.getElementById('bl-body').value.trim().split('\n').filter(Boolean)
    });
    Store.setJournal(list);
    showToast('مقاله جدید به مجله اضافه شد.', 'success');
    renderBlogSection(el);
  });

  el.querySelectorAll('[data-del-art]').forEach((b) =>
    b.addEventListener('click', () => {
      Store.setJournal(Store.getJournal().filter((a) => a.id !== b.dataset.delArt));
      renderBlogSection(el);
    })
  );
}

async function renderMediaSection(el) {
  let serverMedia = [];
  try { serverMedia = await Api.get('/admin/media'); } catch (error) { showToast(error.message || 'کتابخانه رسانه سرور دریافت نشد.', 'error'); }
  const serverCards = (Array.isArray(serverMedia) ? serverMedia : []).map((m) => ({
    name: m.name, path: m.path, ratio: m.width && m.height ? `${m.width}×${m.height}` : m.mimeType,
    id: m.id, altText: m.altText
  }));
  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <h3 style="font-size:1rem;margin-bottom:.75rem;">بارگذاری تصویر در کتابخانه رسانه</h3>
      <form id="media-upload-form" style="display:flex;gap:.75rem;align-items:end;flex-wrap:wrap;">
        <div class="field" style="flex:1;min-width:220px;"><label for="media-file">فایل تصویر (حداکثر ۸ مگابایت)</label><input id="media-file" class="input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required /></div>
        <div class="field" style="flex:1;min-width:180px;"><label for="media-alt">متن جایگزین تصویر</label><input id="media-alt" class="input" maxlength="500" placeholder="توضیح کوتاه تصویر برای دسترس‌پذیری و سئو" /></div>
        <button type="submit" class="btn btn-primary">بارگذاری تصویر</button>
      </form>
    </div>
    <p class="text-muted" style="font-size:0.84rem;margin-bottom:1rem;">تصاویر بارگذاری‌شده در سرور ذخیره می‌شوند و می‌توان مسیر آن‌ها را در محصولات و بنرها استفاده کرد.</p>
    <div class="media-grid">
      ${serverCards.map((m) => `
        <div class="media-card">
          <div class="media-card-img"><img src="${escapeHTML(m.path)}" alt="${escapeHTML(m.altText || m.name)}" loading="lazy" /></div>
          <div class="media-card-meta">
            <strong style="display:block;color:var(--text-heading);margin-bottom:4px;">${escapeHTML(m.name)}</strong>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;">
              <span class="mono text-muted">${escapeHTML(m.ratio)}</span>
              <button type="button" class="text-brand" data-copy-path="${escapeHTML(m.path)}">کپی مسیر</button>
              <button type="button" class="text-error" data-delete-media="${escapeHTML(m.id)}">حذف</button>
            </div>
          </div>
        </div>`).join('')}
      ${MEDIA_LIBRARY.map((m) => `
        <div class="media-card">
          <div class="media-card-img"><img src="${m.path}" alt="${escapeHTML(m.name)}" referrerpolicy="no-referrer" /></div>
          <div class="media-card-meta">
            <strong style="display:block;color:var(--text-heading);margin-bottom:4px;">${escapeHTML(m.name)}</strong>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="mono text-muted">${m.ratio}</span>
              <button type="button" class="text-brand" data-copy-path="${m.path}">کپی مسیر</button>
            </div>
          </div>
        </div>`).join('')}
    </div>`;
  el.querySelector('#media-upload-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = el.querySelector('#media-file')?.files?.[0];
    if (!file) return;
    const button = event.currentTarget.querySelector('[type="submit"]');
    button.disabled = true;
    const formData = new FormData();
    formData.append('file',file);
    formData.append('altText',el.querySelector('#media-alt')?.value || '');
    try {
      await Api.upload('/admin/media/upload',formData);
      showToast('تصویر در سرور بارگذاری شد.','success');
      renderMediaSection(el);
    } catch (error) {
      showToast(error.message || 'بارگذاری تصویر ناموفق بود.','error');
      button.disabled = false;
    }
  });
  el.querySelectorAll('[data-copy-path]').forEach((btn) =>
    btn.addEventListener('click', () => {
      navigator.clipboard?.writeText(btn.dataset.copyPath);
      showToast('مسیر تصویر کپی شد.','info');
    })
  );
  el.querySelectorAll('[data-delete-media]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await Api.delete(`/admin/media/${encodeURIComponent(btn.dataset.deleteMedia)}`);
        showToast('تصویر از کتابخانه سرور حذف شد.','info');
        renderMediaSection(el);
      } catch (error) {
        showToast(error.message || 'حذف تصویر ناموفق بود.','error');
        btn.disabled = false;
      }
    })
  );
}

function renderReportsSection(el) {
  const products = Store.getProducts();
  const cats = Store.getCategories();
  el.innerHTML = `
    <div class="notice-bar" style="margin-bottom:1rem;">گزارش‌های زیر بر اساس موجودی فعلی کاتالوگ و داده‌های نمونه محاسبه شده‌اند.</div>
    <div class="table-wrap">
      <table class="admin-table">
        <thead><tr><th>دسته‌بندی</th><th>تعداد محصول</th><th>میانگین قیمت</th><th>مجموع موجودی</th></tr></thead>
        <tbody>
          ${cats.map((c) => {
            const list = products.filter((p) => p.category === c.slug);
            const avg = list.length ? Math.round(list.reduce((s, p) => s + p.price, 0) / list.length) : 0;
            const stock = list.reduce((s, p) => s + (Number(p.stock) || 0), 0);
            return `<tr>
              <td><strong>${escapeHTML(c.name)}</strong></td>
              <td class="tabular">${toPersianDigits(list.length)}</td>
              <td class="tabular">${formatToman(avg)}</td>
              <td class="tabular">${toPersianDigits(stock)} عدد</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function renderSettingsSection(el) {
  const s = Store.getSettings();
  el.innerHTML = `
    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:1rem;">تنظیمات عمومی وب‌سایت</h3>
      <form id="settings-form" class="form-grid">
        <div class="field"><label>نام لاتین برند</label><input id="st-brand" class="input mono" value="${escapeHTML(s.brandName)}" /></div>
        <div class="field"><label>شعار رسمی</label><input id="st-slogan" class="input" value="${escapeHTML(s.slogan)}" /></div>
        <div class="field"><label>ایمیل تماس</label><input id="st-email" class="input mono" value="${escapeHTML(s.contactEmail)}" /></div>
        <div class="field"><label>شماره تماس کارگاه</label><input id="st-phone" class="input" value="${escapeHTML(s.contactPhone)}" /></div>
        <div class="field"><label>هزینه ارسال استاندارد (تومان)</label><input id="st-ship" type="number" class="input mono" value="${s.shippingCost}" /></div>
        <div class="field"><label>سقف ارسال رایگان (تومان)</label><input id="st-free" type="number" class="input mono" value="${s.freeShippingThreshold}" /></div>
        <div class="field span-2"><label>نشانی نمایشی</label><input id="st-addr" class="input" value="${escapeHTML(s.address)}" /></div>
        <div class="span-2"><button type="submit" class="btn btn-primary">ذخیره تنظیمات وب‌سایت</button></div>
      </form>
    </div>`;

  el.querySelector('#settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    Store.setSettings({
      ...s,
      brandName: document.getElementById('st-brand').value.trim(),
      slogan: document.getElementById('st-slogan').value.trim(),
      contactEmail: document.getElementById('st-email').value.trim(),
      contactPhone: document.getElementById('st-phone').value.trim(),
      shippingCost: Number(document.getElementById('st-ship').value) || 0,
      freeShippingThreshold: Number(document.getElementById('st-free').value) || 0,
      address: document.getElementById('st-addr').value.trim()
    });
    showToast('تنظیمات وب‌سایت ذخیره شد.', 'success');
  });
}

async function renderCustomizeBtnSection(el) {
  let cfg = Store.getCustomizeBtnConfig();
  let requests = Store.getCustomRequests();
  try { requests = await Api.get('/admin/custom-requests'); } catch (error) { showToast(error.message || 'درخواست‌های سرور دریافت نشدند.', 'error'); }

  const colorFields = [
    { key: 'color1', label: 'رنگ اول سایه نوری' },
    { key: 'color2', label: 'رنگ دوم (درخشش وسط)' },
    { key: 'color3', label: 'رنگ سوم سایه نوری' },
    { key: 'bgColor', label: 'پس‌زمینه دکمه' },
    { key: 'textColor', label: 'رنگ متن دکمه' }
  ];

  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.5rem;">
      <h3 style="font-size:1.05rem;margin-bottom:0.35rem;">طراحی و رنگ‌بندی دکمه «شخصی‌سازی این محصول»</h3>
      <p class="text-muted" style="font-size:0.84rem;margin-bottom:1.25rem;">
        رنگ‌های سایه نوری متحرک زیر دکمه، پس‌زمینه، متن، سرعت حرکت نور و شدت درخشش را به‌صورت زنده تغییر دهید.
      </p>

      <div class="cbtn-preview-stage" id="cbtn-preview-stage">
        <span class="text-muted" style="font-size:0.75rem;">پیش‌نمایش زنده دکمه در صفحه محصول</span>
        <button type="button" class="btn-customize" id="cbtn-live-demo" style="flex:0 0 auto;min-width:268px;">
          <span class="btn-customize-glow" aria-hidden="true"></span>
          <span class="btn-customize-rim" aria-hidden="true"></span>
          <span class="btn-customize-rimline" aria-hidden="true"></span>
          <span class="btn-customize-face">
            <span class="btn-customize-shimmer" aria-hidden="true"></span>
            <span class="btn-customize-content">
              <span class="btn-customize-icon" aria-hidden="true">${ICONS.sparkles}</span>
              <span>شخصی‌سازی این محصول</span>
              <span class="btn-customize-arrow" aria-hidden="true">${ICONS.arrowLeft}</span>
            </span>
          </span>
        </button>
      </div>

      <div style="margin-bottom:0.5rem;font-size:0.8rem;color:var(--text-secondary);">پالت‌های پیشنهادی آماده:</div>
      <div class="cbtn-preset-row">
        ${CUSTOMIZE_BTN_PRESETS.map((p, idx) => `
          <button type="button" class="cbtn-preset-chip" data-cbtn-preset="${idx}">
            <span class="cbtn-preset-dot" style="background:linear-gradient(135deg, ${p.color1}, ${p.color2}, ${p.color3});"></span>
            <span>${escapeHTML(p.name)}</span>
          </button>`).join('')}
      </div>

      <div class="cbtn-color-grid">
        ${colorFields.map((f) => `
          <div class="field">
            <label for="cbtn-hex-${f.key}">${f.label}</label>
            <div class="cbtn-color-row">
              <input type="color" id="cbtn-pick-${f.key}" data-cbtn-key="${f.key}" value="${escapeHTML(cfg[f.key])}" aria-label="${f.label}" />
              <input type="text" class="input mono" id="cbtn-hex-${f.key}" data-cbtn-hex="${f.key}" value="${escapeHTML(cfg[f.key])}" maxlength="7" />
            </div>
          </div>`).join('')}
      </div>

      <div class="form-grid" style="margin-bottom:1.25rem;">
        <div class="field">
          <label for="cbtn-speed">سرعت حرکت نور: <strong id="cbtn-speed-val" class="tabular">${escapeHTML(String(cfg.speed))} ثانیه</strong></label>
          <input type="range" class="range-input" id="cbtn-speed" min="1.5" max="8" step="0.1" value="${Number(cfg.speed) || 3.4}" />
        </div>
        <div class="field">
          <label for="cbtn-glow">شدت سایه نوری: <strong id="cbtn-glow-val" class="tabular">${toPersianDigits(Math.round((Number(cfg.glowIntensity) ?? 0.72) * 100))}٪</strong></label>
          <input type="range" class="range-input" id="cbtn-glow" min="0.2" max="1" step="0.05" value="${Number(cfg.glowIntensity) ?? 0.72}" />
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
        <button type="button" class="btn btn-primary" id="cbtn-save-btn">ذخیره رنگ‌ها و افکت دکمه</button>
        <button type="button" class="btn btn-outline" id="cbtn-reset-btn">بازگشت به پیش‌فرض</button>
      </div>
    </div>

    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem;">
        <h3 style="font-size:1rem;margin:0;">درخواست‌های شخصی‌سازی ثبت‌شده مشتریان</h3>
        <span class="text-muted tabular" style="font-size:0.8rem;">${toPersianDigits(requests.length)} درخواست</span>
      </div>
      ${requests.length
        ? `<div style="display:flex;flex-direction:column;gap:0.85rem;">
             ${requests.map((r) => `
               <div class="cbtn-request-card">
                 <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                   <div>
                     <strong style="color:var(--text-heading);">${escapeHTML(r.productTitle)}</strong>
                     <span class="mono text-muted" style="font-size:0.76rem;margin-inline-start:0.5rem;">${escapeHTML(r.code)}</span>
                   </div>
                   <div style="display:flex;align-items:center;gap:0.75rem;font-size:0.78rem;">
                     <span class="text-muted">${escapeHTML(r.date || '')}</span>
                     <button type="button" class="text-error" data-del-creq="${escapeHTML(r.id)}" style="font-size:0.76rem;">حذف</button>
                   </div>
                 </div>
                 <p style="font-size:0.86rem;line-height:1.7;margin:0;color:var(--text-primary);">${escapeHTML(r.details)}</p>
                 <div class="text-muted" style="font-size:0.76rem;display:flex;flex-wrap:wrap;gap:1rem;">
                   <span>مشتری: ${escapeHTML(r.customerName)}</span>
                   <span>تماس: <span class="mono">${escapeHTML(r.customerPhone)}</span></span>
                   ${r.note ? `<span>یادداشت: ${escapeHTML(r.note)}</span>` : ''}
                 </div>
               </div>`).join('')}
           </div>`
        : `<p class="text-muted" style="font-size:0.84rem;margin:0;">هنوز درخواست شخصی‌سازی ثبت نشده است. وقتی مشتری در صفحه شخصی‌سازی محصول متنی بنویسد و ثبت کند، اینجا نمایش داده می‌شود.</p>`}
    </div>`;

  const syncPreview = () => applyCustomizeBtnTokens(cfg);
  syncPreview();

  const liveDemoBtn = document.getElementById('cbtn-live-demo');
  if (liveDemoBtn && window.matchMedia?.('(hover: hover)').matches) {
    liveDemoBtn.addEventListener('pointermove', (e) => {
      const rect = liveDemoBtn.getBoundingClientRect();
      liveDemoBtn.style.setProperty('--mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
      liveDemoBtn.style.setProperty('--my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
    });
    liveDemoBtn.addEventListener('pointerleave', () => {
      liveDemoBtn.style.setProperty('--mx', '50%');
      liveDemoBtn.style.setProperty('--my', '50%');
    });
  }

  const updateInputsFromCfg = () => {
    colorFields.forEach((f) => {
      const p = document.getElementById(`cbtn-pick-${f.key}`);
      const h = document.getElementById(`cbtn-hex-${f.key}`);
      if (p) p.value = cfg[f.key];
      if (h) h.value = cfg[f.key];
    });
    const sp = document.getElementById('cbtn-speed');
    const gl = document.getElementById('cbtn-glow');
    if (sp) sp.value = cfg.speed;
    if (gl) gl.value = cfg.glowIntensity;
    document.getElementById('cbtn-speed-val').textContent = `${cfg.speed} ثانیه`;
    document.getElementById('cbtn-glow-val').textContent = `${toPersianDigits(Math.round(cfg.glowIntensity * 100))}٪`;
    syncPreview();
  };

  el.querySelectorAll('[data-cbtn-key]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.cbtnKey;
      cfg[key] = inp.value;
      const hexInp = document.getElementById(`cbtn-hex-${key}`);
      if (hexInp) hexInp.value = inp.value;
      syncPreview();
    });
  });

  el.querySelectorAll('[data-cbtn-hex]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const val = inp.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        const key = inp.dataset.cbtnHex;
        cfg[key] = val;
        const pick = document.getElementById(`cbtn-pick-${key}`);
        if (pick) pick.value = val;
        syncPreview();
      }
    });
  });

  document.getElementById('cbtn-speed')?.addEventListener('input', (e) => {
    cfg.speed = Number(e.target.value);
    document.getElementById('cbtn-speed-val').textContent = `${cfg.speed} ثانیه`;
    syncPreview();
  });

  document.getElementById('cbtn-glow')?.addEventListener('input', (e) => {
    cfg.glowIntensity = Number(e.target.value);
    document.getElementById('cbtn-glow-val').textContent = `${toPersianDigits(Math.round(cfg.glowIntensity * 100))}٪`;
    syncPreview();
  });

  el.querySelectorAll('[data-cbtn-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = CUSTOMIZE_BTN_PRESETS[Number(btn.dataset.cbtnPreset)];
      if (!preset) return;
      cfg = {
        ...cfg,
        color1: preset.color1,
        color2: preset.color2,
        color3: preset.color3,
        bgColor: preset.bgColor,
        textColor: preset.textColor
      };
      updateInputsFromCfg();
      showToast(`پالت «${preset.name}» روی پیش‌نمایش اعمال شد.`, 'info');
    });
  });

  document.getElementById('cbtn-save-btn')?.addEventListener('click', () => {
    Store.setCustomizeBtnConfig(cfg);
    applyCustomizeBtnTokens(cfg);
    showToast('رنگ‌ها و افکت دکمه شخصی‌سازی ذخیره شد و در همه صفحات محصول اعمال می‌شود.', 'success');
  });

  document.getElementById('cbtn-reset-btn')?.addEventListener('click', () => {
    cfg = { ...DEFAULT_CUSTOMIZE_BTN_CONFIG };
    Store.setCustomizeBtnConfig(cfg);
    updateInputsFromCfg();
    showToast('دکمه شخصی‌سازی به رنگ‌های پیش‌فرض بازگشت.', 'info');
  });

  el.querySelectorAll('[data-del-creq]').forEach((b) => {
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await Api.delete(`/admin/custom-requests/${encodeURIComponent(b.dataset.delCreq)}`);
        Store.deleteCustomRequest(b.dataset.delCreq);
        showToast('درخواست از پایگاه داده حذف شد.', 'info');
        renderCustomizeBtnSection(el);
      } catch (error) {
        showToast(error.message || 'حذف درخواست انجام نشد.', 'error');
        b.disabled = false;
      }
    });
  });
}

function renderTrustModalSection(el) {
  let cfg = Store.getTrustModalConfig();
  const iconOptions = [
    { key: 'shield', label: 'سپر (اینماد / اعتماد)' },
    { key: 'instagram', label: 'اینستاگرام' },
    { key: 'box', label: 'بسته‌بندی / جعبه' },
    { key: 'check', label: 'تایید / کیفیت' },
    { key: 'phone', label: 'تماس / پشتیبانی' },
    { key: 'lock', label: 'قفل / پرداخت امن' },
    { key: 'truck', label: 'ارسال / حمل‌ونقل' },
    { key: 'sparkles', label: 'ویژه / اختصاصی' }
  ];

  const syncFromDOM = () => {
    cfg.triggerText = document.getElementById('tm-trigger')?.value.trim() || 'خرید مطمئن از دِناوند';
    cfg.modalTitle = document.getElementById('tm-title')?.value.trim() || 'خرید مطمئن از دِناوند';
    cfg.modalSubtitle = document.getElementById('tm-subtitle')?.value.trim() || '';
    cfg.items = cfg.items.map((it, idx) => ({
      ...it,
      enabled: Boolean(document.getElementById(`tm-enabled-${idx}`)?.checked),
      title: document.getElementById(`tm-title-${idx}`)?.value.trim() || '',
      description: document.getElementById(`tm-desc-${idx}`)?.value.trim() || '',
      icon: document.getElementById(`tm-icon-${idx}`)?.value || it.icon || 'shield',
      linkLabel: document.getElementById(`tm-link-label-${idx}`)?.value.trim() || '',
      linkUrl: document.getElementById(`tm-link-url-${idx}`)?.value.trim() || '',
      badgeImageUrl: document.getElementById(`tm-badge-url-${idx}`)?.value.trim() || ''
    }));
  };

  el.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;margin-bottom:1rem;">
        <div>
          <h3 style="font-size:1.05rem;margin-bottom:0.3rem;">مدیریت پنجره «خرید مطمئن از دِناوند» و نماد اینماد</h3>
          <p class="text-muted" style="font-size:0.84rem;margin:0;">
            متن لینک صفحه محصول، عنوان پنجره و هر ۶ بخش داخل آن (شامل نماد اعتماد الکترونیکی و صفحه اینستاگرام) را به‌صورت کامل ویرایش کنید.
          </p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="tm-preview-btn">${ICONS.eye} پیش‌نمایش پنجره</button>
      </div>

      <div class="form-grid">
        <div class="field">
          <label for="tm-trigger">متن گزینه در صفحه محصول</label>
          <input id="tm-trigger" class="input" value="${escapeHTML(cfg.triggerText || 'خرید مطمئن از دِناوند')}" />
        </div>
        <div class="field">
          <label for="tm-title">عنوان بالای پنجره</label>
          <input id="tm-title" class="input" value="${escapeHTML(cfg.modalTitle || 'خرید مطمئن از دِناوند')}" />
        </div>
        <div class="field span-2">
          <label for="tm-subtitle">توضیح کوتاه بالای پنجره</label>
          <input id="tm-subtitle" class="input" value="${escapeHTML(cfg.modalSubtitle || '')}" />
        </div>
      </div>
    </div>

    <div class="tm-admin-grid">
      ${cfg.items.map((it, idx) => {
        const isEnamad = it.id === 'trust-enamad';
        const isInsta = it.id === 'trust-instagram';
        const safeThumb = sanitizeSafeImgSrc(it.badgeImageUrl);
        return `
          <div class="tm-admin-card ${isEnamad ? 'tm-admin-card--featured' : ''}">
            <div class="tm-admin-card-head">
              <strong style="font-size:0.9rem;color:var(--text-heading);">بخش ${toPersianDigits(idx + 1)}${isEnamad ? ' · نماد الکترونیکی (اینماد)' : isInsta ? ' · صفحه اینستاگرام' : ''}</strong>
              <label class="check-label" style="font-size:0.78rem;">
                <input type="checkbox" id="tm-enabled-${idx}" ${it.enabled !== false ? 'checked' : ''} />
                <span>نمایش</span>
              </label>
            </div>

            <div class="field">
              <label for="tm-title-${idx}">عنوان بخش</label>
              <input id="tm-title-${idx}" class="input" value="${escapeHTML(it.title)}" />
            </div>

            <div class="field">
              <label for="tm-desc-${idx}">توضیحات</label>
              <textarea id="tm-desc-${idx}" class="textarea" rows="3" style="min-height:74px;">${escapeHTML(it.description)}</textarea>
            </div>

            <div class="field">
              <label for="tm-icon-${idx}">آیکون نمایشی</label>
              <select id="tm-icon-${idx}" class="select">
                ${iconOptions.map((opt) => `<option value="${opt.key}" ${it.icon === opt.key ? 'selected' : ''}>${escapeHTML(opt.label)}</option>`).join('')}
              </select>
            </div>

            <div class="form-grid" style="gap:0.6rem;">
              <div class="field">
                <label for="tm-link-label-${idx}">متن لینک / دکمه (اختیاری)</label>
                <input id="tm-link-label-${idx}" class="input" value="${escapeHTML(it.linkLabel || '')}" placeholder="${isEnamad ? 'مشاهده در سایت اینماد' : isInsta ? 'مشاهده صفحه اینستاگرام' : 'اختیاری'}" />
              </div>
              <div class="field">
                <label for="tm-link-url-${idx}">${isEnamad ? 'لینک تاییدیه اینماد' : isInsta ? 'لینک صفحه اینستاگرام' : 'لینک مقصد (اختیاری)'}</label>
                <input id="tm-link-url-${idx}" class="input mono" value="${escapeHTML(it.linkUrl || '')}" placeholder="${isEnamad ? 'https://trustseal.enamad.ir/...' : isInsta ? 'https://instagram.com/...' : 'https://... یا /pages/...'}" />
              </div>
            </div>

            <div class="field">
              <label for="tm-badge-url-${idx}">${isEnamad ? 'تصویر نماد اینماد (آپلود یا لینک)' : 'تصویر / لوگوی اختصاصی (اختیاری)'}</label>
              <div class="tm-badge-upload-row">
                <div id="tm-thumb-wrap-${idx}" style="display:flex;align-items:center;">
                  ${safeThumb ? `<img src="${escapeHTML(safeThumb)}" alt="" class="tm-badge-thumb" referrerpolicy="no-referrer" />` : ''}
                </div>
                <input id="tm-badge-url-${idx}" class="input mono" style="flex:1;min-width:140px;" value="${escapeHTML(it.badgeImageUrl || '')}" placeholder="لینک تصویر یا دکمه آپلود..." />
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  آپلود عکس
                  <input type="file" accept="image/*" class="sr-only" data-tm-upload="${idx}" />
                </label>
                <button type="button" class="btn btn-ghost btn-sm text-error" data-tm-clear-img="${idx}">حذف عکس</button>
              </div>
            </div>
          </div>`;
      }).join('')}
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
      <button type="button" class="btn btn-primary" id="tm-save-btn">${ICONS.check} ذخیره همه ۶ بخش</button>
      <button type="button" class="btn btn-outline" id="tm-reset-btn">بازگشت به پیش‌فرض</button>
    </div>`;

  el.querySelectorAll('[data-tm-upload]').forEach((input) => {
    input.addEventListener('change', async () => {
      const idx = Number(input.dataset.tmUpload);
      const file = input.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFile(file, 360, 0.88);
        const urlInp = document.getElementById(`tm-badge-url-${idx}`);
        const wrap = document.getElementById(`tm-thumb-wrap-${idx}`);
        if (urlInp) urlInp.value = dataUrl;
        if (wrap) wrap.innerHTML = `<img src="${escapeHTML(dataUrl)}" alt="" class="tm-badge-thumb" />`;
        showToast('تصویر نماد بارگذاری شد؛ برای اعمال نهایی ذخیره کنید.', 'info');
      } catch {
        showToast('بارگذاری تصویر ناموفق بود.', 'error');
      }
    });
  });

  el.querySelectorAll('[data-tm-clear-img]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.tmClearImg);
      const urlInp = document.getElementById(`tm-badge-url-${idx}`);
      const wrap = document.getElementById(`tm-thumb-wrap-${idx}`);
      if (urlInp) urlInp.value = '';
      if (wrap) wrap.innerHTML = '';
    });
  });

  document.getElementById('tm-preview-btn')?.addEventListener('click', () => {
    syncFromDOM();
    openAdminModal(renderTrustModalHTML(cfg, ICONS));
  });

  document.getElementById('tm-save-btn')?.addEventListener('click', () => {
    syncFromDOM();
    Store.setTrustModalConfig(cfg);
    showToast('تنظیمات پنجره خرید مطمئن، اینماد و همه ۶ بخش ذخیره شد.', 'success');
  });

  document.getElementById('tm-reset-btn')?.addEventListener('click', () => {
    cfg = structuredClone(DEFAULT_TRUST_MODAL_CONFIG);
    Store.setTrustModalConfig(cfg);
    showToast('بخش‌های خرید مطمئن به حالت پیش‌فرض بازگشتند.', 'info');
    renderTrustModalSection(el);
  });
}

document.addEventListener('DOMContentLoaded', mountAdmin);
