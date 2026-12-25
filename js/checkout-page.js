/**
 * DENAVAND — Checkout Interface Controller (Ready for future Iranian Payment Gateway)
 * Authoritatively recalculates discounts from catalog & campaign rules on every render
 * and re-validates usage caps on submission before persisting order & redemptions.
 * Explicitly does NOT simulate real bank payment success.
 */

import { Store } from './storage.js';
import { Api } from './api-client.js';
import { IRAN_PROVINCES } from '../data/admin-demo.js';
import { escapeHTML, formatToman, toEnglishDigits, toPersianDigits, showToast } from './utils.js';
import { getCartItems, clearCart } from './cart.js';
import {
  evaluateCartDiscounts,
  normalizeCode,
  recordDiscountRedemptions,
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
        توجه: این صفحه یک پیش‌نمایش آماده برای اتصال به درگاه پرداخت بانکی ایران (شاپرک) در سمت سرور است. ثبت پیش‌نویس، محاسبه و ثبت مصرف کد تخفیف به‌صورت واقعی در مخزن محلی انجام می‌شود، اما هیچ پرداخت بانکی واقعی صورت نمی‌گیرد.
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

            <button type="submit" class="btn btn-primary btn-block btn-lg" style="margin-top:1.25rem;">اعتبارسنجی و ثبت پیش‌نویس سفارش</button>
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

      function finalEvalSubtotalForServer() {
        const ctx = evaluateCartDiscounts(getEvalCtx(Store.getAppliedCoupons(), { id: Store.getAccount()?.id || '', name, email: customerDraft.email || '', phone }));
        return ctx.rawSubtotal;
      }
      function finalExpectedDiscountForServer() {
        const ctx = evaluateCartDiscounts(getEvalCtx(Store.getAppliedCoupons(), { id: Store.getAccount()?.id || '', name, email: customerDraft.email || '', phone }));
        return ctx.totalDiscount;
      }

      const submitButton = root.querySelector('#checkout-form [type="submit"]');
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'در حال ثبت سفارش…'; }
      try {
        await Api.get('/auth/csrf');
        const serverOrder = await Api.post('/orders', {
          items: items.map((item) => ({
            id: item.id, qty: item.qty, color: item.color || '', size: item.size || '',
            customText: item.customText || ''
          })),
          customer: {
            name, phone, email: customerDraft.email || '',
            province: formState.province, city: formState.city, address, postalCode: postal, note: formState.note
          },
          shippingMethod,
          paymentMethod: formState.payment,
          couponCodes: Store.getAppliedCoupons(),
          expectedSubtotal: finalEvalSubtotalForServer(),
          expectedDiscount: finalExpectedDiscountForServer()
        });
        clearCart();
        Store.setAppliedCoupons([]);
        root.innerHTML = `
          <div class="panel" style="border-color:var(--brand-primary);">
            <h2 style="font-size:1.25rem;margin-bottom:.5rem;">سفارش با موفقیت در سرور ثبت شد</h2>
            <p style="font-size:.88rem;margin-bottom:1rem;">شناسه سفارش: <strong class="mono">${escapeHTML(serverOrder.orderId)}</strong></p>
            <div class="summary-row"><span>جمع کالاها</span><span class="tabular">${formatToman(serverOrder.subtotal)}</span></div>
            <div class="summary-row"><span>هزینه ارسال</span><span class="tabular">${formatToman(serverOrder.shipping)}</span></div>
            <div class="summary-row summary-row--total"><span>مبلغ قابل پرداخت</span><strong class="tabular text-brand">${formatToman(serverOrder.total)}</strong></div>
            <div class="notice-bar notice-bar--warn" style="margin-top:1rem;">سفارش ثبت شده اما پرداخت هنوز انجام نشده است. درگاه بانکی به‌دلیل نبود اطلاعات پذیرنده متصل نشده؛ وضعیت سفارش «در انتظار پرداخت» باقی مانده است.</div>
            <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1.25rem;">
              <a href="/pages/account.html" class="btn btn-primary btn-sm">پیگیری سفارش</a>
              <a href="/pages/shop.html" class="btn btn-outline btn-sm">بازگشت به فروشگاه</a>
            </div>
          </div>`;
        showToast('سفارش در پایگاه داده ثبت شد؛ پرداخت هنوز انجام نشده است.', 'success');
      } catch (error) {
        showToast(error.message || 'ثبت سفارش در سرور ناموفق بود.', 'error');
        if (submitButton?.isConnected) { submitButton.disabled = false; submitButton.textContent = 'اعتبارسنجی و ثبت پیش‌نویس سفارش'; }
      }
      return;

      // Authoritative re-validation with real customer identity right before committing
      const customerObj = {
        id: Store.getAccount()?.id || '',
        name,
        email: Store.getAccount()?.email || '',
        phone
      };
      const appliedCodes = Store.getAppliedCoupons();
      const campaignsNow = Store.getDiscountCampaigns();
      const usageLogNow = Store.getDiscountUsageLog();
      const ordersNow = Store.getOrders();

      const finalEval = evaluateCartDiscounts({
        items,
        products: Store.getProducts(),
        couponCodes: appliedCodes,
        customer: customerObj,
        orders: ordersNow,
        campaigns: campaignsNow,
        settings: Store.getDiscountSettings(),
        usageLog: usageLogNow
      });

      // Block submit if user had a coupon applied that is ineligible for THIS phone/customer
      const newlyRejected = finalEval.rejectedCoupons.filter((r) => appliedCodes.includes(r.code));
      if (newlyRejected.length > 0) {
        couponFeedback = { type: 'error', text: `کد «${newlyRejected[0].code}» برای این سفارش معتبر نیست: ${newlyRejected[0].message}` };
        showToast(couponFeedback.text, 'error');
        render();
        return;
      }

      const finalShip = calcShipping(finalEval.finalSubtotal);
      const finalTotal = Math.max(0, finalEval.finalSubtotal + finalShip);
      const orderId = `DNV-${Math.floor(2100 + Math.random() * 7800)}`;

      // Atomic redemption guard
      const redemption = recordDiscountRedemptions({
        orderId,
        orderTotal: finalTotal,
        customer: customerObj,
        evaluation: finalEval,
        campaigns: campaignsNow,
        usageLog: usageLogNow
      });

      if (!redemption.ok) {
        couponFeedback = { type: 'error', text: redemption.error };
        showToast(redemption.error, 'error');
        render();
        return;
      }

      const jalaliDate = (() => {
        try {
          return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        } catch {
          return new Date().toISOString().slice(0, 10);
        }
      })();

      const orderRecord = {
        id: orderId,
        customer: name,
        customerId: customerObj.id,
        email: customerObj.email,
        phone: toPersianDigits(phone),
        city: formState.city || formState.province,
        province: formState.province,
        address,
        postalCode: postal,
        note: formState.note,
        date: jalaliDate,
        itemsCount: finalEval.totalQuantity,
        subtotal: finalEval.rawSubtotal,
        discountAmount: finalEval.totalDiscount,
        shippingCost: finalShip,
        total: finalTotal,
        appliedDiscounts: finalEval.appliedDiscounts,
        status: 'پیش‌نویس در انتظار پرداخت',
        statusKey: 'warning',
        items: finalEval.lines.map((l) => ({
          id: l.id,
          title: l.title,
          qty: l.qty,
          price: l.unitPrice,
          discount: l.lineDiscount
        }))
      };

      // Persist campaigns, usage log, and order record
      Store.setDiscountCampaigns(redemption.nextCampaigns);
      if (redemption.newLogEntries.length) {
        Store.addDiscountUsageEntries(redemption.newLogEntries);
      }
      Store.setOrders([orderRecord, ...ordersNow]);
      Store.setAppliedCoupons([]);
      clearCart();

      root.innerHTML = `
        <div class="panel" style="border-color:var(--brand-primary);">
          <h2 style="font-size:1.25rem;margin-bottom:0.5rem;">پیش‌نویس سفارش با موفقیت ثبت شد</h2>
          <p style="font-size:0.88rem;margin-bottom:1rem;">
            اطلاعات سفارش و تخفیف‌ها به‌صورت کامل اعتبارسنجی و با شناسه <strong class="mono">${escapeHTML(orderId)}</strong> ثبت شدند. در نسخه متصل به سرور بانکی، این فاکتور به درگاه پرداخت منتقل می‌شود.
          </p>
          <div class="summary-row"><span>تحویل‌گیرنده</span><span>${escapeHTML(name)} · ${escapeHTML(toPersianDigits(phone))}</span></div>
          <div class="summary-row"><span>مقصد</span><span>${escapeHTML(formState.province)}، ${escapeHTML(formState.city)}</span></div>
          <div class="summary-row"><span>جمع کالاها</span><span class="tabular">${formatToman(finalEval.rawSubtotal)}</span></div>
          ${finalEval.totalDiscount > 0 ? `
            <div class="summary-row text-success">
              <span>مجموع تخفیف (${finalEval.appliedDiscounts.map((d) => d.couponCode || d.title).map(escapeHTML).join('، ')})</span>
              <strong class="tabular">- ${formatToman(finalEval.totalDiscount)}</strong>
            </div>` : ''}
          <div class="summary-row"><span>هزینه ارسال</span><span class="tabular">${finalShip === 0 ? 'رایگان' : formatToman(finalShip)}</span></div>
          <div class="summary-row summary-row--total"><span>مبلغ نهایی فاکتور</span><strong class="tabular text-brand">${formatToman(finalTotal)}</strong></div>
          <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
            <a href="/pages/shop.html" class="btn btn-primary btn-sm">بازگشت به فروشگاه</a>
            <a href="/pages/admin.html" class="btn btn-outline btn-sm">مشاهده در پنل مدیریت</a>
          </div>
        </div>`;
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showToast('پیش‌نویس سفارش و مصرف تخفیف ثبت شد.', 'success');
    });
  }

  render();
}
