/**
 * DENAVAND — Full Cart Page Controller
 * Uses authoritative discount engine with persistent applied coupons,
 * stacking rules, line-level discount breakdown, and clear Persian feedback.
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import { escapeHTML, formatToman, renderMedia, showToast, toPersianDigits } from './utils.js';
import { getCartItems, updateCartQty, removeFromCart } from './cart.js';
import { evaluateCartDiscounts, normalizeCode, validateSingleCoupon } from './discount-engine.js';

export function initCartPage() {
  const root = document.getElementById('cart-page-root');
  if (!root) return;

  let feedback = null; // { type: 'success' | 'error' | 'info', text: string }

  function getEvalContext(items, codes) {
    return {
      items,
      products: Store.getProducts(),
      couponCodes: codes,
      customer: Store.getAccount(),
      orders: Store.getOrders(),
      campaigns: Store.getDiscountCampaigns(),
      settings: Store.getDiscountSettings(),
      usageLog: Store.getDiscountUsageLog()
    };
  }

  function render() {
    const items = getCartItems();
    const settings = Store.getSettings();

    if (!items.length) {
      root.innerHTML = `
        <div class="empty-state">
          ${ICONS.bag}
          <h3>سبد خرید شما در حال حاضر خالی است</h3>
          <p>می‌توانید از میان دیوارکوب‌ها، پلاک‌های چوبی و اکسسوری‌های دِناوند انتخاب کنید.</p>
          <a href="/pages/shop.html" class="btn btn-primary">مشاهده فروشگاه</a>
        </div>`;
      return;
    }

    const storedCodes = Store.getAppliedCoupons();
    const evalRes = evaluateCartDiscounts(getEvalContext(items, storedCodes));
    const discountSettings = evalRes.settings;

    const shipping = evalRes.finalSubtotal >= settings.freeShippingThreshold ? 0 : settings.shippingCost;
    const total = Math.max(0, evalRes.finalSubtotal + shipping);

    // Collect any codes that are stored but became invalid after cart qty/items changed
    const invalidStored = evalRes.rejectedCoupons.filter((r) => storedCodes.includes(r.code));

    root.innerHTML = `
      <div class="two-col-summary">
        <div class="panel">
          <h2 style="font-size:1.15rem;margin-bottom:1rem;">اقلام سبد خرید (${toPersianDigits(items.length)})</h2>
          ${items.map((item) => {
            const ld = evalRes.itemDiscounts[item.variantKey];
            const origLine = ld ? ld.lineSubtotal : item.price * item.qty;
            const finalLine = ld ? ld.finalLineTotal : item.price * item.qty;
            const lineDisc = ld ? ld.lineDiscount : 0;
            return `
              <div class="cart-item">
                <div class="cart-item-img">${renderMedia(item, item.title)}</div>
                <div class="cart-item-body">
                  <a href="/pages/product.html?id=${encodeURIComponent(item.id)}" class="cart-item-title">${escapeHTML(item.title)}</a>
                  <div class="cart-item-meta">${escapeHTML(item.code)} · ${escapeHTML(item.color)} · ${escapeHTML(item.size)}</div>
                  ${item.customText ? `<div class="cart-item-meta text-brand">حکاکی اختصاصی: ${escapeHTML(item.customText)}</div>` : ''}
                  ${lineDisc > 0 ? `<div class="discount-line-note">تخفیف این ردیف: - ${formatToman(lineDisc)}</div>` : ''}
                  <div class="cart-item-actions">
                    <div class="qty-control">
                      <button type="button" data-p-dec="${escapeHTML(item.variantKey)}" aria-label="کاهش">${ICONS.minus}</button>
                      <span>${toPersianDigits(item.qty)}</span>
                      <button type="button" data-p-inc="${escapeHTML(item.variantKey)}" aria-label="افزایش">${ICONS.plus}</button>
                    </div>
                    <div class="price-block" style="align-items:flex-end;">
                      ${lineDisc > 0 ? `<span class="price-old tabular">${formatToman(origLine)}</span>` : ''}
                      <strong class="price-current tabular">${formatToman(finalLine)}</strong>
                    </div>
                    <button type="button" class="icon-btn" data-p-rem="${escapeHTML(item.variantKey)}" aria-label="حذف">${ICONS.trash}</button>
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>

        <div class="panel sticky-summary">
          <h3 style="font-size:1.05rem;margin-bottom:1rem;">خلاصه سفارش</h3>
          <div class="summary-row"><span>جمع کالاها</span><span class="tabular">${formatToman(evalRes.rawSubtotal)}</span></div>

          ${evalRes.appliedDiscounts.map((d) => `
            <div class="summary-row text-success">
              <span>${escapeHTML(d.title)}${d.couponCode ? ` (<span class="mono">${escapeHTML(d.couponCode)}</span>)` : ' (خودکار)'}</span>
              <span class="tabular">- ${formatToman(d.amount)}</span>
            </div>`).join('')}

          ${evalRes.totalDiscount > 0 ? `
            <div class="summary-row" style="font-weight:600;">
              <span>جمع پس از تخفیف</span>
              <span class="tabular">${formatToman(evalRes.finalSubtotal)}</span>
            </div>` : ''}

          <div class="summary-row"><span>هزینه ارسال</span><span class="tabular">${shipping === 0 ? 'رایگان' : formatToman(shipping)}</span></div>
          ${shipping > 0 ? `<p class="text-muted" style="font-size:0.74rem;margin:0.4rem 0;">برای سفارش‌های بالای ${formatToman(settings.freeShippingThreshold)} ارسال رایگان است.</p>` : ''}
          <div class="summary-row summary-row--total"><span>مبلغ قابل پرداخت</span><span class="tabular text-brand">${formatToman(total)}</span></div>

          <form id="coupon-form" style="display:flex;gap:0.5rem;margin-top:1.25rem;">
            <input type="text" id="coupon-code-input" class="input mono" placeholder="کد تخفیف (مثلاً DENAVAND10)" />
            <button type="submit" class="btn btn-secondary btn-sm">اعمال</button>
          </form>

          ${feedback ? `<div class="coupon-feedback coupon-feedback--${feedback.type}" role="status">${escapeHTML(feedback.text)}</div>` : ''}

          ${invalidStored.length ? invalidStored.map((r) => `
            <div class="coupon-feedback coupon-feedback--error" role="alert">
              <span>کد <strong class="mono">${escapeHTML(r.code)}</strong> اعمال نشد: ${escapeHTML(r.message)}</span>
              <button type="button" class="btn btn-ghost btn-sm" data-rm-coupon="${escapeHTML(r.code)}">حذف</button>
            </div>`).join('') : ''}

          ${evalRes.appliedCouponCodes.length ? `
            <div class="applied-coupon-list">
              ${evalRes.appliedCouponCodes.map((code) => `
                <span class="applied-coupon-chip">
                  ${ICONS.tag}
                  <strong class="mono">${escapeHTML(code)}</strong>
                  <button type="button" data-rm-coupon="${escapeHTML(code)}" aria-label="حذف کد ${escapeHTML(code)}">${ICONS.close}</button>
                </span>`).join('')}
            </div>` : ''}

          ${discountSettings.allowStacking ? `<p class="text-muted" style="font-size:0.72rem;margin-top:0.55rem;">امکان ترکیب تا ${toPersianDigits(discountSettings.maxStackedDiscounts)} تخفیف مجاز فعال است.</p>` : ''}

          <a href="/pages/checkout.html" class="btn btn-primary btn-block" style="margin-top:1.25rem;">ادامه به تسویه‌حساب</a>
          <a href="/pages/shop.html" class="btn btn-ghost btn-block btn-sm" style="margin-top:0.5rem;">ادامه خرید</a>
        </div>
      </div>`;

    root.querySelectorAll('[data-p-inc]').forEach((b) => b.addEventListener('click', () => { updateCartQty(b.dataset.pInc, 1); render(); }));
    root.querySelectorAll('[data-p-dec]').forEach((b) => b.addEventListener('click', () => { updateCartQty(b.dataset.pDec, -1); render(); }));
    root.querySelectorAll('[data-p-rem]').forEach((b) => b.addEventListener('click', () => { removeFromCart(b.dataset.pRem); render(); }));

    root.querySelectorAll('[data-rm-coupon]').forEach((b) =>
      b.addEventListener('click', () => {
        const rm = normalizeCode(b.dataset.rmCoupon);
        const next = Store.getAppliedCoupons().filter((c) => normalizeCode(c) !== rm);
        Store.setAppliedCoupons(next);
        feedback = { type: 'info', text: `کد تخفیف «${rm}» از سبد خرید حذف شد.` };
        showToast(feedback.text, 'info');
        render();
      })
    );

    root.querySelector('#coupon-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = document.getElementById('coupon-code-input')?.value || '';
      const currentCodes = Store.getAppliedCoupons();
      const res = validateSingleCoupon({
        code: raw,
        existingCodes: currentCodes,
        ...getEvalContext(items, currentCodes)
      });
      if (!res.ok) {
        feedback = { type: 'error', text: res.message };
        showToast(res.message, 'error');
        render();
        return;
      }
      const nextCodes = discountSettings.allowStacking
        ? [...currentCodes, res.code]
        : [res.code];
      Store.setAppliedCoupons(nextCodes);
      feedback = { type: 'success', text: res.message };
      showToast(res.message, 'success');
      render();
    });
  }

  render();
}
