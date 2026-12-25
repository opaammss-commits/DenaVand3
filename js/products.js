/**
 * DENAVAND — Product Card Renderer, Quick View Modal & Card Interactions
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import {
  formatToman,
  escapeHTML,
  toPersianDigits,
  calcDiscountPercent,
  renderMedia
} from './utils.js';
import { addToCart } from './cart.js';
import { toggleWishlist, isWishlisted, syncWishlistUI } from './wishlist.js';
import { evaluateProductDiscount } from './discount-engine.js';

export function getCategoryName(categoryId) {
  const cat = Store.getCategories().find((c) => c.id === categoryId || c.slug === categoryId);
  return cat ? cat.name : 'دکوراتیو';
}

export function renderProductCardHTML(product, { masonry = true } = {}) {
  const autoDisc = evaluateProductDiscount(product, product.price, {
    campaigns: Store.getDiscountCampaigns(),
    settings: Store.getDiscountSettings(),
    usageLog: Store.getDiscountUsageLog()
  });
  const displayPrice = autoDisc.hasDiscount ? autoDisc.finalPrice : product.price;
  const displayOldPrice = autoDisc.hasDiscount ? autoDisc.originalPrice : product.oldPrice;
  const discount = autoDisc.hasDiscount ? autoDisc.percent : calcDiscountPercent(product.price, product.oldPrice);
  const wished = isWishlisted(product.id);
  const ratioClass = masonry ? (product.masonryRatio || 'ratio-portrait') : 'ratio-square';

  const marker = !product.available
    ? `<span class="product-marker product-marker--out">ناموجود</span>`
    : discount > 0
      ? `<span class="product-marker product-marker--discount">${toPersianDigits(discount)}٪ تخفیف</span>`
      : '';

  const inner = `
    <article class="product-card" data-product-id="${escapeHTML(product.id)}">
      <div class="product-media ${ratioClass}">
        ${marker}
        <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" aria-label="${escapeHTML(product.title)}">
          ${renderMedia(product, Store.getResolvedImageAlt(product.image, product.seo?.imageAlt || product.title))}
        </a>
        <div class="product-overlay">
          <div class="overlay-top-actions">
            <button type="button" class="overlay-icon-btn ${wished ? 'active' : ''}" data-wish-btn="${escapeHTML(product.id)}" aria-label="افزودن به علاقه‌مندی" aria-pressed="${wished}">
              ${ICONS.heart}
            </button>
          </div>
        </div>
      </div>

      <div class="product-body">
        <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" class="product-title">${escapeHTML(product.title)}</a>

        <div class="product-footer">
          <div class="price-block">
            ${displayOldPrice && displayOldPrice > displayPrice ? `<span class="price-old tabular">${formatToman(displayOldPrice)}</span>` : ''}
            <span class="price-current tabular">${formatToman(displayPrice)}</span>
          </div>
          <button type="button" class="card-wish-btn ${wished ? 'active' : ''}" data-wish-btn="${escapeHTML(product.id)}" aria-label="علاقه‌مندی">
            ${ICONS.heart}
          </button>
        </div>
      </div>
    </article>`;

  return masonry ? `<div class="masonry-item">${inner}</div>` : inner;
}

export function bindProductCardActions(root = document) {
  if (root.__dnvBound) return;
  root.__dnvBound = true;

  root.addEventListener('click', (e) => {
    const wishBtn = e.target.closest('[data-wish-btn]');
    if (wishBtn) {
      e.preventDefault();
      toggleWishlist(wishBtn.dataset.wishBtn);
      return;
    }

    // Navigate to dedicated product page when clicking anywhere else on a product card
    const card = e.target.closest('.product-card[data-product-id]');
    if (card && !e.target.closest('button, a, input, select, textarea')) {
      const pid = card.dataset.productId;
      if (pid) {
        window.location.href = `/pages/product.html?id=${encodeURIComponent(pid)}`;
      }
    }
  });
}

export function openQuickView(productId) {
  const modal = document.getElementById('quickview-modal');
  const content = document.getElementById('quickview-content');
  const backdrop = document.getElementById('site-backdrop');
  if (!modal || !content) return;

  const product = Store.getProducts().find((p) => p.id === productId);
  if (!product) return;

  let selectedColor = product.colors?.[0]?.name || 'استاندارد';
  let selectedSize = product.sizes?.[0] || 'استاندارد';

  content.innerHTML = `
    <div class="quickview-grid">
      <div class="quickview-media">
        ${renderMedia(product, product.title)}
      </div>
      <div class="quickview-body">
        <div>
          <div class="pdp-code mono">${escapeHTML(product.code)}</div>
          <h3 style="font-size:1.35rem;margin-bottom:0.4rem;">${escapeHTML(product.title)}</h3>
          <div class="product-meta">
            <span>${escapeHTML(getCategoryName(product.category))}</span>
            <span aria-hidden="true">·</span>
            <span class="${product.available ? 'text-success' : 'text-error'}">${product.available ? 'موجود در کارگاه' : 'ناموجود'}</span>
          </div>
        </div>

        <div style="display:flex;align-items:baseline;gap:0.75rem;flex-wrap:wrap;">
          ${(() => {
            const qvDisc = evaluateProductDiscount(product, product.price, {
              campaigns: Store.getDiscountCampaigns(),
              settings: Store.getDiscountSettings(),
              usageLog: Store.getDiscountUsageLog()
            });
            const qvPrice = qvDisc.hasDiscount ? qvDisc.finalPrice : product.price;
            const qvOld = qvDisc.hasDiscount ? qvDisc.originalPrice : product.oldPrice;
            return `
              <span class="pdp-price tabular">${formatToman(qvPrice)}</span>
              ${qvOld && qvOld > qvPrice ? `<span class="pdp-old-price tabular">${formatToman(qvOld)}</span>` : ''}
              ${qvDisc.percent > 0 ? `<span class="status-text status-text--error">${toPersianDigits(qvDisc.percent)}٪ تخفیف</span>` : ''}`;
          })()}
        </div>

        <p style="font-size:0.88rem;line-height:1.75;">${escapeHTML(product.description)}</p>

        ${product.colors?.length ? `
          <div>
            <div class="option-label"><span>رنگ و پرداخت: <strong id="qv-color-label">${escapeHTML(selectedColor)}</strong></span></div>
            <div class="swatch-row">
              ${product.colors.map((c, idx) => `
                <button type="button" class="swatch-btn ${idx === 0 ? 'active' : ''}" data-qv-color="${escapeHTML(c.name)}">
                  <span class="swatch-color" style="background:${escapeHTML(c.hex)}"></span>
                  ${escapeHTML(c.name)}
                </button>`).join('')}
            </div>
          </div>` : ''}

        ${product.sizes?.length ? `
          <div>
            <div class="option-label"><span>ابعاد / مدل</span></div>
            <div class="swatch-row">
              ${product.sizes.map((s, idx) => `
                <button type="button" class="swatch-btn ${idx === 0 ? 'active' : ''}" data-qv-size="${escapeHTML(s)}">${escapeHTML(s)}</button>`).join('')}
            </div>
          </div>` : ''}

        <div style="display:flex;gap:0.6rem;margin-top:auto;padding-top:0.75rem;">
          <button type="button" class="btn btn-primary" style="flex:1;" id="qv-add-btn" ${!product.available ? 'disabled' : ''}>
            ${product.available ? 'افزودن به سبد خرید' : 'ناموجود'}
          </button>
          <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" class="btn btn-secondary">مشاهده کامل</a>
        </div>
      </div>
    </div>`;

  content.querySelectorAll('[data-qv-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedColor = btn.dataset.qvColor;
      content.querySelectorAll('[data-qv-color]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const lbl = content.querySelector('#qv-color-label');
      if (lbl) lbl.textContent = selectedColor;
    });
  });

  content.querySelectorAll('[data-qv-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSize = btn.dataset.qvSize;
      content.querySelectorAll('[data-qv-size]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  const addBtn = content.querySelector('#qv-add-btn');
  if (addBtn && product.available) {
    addBtn.addEventListener('click', () => {
      addToCart(product, { color: selectedColor, size: selectedSize });
      closeQuickView();
    });
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  backdrop?.classList.add('open');
  syncWishlistUI();
}

export function closeQuickView() {
  const modal = document.getElementById('quickview-modal');
  const backdrop = document.getElementById('site-backdrop');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.drawer.open, .search-overlay.open')) {
    backdrop?.classList.remove('open');
  }
}
