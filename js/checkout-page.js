/**
 * DENAVAND — Checkout Interface Controller (Ready for future Iranian Payment Gateway)
 * Uses server-loaded catalog data for a non-binding checkout preview.
 * Does not create fake local orders or claim that a payment was made.
 */

import { Store } from './storage.js';
import { IRAN_PROVINCES } from '../data/admin-demo.js';
import { escapeHTML, formatToman, toEnglishDigits, toPersianDigits, showToast } from './utils.js';
import { getCartItems, clearCart } from './cart.js';
import {
  evaluateCartDiscounts,
  normalizeCode,
  validateSingleCoupon
} from './discount-engine.js';

export function initCheckoutPage() {
  const root = document.getElementById('checkout-root');
  if (!root) return;

  const items = getCartItems();
  const settings = Store.getSettings();

  if (!items.length) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>سبد خرید شما خالی است</h3>
        <p>برای تکمیل اطلاعات ارسال، ابتدا محصولی به سبد خرید اضافه کنید.</p>
        <a href="/pages/shop.html" class="btn btn-primary">بازگشت به فروشگاه</a>
      </div>`;
    return;
  }

  let orderRequestKey = '';
  let shippingMethod = 'post';
  let couponFeedback = null;
  let customerDraft = {
    name: Store.getAccount()?.name || '',
    phone: toEnglishDigits(Store.getAccount()?.phone || ''),
    email: Store.getAccount()?.email || ''
  };
  let formState = {
    province: Object.keys(IRAN_PROVINCES)[0],
    city: '',
    address: '',
    postal: '',
    note: '',
    payment: 'gateway-zarinpal'
  };

  function getEvalCtx(codes, custObj) {
    return {
      items,
      products: Store.getProducts(),
      couponCodes: codes,
      customer: custObj || { ...customerDraft, id: Store.getAccount()?.id || '' },
      orders: Store.getOrders(),
      campaigns: Store.getDiscountCampaigns(),
      settings: Store.getDiscountSettings(),
      usageLog: Store.getDiscountUsageLog()
    };
  }

  function calcShipping(afterDiscount) {
    if (afterDiscount >= settings.freeShippingThreshold && shippingMethod === 'post') return 0;
    return shippingMethod === 'courier' ? settings.shippingCost + 75000 : settings.shippingCost;
  }

  function saveDomFormState() {
    const n = document.getElementById('co-name');
    const ph = document.getElementById('co-phone');
    const pr = document.getElementById('co-province');
    const ci = document.getElementById('co-city');
    const ad = document.getElementById('co-address');
    const po = document.getElementById('co-postal');
    const no = document.getElementById('co-note');
    const pay = root.querySelector('input[name="payment"]:checked');
    if (n) customerDraft.name = n.value;
    if (ph) customerDraft.phone = toEnglishDigits(ph.value);
    if (pr) formState.province = pr.value;
    if (ci) formState.city = ci.value;
    if (ad) formState.address = ad.value;
    if (po) formState.postal = toEnglishDigits(po.value);
    if (no) formState.note = no.value;
    if (pay) formState.payment = pay.value;
  }

  function render() {
    const storedCodes = Store.getAppliedCoupons();
    const evalRes = evaluateCartDiscounts(getEvalCtx(storedCodes));
    const ship = calcShipping(evalRes.finalSubtotal);
    const total = Math.max(0, evalRes.finalSubtotal + ship);
    const provinces = Object.keys(IRAN_PROVINCES);
    const invalidStored = evalRes.rejectedCoupons.filter((r) => storedCodes.includes(r.code));

    root.innerHTML = `
      <div class="notice-bar notice-bar--warn" style="margin-bottom:1.5rem;">
        ثبت سفارش به‌صورت امن در سرور انجام می‌شود و موجودی کالا رزرو خواهد شد. وضعیت اولیه سفارش «در انتظار پرداخت» است؛ درگاه بانکی در مرحله جداگانه متصل می‌شود.
      </div>

      <form id="checkout-form" novalidate>
        <div class="two-col-summary">
          <div class="panel" style="display:flex;flex-direction:column;gap:1.5rem;">
            <div>
              <h2 style="font-size:1.15rem;margin-bottom:1rem;">اطلاعات گیرنده</h2>
              <div class="form-grid">
                <div class="field">
                  <label for="co-name">نام و نام خانوادگی *</label>
                  <input id="co-name" class="input" required value="${escapeHTML(customerDraft.name)}" placeholder="مثلاً: آرش مهرابی" />
                  <span class="field-error" data-err="co-name"></span>
                </div>
                <div class="field">
                  <label for="co-phone">شماره موبایل ایران *</label>
                  <input id="co-phone" class="input mono" required value="${escapeHTML(customerDraft.phone)}" placeholder="09123456789" inputmode="numeric" />
                  <span class="field-error" data-err="co-phone"></span>
                </div>
                <div class="field">
                  <label for="co-province">استان *</label>
                  <select id="co-province" class="select" required>
                    ${provinces.map((p) => `<option value="${escapeHTML(p)}" ${p === formState.province ? 'selected' : ''}>${escapeHTML(p)}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="co-city">شهر *</label>
                  <select id="co-city" class="select" required></select>
                </div>
                <div class="field span-2">
                  <label for="co-address">نشانی دقیق *</label>
                  <textarea id="co-address" class="textarea" required placeholder="خیابان، کوچه، پلاک، واحد...">${escapeHTML(formState.address)}</textarea>
                  <span class="field-error" data-err="co-address"></span>
                </div>
                <div class="field">
                  <label for="co-postal">کد پستی ۱۰ رقمی *</label>
                  <input id="co-postal" class="input mono" maxlength="10" required value="${escapeHTML(formState.postal)}" placeholder="1965812345" inputmode="numeric" />
                  <span class="field-error" data-err="co-postal"></span>
                </div>
                <div class="field">
                  <label for="co-note">توضیحات سفارش (اختیاری)</label>
                  <input id="co-note" class="input" value="${escapeHTML(formState.note)}" placeholder="زمان تحویل یا نکته بسته‌بندی" />
                </div>
              </div>
            </div>

            <div style="border-top:1px solid var(--divider-color);padding-top:1.25rem;">
              <h3 style="font-size:1.05rem;margin-bottom:0.75rem;">روش ارسال</h3>
              <label class="check-row" style="padding:0.75rem;border:1px solid var(--border-color);border-radius:var(--radius-sm);margin-bottom:0.5rem;">
                <span class="check-label">
                  <input type="radio" name="shipping" value="post" ${shippingMethod === 'post' ? 'checked' : ''} />
                  <span>ارسال پستی ایمن (۳ تا ۵ روز کاری)</span>
                </span>
                <span class="tabular text-muted">${evalRes.finalSubtotal >= settings.freeShippingThreshold ? 'رایگان' : formatToman(settings.shippingCost)}</span>
              </label>
              <label class="check-row" style="padding:0.75rem;border:1px solid var(--border-color);border-radius:var(--radius-sm);">
                <span class="check-label">
                  <input type="radio" name="shipping" value="courier" ${shippingMethod === 'courier' ? 'checked' : ''} />
                  <span>پیک اختصاصی تهران (هماهنگی تلفنی)</span>
                </span>
                <span class="tabular text-muted">${formatToman(settings.shippingCost + 75000)}</span>
              </label>
            </div>

            <div style="border-top:1px solid var(--divider-color);padding-top:1.25rem;">
              <h3 style="font-size:1.05rem;margin-bottom:0.75rem;">روش پرداخت (آماده اتصال به درگاه)</h3>
              <label class="check-row" style="padding:0.75rem;border:1px solid var(--border-color);border-radius:var(--radius-sm);margin-bottom:0.5rem;">
                <span class="check-label">
                  <input type="radio" name="payment" value="gateway-zarinpal" ${formState.payment === 'gateway-zarinpal' ? 'checked' : ''} />
                  <span>درگاه پرداخت آنلاین بانکی (اتصال در نسخه سرور)</span>
                </span>
              </label>
              <label class="check-row" style="padding:0.75rem;border:1px solid var(--border-color);border-radius:var(--radius-sm);">
                <span class="check-label">
                  <input type="radio" name="payment" value="card-transfer" ${formState.payment === 'card-transfer' ? 'checked' : ''} />
                  <span>کارت‌به‌کارت / هماهنگی مستقیم کارگاه</span>
                </span>
              </label>
            </div>
          </div>

          <div class="panel sticky-summary">
            <h3 style="font-size:1.05rem;margin-bottom:1rem;">خلاصه فاکتور</h3>
            <div style="display:flex;flex-direction:column;gap:0.65rem;padding-bottom:1rem;border-bottom:1px solid var(--divider-color);margin-bottom:1rem;">
              ${items.map((i) => {
                const ld = evalRes.itemDiscounts[i.variantKey];
                const lineOrig = ld ? ld.lineSubtotal : i.price * i.qty;
                const lineFinal = ld ? ld.finalLineTotal : i.price * i.qty;
                const lineDisc = ld ? ld.lineDiscount : 0;
                return `
                  <div style="display:flex;justify-content:space-between;gap:0.5rem;font-size:0.82rem;">
                    <span>${escapeHTML(i.title)} × ${toPersianDigits(i.qty)}</span>
                    <span class="tabular nowrap" style="text-align:left;">
                      ${lineDisc > 0 ? `<span class="price-old" style="font-size:0.72rem;margin-left:0.3rem;">${formatToman(lineOrig)}</span>` : ''}
                      ${formatToman(lineFinal)}
                    </span>
                  </div>`;
              }).join('')}
            </div>

            <div class="summary-row"><span>جمع کالاها</span><span class="tabular">${formatToman(evalRes.rawSubtotal)}</span></div>
            ${evalRes.appliedDiscounts.map((d) => `
              <div class="summary-row text-success">
                <span>${escapeHTML(d.title)}${d.couponCode ? ` (<span class="mono">${escapeHTML(d.couponCode)}</span>)` : ''}</span>
                <span class="tabular">- ${formatToman(d.amount)}</span>
              </div>`).join('')}
            <div class="summary-row"><span>هزینه ارسال</span><span class="tabular" id="co-ship-val">${ship === 0 ? 'رایگان' : formatToman(ship)}</span></div>
            <div class="summary-row summary-row--total"><span>جمع کل پیش‌فاکتور</span><span class="tabular text-brand" id="co-total-val">${formatToman(total)}</span></div>

            <div style="display:flex;gap:0.45rem;margin-top:1.1rem;">
              <input type="text" id="co-coupon-input" class="input mono" placeholder="کد تخفیف..." />
              <button type="button" class="btn btn-secondary btn-sm" id="co-coupon-apply">اعمال</button>
            </div>

            ${couponFeedback ? `<div class="coupon-feedback coupon-feedback--${couponFeedback.type}" role="status">${escapeHTML(couponFeedback.text)}</div>` : ''}
            ${invalidStored.length ? invalidStored.map((r) => `
              <div class="coupon-feedback coupon-feedback--error" role="alert">
                <span>کد <strong class="mono">${escapeHTML(r.code)}</strong> نامعتبر شد: ${escapeHTML(r.message)}</span>
                <button type="button" class="btn btn-ghost btn-sm" data-co-rm-coupon="${escapeHTML(r.code)}">حذف</button>
              </div>`).join('') : ''}

            ${evalRes.appliedCouponCodes.length ? `
              <div class="applied-coupon-list">
                ${evalRes.appliedCouponCodes.map((code) => `
                  <span class="applied-coupon-chip">
                    <strong class="mono">${escapeHTML(code)}</strong>
                    <button type="button" data-co-rm-coupon="${escapeHTML(code)}" aria-label="حذف کد">×</button>
                  </span>`).join('')}
              </div>` : ''}

            <button type="submit" class="btn btn-primary btn-block btn-lg" style="margin-top:1.25rem;">ثبت سفارش و رزرو موجودی</button>
          </div>
        </div>
      </form>

      <div id="checkout-result" style="margin-top:1.5rem;"></div>`;

    const provSelect = document.getElementById('co-province');
    const citySelect = document.getElementById('co-city');
    function syncCities() {
      const cities = IRAN_PROVINCES[provSelect.value] || [];
      citySelect.innerHTML = cities.map((c) => `<option value="${escapeHTML(c)}" ${c === formState.city ? 'selected' : ''}>${escapeHTML(c)}</option>`).join('');
      formState.city = citySelect.value;
    }
    syncCities();
    provSelect.addEventListener('change', () => {
      formState.province = provSelect.value;
      formState.city = '';
      syncCities();
    });

    root.querySelectorAll('input[name="shipping"]').forEach((r) => {
      r.addEventListener('change', (e) => {
        saveDomFormState();
        shippingMethod = e.target.value;
        const nextShip = calcShipping(evalRes.finalSubtotal);
        document.getElementById('co-ship-val').textContent = nextShip === 0 ? 'رایگان' : formatToman(nextShip);
        document.getElementById('co-total-val').textContent = formatToman(Math.max(0, evalRes.finalSubtotal + nextShip));
      });
    });

    document.getElementById('co-coupon-apply')?.addEventListener('click', () => {
      saveDomFormState();
      const raw = document.getElementById('co-coupon-input')?.value || '';
      const currentCodes = Store.getAppliedCoupons();
      const res = validateSingleCoupon({
        code: raw,
        existingCodes: currentCodes,
        ...getEvalCtx(currentCodes)
      });
      if (!res.ok) {
        couponFeedback = { type: 'error', text: res.message };
        showToast(res.message, 'error');
        render();
        return;
      }
      const nextCodes = evalRes.settings.allowStacking ? [...currentCodes, res.code] : [res.code];
      Store.setAppliedCoupons(nextCodes);
      couponFeedback = { type: 'success', text: res.message };
      showToast(res.message, 'success');
      render();
    });

    root.querySelectorAll('[data-co-rm-coupon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        saveDomFormState();
        const rm = normalizeCode(btn.dataset.coRmCoupon);
        Store.setAppliedCoupons(Store.getAppliedCoupons().filter((c) => normalizeCode(c) !== rm));
        couponFeedback = { type: 'info', text: `کد «${rm}» حذف شد.` };
        render();
      });
    });

    document.getElementById('checkout-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      saveDomFormState();

      const setErr = (id, msg) => {
        const el = root.querySelector(`[data-err="${id}"]`);
        const input = document.getElementById(id);
        if (el) el.textContent = msg;
        input?.classList.toggle('is-invalid', Boolean(msg));
      };

      const name = customerDraft.name.trim();
      const phone = toEnglishDigits(customerDraft.phone.trim());
      const address = formState.address.trim();
      const postal = toEnglishDigits(formState.postal.trim());

      let valid = true;
      if (name.length < 3) { setErr('co-name', 'نام و نام خانوادگی معتبر وارد کنید.'); valid = false; } else setErr('co-name', '');
      if (!/^09\d{9}$/.test(phone)) { setErr('co-phone', 'شماره موبایل باید با 09 شروع شود و ۱۱ رقم باشد.'); valid = false; } else setErr('co-phone', '');
      if (address.length < 10) { setErr('co-address', 'لطفاً نشانی دقیق‌تری وارد کنید.'); valid = false; } else setErr('co-address', '');
      if (!/^\d{10}$/.test(postal)) { setErr('co-postal', 'کد پستی باید دقیقاً ۱۰ رقم باشد.'); valid = false; } else setErr('co-postal', '');

      if (!valid) {
        showToast('لطفاً خطاهای فرم را بررسی و اصلاح کنید.', 'error');
        return;
      }

      const result = document.getElementById('checkout-result');
      const submitButton = document.querySelector('#checkout-form button[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      if (!orderRequestKey) orderRequestKey = crypto.randomUUID();
      try {
        const sessionResponse = await fetch('/api/customer/session', {
          credentials: 'same-origin', cache: 'no-store'
        });
        if (sessionResponse.status === 401) {
          throw Object.assign(new Error('AUTH_REQUIRED'), { code: 'AUTH_REQUIRED' });
        }
        const session = await sessionResponse.json();
        if (!sessionResponse.ok || !session.csrfToken) throw new Error('SESSION_UNAVAILABLE');

        const orderResponse = await fetch('/api/customer/orders', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': session.csrfToken,
            'Idempotency-Key': orderRequestKey
          },
          body: JSON.stringify({
            items: items.map(item => ({
              id: String(item.id), qty: Number(item.qty),
              size: item.size || '', color: item.color || '',
              customText: item.customText || ''
            })),
            couponCodes: Store.getAppliedCoupons(),
            shippingMethod,
            shipping: {
              recipientName: name, phone, province: formState.province,
              city: formState.city, address, postalCode: postal
            },
            notes: formState.note
          })
        });
        const payload = await orderResponse.json().catch(() => ({}));
        if (!orderResponse.ok) throw Object.assign(new Error(payload.error || 'ORDER_FAILED'), { code: payload.error || 'ORDER_FAILED' });

        clearCart();
        Store.setAppliedCoupons([]);
        orderRequestKey = '';
        if (result) {
          result.innerHTML = '<div class="notice-bar notice-bar--success" role="status">سفارش <strong>' +
            escapeHTML(payload.data.orderNumber) +
            '</strong> با موفقیت ثبت شد. وضعیت: در انتظار پرداخت. موجودی کالا رزرو شده است؛ هنوز هیچ پرداختی انجام نشده.</div>';
        }
        showToast('سفارش با موفقیت ثبت شد.', 'success');
      } catch (error) {
        const messages = {
          AUTH_REQUIRED: 'برای ثبت سفارش ابتدا وارد حساب کاربری شوید. <a href="/pages/account.html">ورود به حساب</a>',
          INSUFFICIENT_STOCK: 'موجودی یکی از کالاها کافی نیست؛ سبد خرید را به‌روزرسانی کنید.',
          PRODUCT_UNAVAILABLE: 'یکی از محصولات دیگر در دسترس نیست.',
          INVALID_ITEM_QUANTITY: 'تعداد یکی از کالاها معتبر نیست.',
          INVALID_SHIPPING_ADDRESS: 'اطلاعات نشانی ارسال معتبر نیست.',
          INVALID_POSTAL_CODE: 'کد پستی باید ۱۰ رقم باشد.',
          DISCOUNT_NO_LONGER_AVAILABLE: 'شرایط کد تخفیف تغییر کرده است؛ سبد خرید را بررسی کنید.',
          COUPON_NOT_APPLICABLE: 'کد تخفیف دیگر معتبر یا قابل استفاده نیست؛ آن را حذف کنید و دوباره سفارش دهید.',
          SESSION_UNAVAILABLE: 'نشست کاربری معتبر نیست؛ دوباره وارد حساب شوید.'
        };
        if (result) result.innerHTML = '<div class="notice-bar notice-bar--warn" role="alert">' +
          (messages[error.code] || 'ثبت سفارش انجام نشد. لطفاً اطلاعات و موجودی سبد خرید را بررسی کنید.') +
          '</div>';
        showToast('ثبت سفارش انجام نشد.', 'error');
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  render();
}
