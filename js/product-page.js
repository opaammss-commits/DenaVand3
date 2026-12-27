/**
 * DENAVAND — Product Detail Page (PDP) Controller
 * Gallery, image zoom, fullscreen lightbox, variations, personalization, related & recently viewed.
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import {
  escapeHTML,
  sanitizeSafeImgSrc,
  isValidHex,
  formatToman,
  getParam,
  toPersianDigits,
  calcDiscountPercent,
  getProductLeadDays,
  getEstimatedShippingDate,
  renderProductArtSVG,
  renderMedia,
  renderTrustModalHTML
} from './utils.js';
import { addToCart } from './cart.js';
import { toggleWishlist, isWishlisted } from './wishlist.js';
import { getCategoryName, renderProductCardHTML } from './products.js';
import { initMasonry } from './masonry.js';
import { evaluateProductDiscount } from './discount-engine.js';
import {
  applyPageSeo,
  buildBreadcrumbSchema,
  buildProductSchema,
  formatRobotsDirective
} from './seo-engine.js';

export function initProductDetailPage() {
  const root = document.getElementById('pdp-root');
  if (!root) return;

  const products = Store.getProducts();
  const id = getParam('id');
  const product = products.find((p) => p.id === id) || products[0];
  if (!product) return;

  const globalSeo = Store.getSeoSettings();
  const catName = getCategoryName(product.category);
  const pSeo = product.seo || {};
  applyPageSeo({
    globalSeo,
    title: pSeo.seoTitle || `${product.title} | دِناوند`,
    description: pSeo.metaDescription || product.description || globalSeo.defaultMetaDescription,
    keywords: pSeo.focusKeyword || '',
    canonicalUrl: pSeo.canonicalUrl || `/pages/product.html?id=${encodeURIComponent(product.id)}`,
    robots: formatRobotsDirective(pSeo.robotsIndex, pSeo.robotsFollow),
    ogType: 'product',
    ogTitle: pSeo.ogTitle || pSeo.seoTitle || product.title,
    ogDescription: pSeo.ogDescription || pSeo.metaDescription || product.description,
    ogImage: pSeo.ogImage || product.image || globalSeo.defaultOgImage,
    jsonLd: [
      buildProductSchema(globalSeo, product, catName),
      buildBreadcrumbSchema(globalSeo, [
        { name: 'صفحه اصلی', url: '/' },
        { name: 'فروشگاه', url: '/pages/shop.html' },
        { name: catName, url: `/pages/category.html?cat=${encodeURIComponent(product.category)}` },
        { name: product.title, url: `/pages/product.html?id=${encodeURIComponent(product.id)}` }
      ])
    ]
  });
  Store.addRecentlyViewed(product.id);

  const gallery = product.gallery?.length
    ? product.gallery
    : [product.image ? { type: 'image', src: product.image, alt: product.title } : { type: 'art', preset: product.artPreset || 'column-study', alt: product.title }];

  let activeSlide = 0;
  let selectedColor = product.colors?.[0]?.name || 'استاندارد';
  let selectedSize = product.sizes?.[0] || 'استاندارد';
  let qty = 1;

  const getSizePrice = (sz) => {
    const custom = Number(product.sizePrices?.[sz]);
    return (Number.isFinite(custom) && custom > 0) ? custom : product.price;
  };

  const renderPriceRowInner = (priceVal) => {
    const autoDisc = evaluateProductDiscount(product, priceVal, {
      campaigns: Store.getDiscountCampaigns(),
      settings: Store.getDiscountSettings(),
      usageLog: Store.getDiscountUsageLog()
    });
    const finalVal = autoDisc.hasDiscount ? autoDisc.finalPrice : priceVal;
    const oldVal = autoDisc.hasDiscount
      ? (autoDisc.originalPrice > finalVal ? autoDisc.originalPrice : null)
      : (product.oldPrice && product.oldPrice > priceVal ? product.oldPrice : null);
    const pct = autoDisc.hasDiscount ? autoDisc.percent : (oldVal ? calcDiscountPercent(priceVal, oldVal) : 0);
    return `
      <span class="pdp-price tabular" id="pdp-price-val">${formatToman(finalVal)}</span>
      ${oldVal ? `<span class="pdp-old-price tabular">${formatToman(oldVal)}</span>` : ''}
      ${pct > 0 ? `<span class="status-text status-text--error">${toPersianDigits(pct)}٪ تخفیف</span>` : ''}
      ${autoDisc.campaign ? `<span class="pdp-campaign-note">${escapeHTML(autoDisc.campaign.title)}</span>` : ''}`;
  };

  const wished = isWishlisted(product.id);
  const trustCfg = Store.getTrustModalConfig();

  function renderSlide(slide) {
    const safeSrc = sanitizeSafeImgSrc(slide?.src);
    if (slide?.type === 'image' && safeSrc) {
      const resolvedAlt = Store.getResolvedImageAlt(slide.src, slide.alt || product.seo?.imageAlt || product.title);
      return `<img src="${escapeHTML(safeSrc)}" alt="${escapeHTML(resolvedAlt)}" referrerpolicy="no-referrer" />`;
    }
    return renderProductArtSVG(slide.preset || 'column-study', slide.alt || product.title);
  }

  const related = products.filter((p) => p.id !== product.id && p.category === product.category).slice(0, 4);
  const recentIds = Store.getRecentlyViewed().filter((x) => x !== product.id).slice(0, 4);
  const recentProducts = recentIds.map((rid) => products.find((p) => p.id === rid)).filter(Boolean);

  root.innerHTML = `
    <div class="breadcrumb" style="margin-bottom:1.5rem;">
      <a href="/index.html">صفحه اصلی</a>
      <span aria-hidden="true">/</span>
      <a href="/pages/shop.html">فروشگاه</a>
      <span aria-hidden="true">/</span>
      <a href="/pages/category.html?cat=${encodeURIComponent(product.category)}">${escapeHTML(getCategoryName(product.category))}</a>
      <span aria-hidden="true">/</span>
      <span class="text-primary">${escapeHTML(product.title)}</span>
    </div>

    <div class="pdp-grid">
      <div class="pdp-gallery">
        <div class="pdp-main-img" id="pdp-main-img" title="برای بزرگ‌نمایی کلیک کنید">
          ${renderSlide(gallery[0])}
          <button type="button" class="overlay-icon-btn" id="pdp-lightbox-btn" style="position:absolute;bottom:14px;left:14px;" aria-label="نمایش تمام‌صفحه">${ICONS.expand}</button>
        </div>
        ${gallery.length > 1 ? `
          <div class="pdp-thumbs">
            ${gallery.map((s, idx) => `
              <button type="button" class="pdp-thumb ${idx === 0 ? 'active' : ''}" data-pdp-thumb="${idx}" aria-label="تصویر ${toPersianDigits(idx + 1)}">
                ${renderSlide(s)}
              </button>`).join('')}
          </div>` : ''}
      </div>

      <div class="pdp-info">
        <div class="pdp-code mono">${escapeHTML(product.code)}</div>
        <h1 class="pdp-title">${escapeHTML(product.title)}</h1>
        <div class="product-meta" style="margin-bottom:1.25rem;">
          <span>${escapeHTML(getCategoryName(product.category))}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHTML(product.productType)}</span>
          <span aria-hidden="true">·</span>
          <span class="${product.available ? 'text-success' : 'text-error'}">${product.available ? `موجود (${toPersianDigits(product.stock)} عدد)` : 'ناموجود'}</span>
        </div>

        <div class="pdp-price-row" id="pdp-price-row">
          ${renderPriceRowInner(getSizePrice(selectedSize))}
        </div>

        <p style="font-size:0.93rem;line-height:1.82;margin-bottom:1.5rem;">${escapeHTML(product.description)}</p>

        ${product.colors?.length ? `
          <div class="option-group">
            <div class="option-label"><span>رنگ و پرداخت: <strong id="pdp-color-val">${escapeHTML(selectedColor)}</strong></span></div>
            <div class="swatch-row">
              ${product.colors.map((c, i) => `
                <button type="button" class="swatch-btn ${i === 0 ? 'active' : ''}" data-pdp-color="${escapeHTML(c.name)}">
                  <span class="swatch-color" style="background:${isValidHex(c.hex) ? c.hex : '#c6a46c'}"></span>
                  ${escapeHTML(c.name)}
                </button>`).join('')}
            </div>
          </div>` : ''}

        ${product.sizes?.length ? `
          <div class="option-group">
            <div class="option-label"><span>ابعاد / سایز: <strong id="pdp-size-val">${escapeHTML(selectedSize)}</strong></span></div>
            <div class="swatch-row">
              ${product.sizes.map((s, i) => {
                const match = String(s).match(/^(.+?)\s*\(([^)]+)\)\s*$/);
                return `
                  <button type="button" class="swatch-btn ${i === 0 ? 'active' : ''}" data-pdp-size="${escapeHTML(s)}">
                    ${match
                      ? `<strong>${escapeHTML(match[1].trim())}</strong><span class="swatch-dim">${escapeHTML(match[2].trim())}</span>`
                      : escapeHTML(s)}
                  </button>`;
              }).join('')}
            </div>
          </div>` : ''}

        ${product.customizable ? `
          <div class="custom-panel">
            <div class="field">
              <label for="pdp-custom-text">متن حکاکی اختصاصی (اختیاری)</label>
              <input type="text" id="pdp-custom-text" class="input" maxlength="40" placeholder="مثلاً: نام، تاریخ یا عبارت کوتاه..." />
              <span class="text-muted" style="font-size:0.72rem;">پیش از اجرای نهایی، تناسب حکاکی با ابعاد محصول بررسی خواهد شد.</span>
            </div>
          </div>` : ''}

        <div class="pdp-bulk-row">
          <a href="/pages/customize.html?id=${encodeURIComponent(product.id)}&type=bulk" class="btn btn-outline pdp-bulk-btn" id="pdp-bulk-btn">
            ${ICONS.box}
            <span>سفارش در تعداد بالا ( اختصاصی )</span>
          </a>
        </div>

        <div class="pdp-actions-row">
          <div class="qty-control" aria-label="تعداد">
            <button type="button" id="pdp-qty-dec" aria-label="کاهش">${ICONS.minus}</button>
            <span id="pdp-qty-val">${toPersianDigits(qty)}</span>
            <button type="button" id="pdp-qty-inc" aria-label="افزایش">${ICONS.plus}</button>
          </div>
          <button type="button" class="btn btn-primary btn-lg" id="pdp-add-btn" ${!product.available ? 'disabled' : ''}>
            ${product.available ? 'افزودن به سبد خرید' : 'فعلاً ناموجود'}
          </button>
          <a href="/pages/customize.html?id=${encodeURIComponent(product.id)}" class="btn-customize" id="pdp-customize-btn">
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
          </a>
        </div>

        <div class="pdp-secondary-actions" style="align-items:center;justify-content:space-between;">
          <button type="button" class="btn btn-ghost btn-sm" id="pdp-wish-btn" aria-pressed="${wished}" style="color:${wished ? 'var(--brand-primary)' : 'var(--text-secondary)'};">
            <span class="pdp-wish-icon" aria-hidden="true">${wished ? ICONS.heartFilled : ICONS.heart}</span>
            <span>${wished ? 'در علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی'}</span>
          </button>
          <button type="button" class="pdp-trust-trigger" id="pdp-trust-btn">
            ${ICONS.shield}
            <span>${escapeHTML(trustCfg.triggerText || 'خرید مطمئن از دِناوند')}</span>
          </button>
        </div>

        ${product.available ? (() => {
          const leadDays = getProductLeadDays(product);
          return `
            <div class="pdp-shipping-estimate" id="pdp-shipping-estimate">
              <span class="pdp-shipping-estimate-icon" aria-hidden="true">${ICONS.truck}</span>
              ${leadDays === 0
                ? `<span><strong>آماده به ارسال</strong> — این محصول موجود و آماده ارسال فوری از کارگاه دِناوند است.</span>`
                : `<span>اگر امروز سفارش دهید، <strong>${escapeHTML(getEstimatedShippingDate(leadDays))}</strong> ارسال می‌شود.</span>`}
            </div>`;
        })() : ''}

        <div class="notice-bar" style="margin-bottom:1.5rem;">
          ${escapeHTML(product.shippingNote || 'ارسال ایمن به سراسر ایران با بسته‌بندی محافظ اختصاصی.')}
        </div>

        <table class="specs-table" aria-label="مشخصات فنی محصول">
          <tbody>
            <tr><th>متریال</th><td>${escapeHTML(product.materialLabel)}</td></tr>
            <tr><th>ابعاد</th><td>${escapeHTML(product.dimensions)}</td></tr>
            <tr><th>وزن تقریبی</th><td>${escapeHTML(product.weight)}</td></tr>
            <tr><th>کد اثر</th><td class="mono">${escapeHTML(product.code)}</td></tr>
            <tr><th>شخصی‌سازی</th><td>${product.customizable ? 'دارای قابلیت حکاکی اختصاصی' : 'تولید استاندارد کارگاه'}</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    ${related.length ? `
      <section class="section-tight" style="margin-top:3rem;border-top:1px solid var(--divider-color);">
        <div class="section-header">
          <h2 class="section-title">محصولات مرتبط</h2>
          <a href="/pages/category.html?cat=${encodeURIComponent(product.category)}" class="section-link">مشاهده همه ${ICONS.arrowLeft}</a>
        </div>
        <div class="masonry-grid" id="pdp-related-grid">
          ${related.map((p) => renderProductCardHTML(p, { masonry: true })).join('')}
        </div>
      </section>` : ''}

    ${recentProducts.length ? `
      <section class="section-tight" style="border-top:1px solid var(--divider-color);">
        <div class="section-header">
          <h2 class="section-title">بازدیدهای اخیر شما</h2>
        </div>
        <div class="masonry-grid" id="pdp-recent-grid">
          ${recentProducts.map((p) => renderProductCardHTML(p, { masonry: true })).join('')}
        </div>
      </section>` : ''}

    <div class="lightbox" id="pdp-lightbox" role="dialog" aria-modal="true" aria-label="نمایش بزرگ تصویر">
      <button type="button" class="modal-close" id="pdp-lightbox-close" aria-label="بستن">${ICONS.close}</button>
      <div class="lightbox-content" id="pdp-lightbox-content"></div>
    </div>

    <div class="modal" id="pdp-trust-modal" role="dialog" aria-modal="true" aria-label="${escapeHTML(trustCfg.modalTitle || 'خرید مطمئن از دِناوند')}" aria-hidden="true">
      <div class="modal-dialog modal-dialog--trust">
        <button type="button" class="modal-close" id="pdp-trust-close" aria-label="بستن">${ICONS.close}</button>
        ${renderTrustModalHTML(trustCfg, ICONS)}
      </div>
    </div>`;

  const mainImg = document.getElementById('pdp-main-img');
  const lightbox = document.getElementById('pdp-lightbox');
  const lbContent = document.getElementById('pdp-lightbox-content');

  // Subtle hover zoom on desktop pointers only
  const canHover = window.matchMedia?.('(hover: hover)').matches;
  if (canHover) {
    mainImg?.addEventListener('mousemove', (e) => {
      const media = mainImg.querySelector('img');
      if (!media) return;
      const rect = mainImg.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      media.style.transformOrigin = `${x}% ${y}%`;
      media.style.transform = 'scale(1.55)';
    });
    mainImg?.addEventListener('mouseleave', () => {
      const media = mainImg.querySelector('img');
      if (media) media.style.transform = 'scale(1)';
    });
  }

  function openLightbox() {
    lbContent.innerHTML = renderSlide(gallery[activeSlide]);
    lightbox.classList.add('open');
  }
  document.getElementById('pdp-lightbox-btn')?.addEventListener('click', (e) => { e.stopPropagation(); openLightbox(); });
  mainImg?.addEventListener('click', openLightbox);
  document.getElementById('pdp-lightbox-close')?.addEventListener('click', () => lightbox.classList.remove('open'));
  lightbox?.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.classList.remove('open'); });

  root.querySelectorAll('[data-pdp-thumb]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSlide = Number(btn.dataset.pdpThumb);
      root.querySelectorAll('[data-pdp-thumb]').forEach((t, i) => t.classList.toggle('active', i === activeSlide));
      const existingBtn = mainImg.querySelector('#pdp-lightbox-btn');
      mainImg.innerHTML = renderSlide(gallery[activeSlide]);
      if (existingBtn) mainImg.appendChild(existingBtn);
    });
  });

  root.querySelectorAll('[data-pdp-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedColor = btn.dataset.pdpColor;
      root.querySelectorAll('[data-pdp-color]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('pdp-color-val').textContent = selectedColor;
    });
  });

  root.querySelectorAll('[data-pdp-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSize = btn.dataset.pdpSize;
      root.querySelectorAll('[data-pdp-size]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const szVal = document.getElementById('pdp-size-val');
      if (szVal) szVal.textContent = selectedSize;
      const priceRow = document.getElementById('pdp-price-row');
      if (priceRow) priceRow.innerHTML = renderPriceRowInner(getSizePrice(selectedSize));
    });
  });

  document.getElementById('pdp-qty-inc')?.addEventListener('click', () => {
    qty = Math.min(product.stock || 20, qty + 1);
    document.getElementById('pdp-qty-val').textContent = toPersianDigits(qty);
  });

  document.getElementById('pdp-qty-dec')?.addEventListener('click', () => {
    qty = Math.max(1, qty - 1);
    document.getElementById('pdp-qty-val').textContent = toPersianDigits(qty);
  });

  document.getElementById('pdp-add-btn')?.addEventListener('click', () => {
    const customText = document.getElementById('pdp-custom-text')?.value || '';
    const added = addToCart(product, { color: selectedColor, size: selectedSize, qty, customText });
    if (added) {
      document.getElementById('cart-drawer')?.classList.add('open');
      document.getElementById('cart-drawer')?.setAttribute('aria-hidden', 'false');
      document.getElementById('site-backdrop')?.classList.add('open');
    }
  });

  document.getElementById('pdp-wish-btn')?.addEventListener('click', (e) => {
    const now = toggleWishlist(product.id);
    const btn = e.currentTarget;
    btn.style.color = now ? 'var(--brand-primary)' : 'var(--text-secondary)';
    btn.setAttribute('aria-pressed', now ? 'true' : 'false');
    const iconWrap = btn.querySelector('.pdp-wish-icon');
    if (iconWrap) {
      iconWrap.innerHTML = now ? ICONS.heartFilled : ICONS.heart;
      iconWrap.classList.remove('is-popping');
      void iconWrap.offsetWidth;
      iconWrap.classList.add('is-popping');
    }
    const labelEl = btn.querySelector('span:not(.pdp-wish-icon)');
    if (labelEl) labelEl.textContent = now ? 'در علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی';
  });

  const customizeBtn = document.getElementById('pdp-customize-btn');
  if (customizeBtn && canHover) {
    customizeBtn.addEventListener('pointermove', (e) => {
      const rect = customizeBtn.getBoundingClientRect();
      customizeBtn.style.setProperty('--mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
      customizeBtn.style.setProperty('--my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
    });
    customizeBtn.addEventListener('pointerleave', () => {
      customizeBtn.style.setProperty('--mx', '50%');
      customizeBtn.style.setProperty('--my', '50%');
    });
  }

  const trustModal = document.getElementById('pdp-trust-modal');
  const openTrustModal = () => {
    trustModal?.classList.add('open');
    trustModal?.setAttribute('aria-hidden', 'false');
    document.getElementById('site-backdrop')?.classList.add('open');
  };
  const closeTrustModal = () => {
    trustModal?.classList.remove('open');
    trustModal?.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.drawer.open, .search-overlay.open, .modal.open')) {
      document.getElementById('site-backdrop')?.classList.remove('open');
    }
  };
  document.getElementById('pdp-trust-btn')?.addEventListener('click', openTrustModal);
  document.getElementById('pdp-trust-close')?.addEventListener('click', closeTrustModal);
  trustModal?.addEventListener('click', (e) => { if (e.target === trustModal) closeTrustModal(); });
  document.getElementById('site-backdrop')?.addEventListener('click', closeTrustModal);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTrustModal(); });

  initMasonry(document.getElementById('pdp-related-grid'));
  initMasonry(document.getElementById('pdp-recent-grid'));
}
