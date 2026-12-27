/**
 * DENAVAND — Product Customization Request Page Controller
 * Lets customers describe custom modifications in detail or contact the workshop directly.
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import { escapeHTML, formatToman, getParam, renderMedia, showToast } from './utils.js';
import { getCategoryName } from './products.js';

export function initCustomizePage() {
  const root = document.getElementById('customize-root');
  if (!root) return;

  const products = Store.getProducts();
  const settings = Store.getSettings();
  const id = getParam('id');
  const isBulk = getParam('type') === 'bulk';
  const product = products.find((p) => p.id === id) || products[0];
  if (!product) return;

  document.title = `${isBulk ? 'سفارش در تعداد بالا' : 'شخصی‌سازی'} ${product.title} | دِناوند`;

  const bannerH1 = document.querySelector('.page-banner h1');
  const bannerP = document.querySelector('.page-banner p');
  if (isBulk) {
    if (bannerH1) bannerH1.textContent = 'سفارش در تعداد بالا ( اختصاصی )';
    if (bannerP) bannerP.textContent = 'تعداد مدنظر و جزئیات سفارش اختصاصی یا سازمانی خود را بنویسید تا شرایط تولید و قیمت‌گذاری ویژه با شما هماهنگ شود.';
  }

  const crumbEl = document.getElementById('customize-breadcrumb');
  if (crumbEl) {
    crumbEl.innerHTML = `
      <a href="/index.html">صفحه اصلی</a>
      <span>/</span>
      <a href="/pages/shop.html">فروشگاه</a>
      <span>/</span>
      <a href="/pages/product.html?id=${encodeURIComponent(product.id)}">${escapeHTML(product.title)}</a>
      <span>/</span>
      <span>${isBulk ? 'سفارش در تعداد بالا ( اختصاصی )' : 'شخصی‌سازی'}</span>`;
  }

  const rawPhone = String(settings.contactPhone || '').replace(/[^\d+۰-۹]/g, '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const telHref = rawPhone ? `tel:${rawPhone}` : '/pages/contact.html';

  root.innerHTML = `
    <div class="customize-layout">
      <!-- Customization Request Form -->
      <div class="customize-form-panel">
        <div id="customize-form-wrap">
          <div style="display:flex;align-items:center;gap:0.6rem;margin-bottom:0.5rem;">
            <span style="color:var(--brand-primary);display:inline-flex;">${isBulk ? ICONS.box : ICONS.sparkles}</span>
            <h2 style="font-size:1.3rem;margin:0;">${isBulk ? 'جزئیات سفارش در تعداد بالا ( اختصاصی )' : 'ایده و جزئیات شخصی‌سازی شما'}</h2>
          </div>
          <p class="text-secondary" style="font-size:0.88rem;line-height:1.8;margin-bottom:1.5rem;">
            ${isBulk
              ? 'برای سفارش‌های سازمانی، هدیه شرکتی، فروشگاه‌ها یا تیراژ بالا، تعداد تقریبی و تغییرات مدنظر (لوگو، بسته‌بندی، رنگ یا ابعاد) را بنویسید.'
              : 'هر تغییری که در ذهن دارید را آزادانه بنویسید؛ مثل حکاکی نام یا تاریخ، تغییر ابعاد، ترکیب رنگ چوب و اکریلیک، اضافه کردن لوگو یا تغییر نقش.'}
          </p>

          <form id="customize-request-form" style="display:flex;flex-direction:column;gap:1.1rem;">
            ${isBulk ? `
              <div class="field">
                <label for="cust-qty">تعداد تقریبی مدنظر</label>
                <input id="cust-qty" type="number" min="2" class="input mono" placeholder="مثلاً: 50" />
              </div>` : ''}

            <div class="field">
              <label for="cust-details">${isBulk ? 'توضیحات سفارش عمده و تغییرات اختصاصی *' : 'چگونه دوست دارید این محصول شخصی‌سازی شود؟ *'}</label>
              <textarea
                id="cust-details"
                class="textarea"
                rows="6"
                required
                placeholder="${isBulk
                  ? 'مثلاً: ۵۰ عدد با حکاکی لوگوی شرکت و بسته‌بندی اختصاصی برای رویداد پایانی سال نیاز داریم...'
                  : 'مثلاً: دوست دارم سایز اثر بزرگ‌تر (۹۰ در ۶۰ سانتی‌متر) باشد، چوب زمینه گردوی تیره باشد و پایین سمت راست نام «سارا و امیر — ۱۴۰۵» حکاکی شود...'}"
              ></textarea>
            </div>

            <div class="form-grid">
              <div class="field">
                <label for="cust-name">نام و نام خانوادگی</label>
                <input id="cust-name" type="text" class="input" placeholder="مثلاً: آرش مهرابی" />
              </div>
              <div class="field">
                <label for="cust-phone">شماره تماس برای هماهنگی *</label>
                <input id="cust-phone" type="tel" class="input mono" required placeholder="09123456789" />
              </div>
            </div>

            <div class="field">
              <label for="cust-budget">زمان مدنظر یا توضیحات تکمیلی (اختیاری)</label>
              <input id="cust-budget" type="text" class="input" placeholder="${isBulk ? 'مثلاً: تحویل تا پایان ماه آینده در تهران' : 'مثلاً: برای هدیه تولد تا دو هفته آینده نیاز دارم'}" />
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:0.75rem;padding-top:0.4rem;">
              <button type="submit" class="btn btn-primary btn-lg" style="flex:1;min-width:200px;">
                ${ICONS.check}
                ${isBulk ? 'ثبت درخواست سفارش عمده' : 'ثبت درخواست شخصی‌سازی'}
              </button>
              <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" class="btn btn-outline btn-lg">بازگشت به محصول</a>
            </div>
          </form>
        </div>

        <div id="customize-success-wrap" class="customize-success-card hidden">
          <div class="customize-success-icon">${ICONS.check}</div>
          <h3>${isBulk ? 'درخواست سفارش در تعداد بالا ثبت شد' : 'درخواست شخصی‌سازی شما ثبت شد'}</h3>
          <p class="text-secondary" style="font-size:0.9rem;line-height:1.8;max-width:46ch;margin:0.5rem auto 1.25rem;">
            توضیحات شما برای محصول <strong>«${escapeHTML(product.title)}»</strong> ذخیره شد. کارشناسان کارگاه دِناوند پیش از آغاز ساخت با شما تماس می‌گیرند.
          </p>
          <div id="customize-req-code" class="mono text-brand" style="font-size:0.95rem;margin-bottom:1.5rem;"></div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:0.75rem;">
            <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" class="btn btn-secondary">بازگشت به صفحه محصول</a>
            <a href="/pages/shop.html" class="btn btn-outline">مشاهده سایر آثار</a>
          </div>
        </div>
      </div>

      <!-- Sidebar: Selected Product + Direct Contact Option -->
      <aside class="customize-sidebar">
        <div class="customize-product-card">
          <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" class="customize-product-media">
            ${renderMedia(product, product.title)}
          </a>
          <div style="padding:1.1rem;">
            <div class="pdp-code mono">${escapeHTML(product.code)}</div>
            <a href="/pages/product.html?id=${encodeURIComponent(product.id)}" style="font-size:1rem;font-weight:600;color:var(--text-heading);display:block;margin-bottom:0.35rem;">
              ${escapeHTML(product.title)}
            </a>
            <div class="product-meta" style="margin-bottom:0.65rem;">
              <span>${escapeHTML(getCategoryName(product.category))}</span>
              <span>·</span>
              <span>${escapeHTML(product.materialLabel)}</span>
            </div>
            <div class="tabular" style="font-size:1.1rem;font-weight:700;color:var(--card-price);">
              ${formatToman(product.price)}
            </div>
            <div class="text-muted" style="font-size:0.74rem;margin-top:4px;">${isBulk ? 'قیمت واحد پایه (تخفیف تیراژ پس از بررسی اعلام می‌شود)' : 'قیمت پایه اثر (هزینه تغییرات پس از بررسی اعلام می‌شود)'}</div>
          </div>
        </div>

        <div class="customize-contact-box">
          <div class="customize-contact-head">
            <span class="customize-contact-icon">${ICONS.phone}</span>
            <div>
              <h3>نوشتن توضیحات سخت است؟</h3>
              <p>مستقیماً با کارگاه دِناوند تماس بگیرید</p>
            </div>
          </div>
          <p class="text-secondary" style="font-size:0.84rem;line-height:1.75;margin-bottom:1rem;">
            اگر ترجیح می‌دهید ایده خود را به‌صورت تلفنی یا با ارسال تصویر توضیح دهید، همکاران ما برای مشاوره قبل از ساخت کنار شما هستند.
          </p>
          <a href="${escapeHTML(telHref)}" class="btn btn-primary btn-block" style="margin-bottom:0.6rem;">
            ${ICONS.phone}
            <span class="tabular" dir="ltr">${escapeHTML(settings.contactPhone || '۰۲۱-۰۰۰۰۰۰۰۰')}</span>
          </a>
          <a href="/pages/contact.html" class="btn btn-outline btn-sm btn-block">صفحه تماس با ما و راه‌های ارتباطی</a>
          <div class="text-muted" style="font-size:0.74rem;text-align:center;margin-top:0.75rem;">
            ایمیل کارگاه: <span class="mono">${escapeHTML(settings.contactEmail || 'hello@denavand.example')}</span>
          </div>
        </div>
      </aside>
    </div>`;

  document.getElementById('customize-request-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const details = document.getElementById('cust-details').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const name = document.getElementById('cust-name').value.trim() || 'مشتری مهمان';
    if (details.length < 8 || !phone) {
      showToast('لطفاً توضیحات سفارش و شماره تماس را کامل وارد کنید.', 'error');
      return;
    }

    const qtyVal = document.getElementById('cust-qty')?.value.trim() || '';
    const noteParts = [];
    if (isBulk) noteParts.push('سفارش در تعداد بالا (اختصاصی)');
    if (qtyVal) noteParts.push('تعداد: ' + qtyVal);
    const extraNote = document.getElementById('cust-budget').value.trim();
    if (extraNote) noteParts.push(extraNote);
    const form = document.getElementById('customize-request-form');
    const submitButton = form?.querySelector('button[type="submit"]');
    if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'در حال ثبت در سرور...'; }

    try {
      const result = await Store.addCustomRequest({
        productId: product.id,
        details,
        customerName: name,
        customerPhone: phone,
        note: noteParts.join(' · '),
        isBulk,
        quantity: qtyVal || null
      });
      document.getElementById('customize-form-wrap').classList.add('hidden');
      document.getElementById('customize-req-code').textContent = 'کد پیگیری درخواست: ' + result.code;
      document.getElementById('customize-success-wrap').classList.remove('hidden');
      showToast(isBulk ? 'درخواست سفارش عمده در پایگاه داده ثبت شد.' : 'درخواست شخصی‌سازی در پایگاه داده ثبت شد.', 'success');
    } catch (error) {
      const message = error.status === 429
        ? 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد تلاش کنید.'
        : error.status === 404
          ? 'این محصول دیگر در دسترس نیست. صفحه را تازه‌سازی کنید.'
          : error.status === 400
            ? 'اطلاعات واردشده معتبر نیست؛ شماره تماس و تعداد را بررسی کنید.'
            : 'ثبت درخواست در سرور ناموفق بود. اطلاعات شما ثبت نشده است.';
      showToast(message, 'error');
      if (submitButton) { submitButton.disabled = false; submitButton.textContent = isBulk ? 'ثبت درخواست سفارش عمده' : 'ثبت درخواست شخصی‌سازی'; }
    }
  });
}
