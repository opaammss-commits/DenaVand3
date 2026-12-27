/**
 * DENAVAND — Shopping Cart State & Slide-Over Drawer
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import { formatToman, escapeHTML, toPersianDigits, renderMedia, showToast } from './utils.js';
import { evaluateCartDiscounts } from './discount-engine.js';

export function getCartItems() {
  const saved = Store.getCart();
  if (Store.getPublicDataStatus() !== 'ready') return [];
  const products = Store.getProducts();
  const normalized = saved.map((item) => {
    const product = products.find((entry) => String(entry.id) === String(item.id));
    if (!product || product.available === false) return null;
    const qty = Math.max(1, Math.min(100, Math.trunc(Number(item.qty) || 1)));
    const color = item.color || product.colors?.[0]?.name || 'استاندارد';
    const size = item.size || product.sizes?.[0] || 'استاندارد';
    const customText = String(item.customText || '').slice(0, 120);
    const variantPrice = Number(product.sizePrices?.[size]);
    const price = Number.isSafeInteger(variantPrice) && variantPrice > 0 ? variantPrice : Number(product.price) || 0;
    return {
      variantKey: String(item.variantKey || [product.id, color, size, customText].join('|')),
      id: product.id, code: product.code || '', title: product.title, price,
      image: product.image || '', artPreset: product.artPreset || 'column-study',
      color, size, customText, qty: product.stock > 0 ? Math.min(qty, product.stock) : qty
    };
  }).filter(Boolean);
  if (JSON.stringify(saved) !== JSON.stringify(normalized)) Store.setCart(normalized);
  return normalized;
}

export function getCartCount() {
  return getCartItems().reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
}

export function getCartSubtotal() {
  return getCartItems().reduce((sum, item) => sum + item.price * item.qty, 0);
}

export function addToCart(product, options = {}) {
  if (!product || !product.available) {
    showToast('این محصول در حال حاضر ناموجود است.', 'error');
    return false;
  }
  const qty = Math.max(1, Number(options.qty) || 1);
  const color = options.color || (product.colors?.[0]?.name ?? 'استاندارد');
  const size = options.size || (product.sizes?.[0] ?? 'استاندارد');
  const customText = (options.customText || '').trim();
  const sizePrice = Number(product.sizePrices?.[size]);
  const unitPrice = (Number.isFinite(sizePrice) && sizePrice > 0) ? sizePrice : product.price;
  const variantKey = `${product.id}|${color}|${size}|${customText}`;

  const items = getCartItems();
  const existing = items.find((i) => i.variantKey === variantKey);
  if (existing) {
    existing.qty = Math.min(product.stock || 20, existing.qty + qty);
    existing.price = unitPrice;
  } else {
    items.push({
      variantKey,
      id: product.id,
      code: product.code,
      title: product.title,
      price: unitPrice,
      image: product.image || '',
      artPreset: product.artPreset || 'column-study',
      color,
      size,
      customText,
      qty
    });
  }
  Store.setCart(items);
  syncCartUI();
  showToast(`«${product.title}» به سبد خرید اضافه شد.`, 'success');
  return true;
}

export function updateCartQty(variantKey, delta) {
  const items = getCartItems();
  const item = items.find((i) => i.variantKey === variantKey);
  if (!item) return;
  item.qty += delta;
  const next = item.qty <= 0 ? items.filter((i) => i.variantKey !== variantKey) : items;
  Store.setCart(next);
  syncCartUI();
}

export function removeFromCart(variantKey) {
  Store.setCart(getCartItems().filter((i) => i.variantKey !== variantKey));
  syncCartUI();
  showToast('کالا از سبد خرید حذف شد.', 'info');
}

export function clearCart() {
  Store.setCart([]);
  syncCartUI();
}

export function syncCartUI() {
  const count = getCartCount();
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = count > 0 ? toPersianDigits(count) : '';
    el.setAttribute('data-count', String(count));
  });
  renderCartDrawerBody();
  window.dispatchEvent(new CustomEvent('denavand:cart-change', { detail: { count } }));
}

export function renderCartDrawerBody() {
  const body = document.getElementById('cart-drawer-body');
  const foot = document.getElementById('cart-drawer-footer');
  if (!body || !foot) return;

  const items = getCartItems();
  if (!items.length) {
    body.innerHTML = `
      <div class="empty-state" style="border:0;background:transparent;">
        ${ICONS.bag}
        <h3>سبد خرید شما خالی است</h3>
        <p>آثار چوبی، دیواری و هدیه‌های سفارشی دِناوند را کشف کنید.</p>
        <a href="/pages/shop.html" class="btn btn-primary btn-sm">مشاهده فروشگاه</a>
      </div>`;
    foot.innerHTML = '';
    return;
  }

  body.innerHTML = items.map((item) => `
    <div class="cart-item" data-variant-key="${escapeHTML(item.variantKey)}">
      <div class="cart-item-img">${renderMedia(item, item.title)}</div>
      <div class="cart-item-body">
        <a href="/pages/product.html?id=${encodeURIComponent(item.id)}" class="cart-item-title">${escapeHTML(item.title)}</a>
        <div class="cart-item-meta">${escapeHTML(item.color)} · ${escapeHTML(item.size)}</div>
        ${item.customText ? `<div class="cart-item-meta text-brand">حکاکی: ${escapeHTML(item.customText)}</div>` : ''}
        <div class="cart-item-actions">
          <div class="qty-control">
            <button type="button" data-cart-dec="${escapeHTML(item.variantKey)}" aria-label="کاهش تعداد">${ICONS.minus}</button>
            <span>${toPersianDigits(item.qty)}</span>
            <button type="button" data-cart-inc="${escapeHTML(item.variantKey)}" aria-label="افزایش تعداد">${ICONS.plus}</button>
          </div>
          <span class="price-current tabular">${formatToman(item.price * item.qty)}</span>
          <button type="button" class="icon-btn" data-cart-rem="${escapeHTML(item.variantKey)}" aria-label="حذف">${ICONS.trash}</button>
        </div>
      </div>
    </div>`).join('');

  const evalRes = evaluateCartDiscounts({
    items,
    products: Store.getProducts(),
    couponCodes: Store.getAppliedCoupons(),
    customer: Store.getAccount(),
    orders: Store.getOrders(),
    campaigns: Store.getDiscountCampaigns(),
    settings: Store.getDiscountSettings(),
    usageLog: Store.getDiscountUsageLog()
  });

  foot.innerHTML = `
    <div class="summary-row">
      <span>جمع کل (${toPersianDigits(getCartCount())} کالا)</span>
      <strong class="tabular">${formatToman(evalRes.rawSubtotal)}</strong>
    </div>
    ${evalRes.totalDiscount > 0 ? `
      <div class="summary-row text-success">
        <span>تخفیف اعمال‌شده</span>
        <strong class="tabular">- ${formatToman(evalRes.totalDiscount)}</strong>
      </div>
      <div class="summary-row">
        <span>جمع پس از تخفیف</span>
        <strong class="tabular text-brand">${formatToman(evalRes.finalSubtotal)}</strong>
      </div>` : ''}
    <p class="text-muted" style="font-size:0.74rem;margin-bottom:0.9rem;">هزینه ارسال در مرحله تسویه‌حساب محاسبه می‌شود.</p>
    <div style="display:flex;gap:0.6rem;">
      <a href="/pages/cart.html" class="btn btn-secondary" style="flex:1;">سبد خرید</a>
      <a href="/pages/checkout.html" class="btn btn-primary" style="flex:1;">تسویه‌حساب</a>
    </div>`;

  body.querySelectorAll('[data-cart-inc]').forEach((b) => b.addEventListener('click', () => updateCartQty(b.dataset.cartInc, 1)));
  body.querySelectorAll('[data-cart-dec]').forEach((b) => b.addEventListener('click', () => updateCartQty(b.dataset.cartDec, -1)));
  body.querySelectorAll('[data-cart-rem]').forEach((b) => b.addEventListener('click', () => removeFromCart(b.dataset.cartRem)));
}
