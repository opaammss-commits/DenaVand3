/**
 * DENAVAND — Customer Account Controller (Frontend Prototype Only)
 * Login, Register, Recovery, Profile, Address CRUD, Orders, Wishlist, Recently Viewed & Settings.
 */

import { Store } from './storage.js';
import { Api } from './api-client.js';
import { escapeHTML, formatToman, renderMedia, showToast, toEnglishDigits, toPersianDigits } from './utils.js';
import { getWishlist, toggleWishlist } from './wishlist.js';

export async function initAccountPage() {
  const root = document.getElementById('account-root');
  if (!root) return;

  let activeTab = 'profile';
  let authMode = 'login';
  let serverAccount = null;
  let serverOrders = [];

  try {
    serverAccount = { ...(await Api.get('/auth/me')), ...(await Api.get('/account')), loggedIn: true };
    serverOrders = await Api.get('/account/orders');
  } catch {
    serverAccount = null;
    serverOrders = [];
    Api.clearCsrf();
  }

  function render() {
    const acc = serverAccount || { loggedIn: false, name: '', email: '', phone: '', addresses: [] };
    const orders = serverOrders;
    const products = Store.getProducts();

    if (!acc.loggedIn) {
      root.innerHTML = `
        <div class="container-narrow" style="padding-inline:0;max-width:460px;margin-inline:auto;">
          <div class="notice-bar" style="margin-bottom:1.25rem;">
            ورود و ثبت‌نام امن با حساب واقعی شما انجام می‌شود. اطلاعات حساب فقط روی سرور ذخیره خواهد شد.
          </div>
          <div class="panel">
            <div class="filter-tabs" style="margin-bottom:1.25rem;">
              <button type="button" class="filter-tab ${authMode === 'login' ? 'active' : ''}" data-auth-mode="login">ورود</button>
              <button type="button" class="filter-tab ${authMode === 'register' ? 'active' : ''}" data-auth-mode="register">ثبت‌نام</button>
              <button type="button" class="filter-tab ${authMode === 'recover' ? 'active' : ''}" data-auth-mode="recover">بازیابی رمز</button>
            </div>

            ${authMode === 'login' ? `
              <form id="auth-login-form" style="display:flex;flex-direction:column;gap:1rem;" novalidate>
                <div class="field">
                  <label for="login-email">ایمیل یا شماره موبایل</label>
                  <input id="login-email" class="input" value="${escapeHTML(acc.email)}" required />
                </div>
                <div class="field">
                  <label for="login-pass">رمز عبور</label>
                  <input id="login-pass" type="password" class="input" placeholder="حداقل ۱۰ کاراکتر" required />
                </div>
                <span class="field-error" id="auth-err"></span>
                <button type="submit" class="btn btn-primary btn-block">ورود امن به حساب</button>
              </form>` : ''}

            ${authMode === 'register' ? `
              <form id="auth-reg-form" style="display:flex;flex-direction:column;gap:1rem;" novalidate>
                <div class="field">
                  <label for="reg-name">نام و نام خانوادگی</label>
                  <input id="reg-name" class="input" placeholder="نام کامل" required />
                </div>
                <div class="field">
                  <label for="reg-phone">شماره موبایل</label>
                  <input id="reg-phone" class="input mono" placeholder="09123456789" required />
                </div>
                <div class="field">
                  <label for="reg-email">ایمیل</label>
                  <input id="reg-email" type="email" class="input" placeholder="name@example.ir" required />
                </div>
                <div class="field">
                  <label for="reg-pass">رمز عبور</label>
                  <input id="reg-pass" type="password" class="input" minlength="10" autocomplete="new-password" required />
                </div>
                <span class="field-error" id="auth-err"></span>
                <button type="submit" class="btn btn-primary btn-block">ایجاد حساب واقعی</button>
              </form>` : ''}

            ${authMode === 'recover' ? `
              <form id="auth-rec-form" style="display:flex;flex-direction:column;gap:1rem;">
                <div class="field">
                  <label for="rec-email">ایمیل ثبت‌شده</label>
                  <input id="rec-email" type="email" class="input" placeholder="name@example.ir" required />
                </div>
                <button type="submit" class="btn btn-primary btn-block">ارسال لینک بازیابی (نمایشی)</button>
              </form>` : ''}
          </div>
        </div>`;

      root.querySelectorAll('[data-auth-mode]').forEach((b) =>
        b.addEventListener('click', () => { authMode = b.dataset.authMode; render(); })
      );

      root.querySelector('#auth-login-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const identifier = document.getElementById('login-email').value.trim();
        const password = document.getElementById('login-pass').value;
        const errorEl = document.getElementById('auth-err');
        errorEl.textContent = '';
        try {
          serverAccount = { ...(await Api.post('/auth/login', { identifier, password })), ...(await Api.get('/account')), loggedIn: true };
          serverOrders = await Api.get('/account/orders');
          showToast('با موفقیت وارد حساب کاربری شدید.', 'success');
          render();
        } catch (error) {
          errorEl.textContent = error.message || 'ورود انجام نشد.';
        }
      });

      root.querySelector('#auth-reg-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('reg-name').value.trim();
        const phone = toEnglishDigits(document.getElementById('reg-phone').value.trim());
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-pass').value;
        const errorEl = document.getElementById('auth-err');
        errorEl.textContent = '';
        if (name.length < 3 || !/^09\d{9}$/.test(phone) || !email.includes('@') || password.length < 10) {
          errorEl.textContent = 'نام، شماره موبایل، ایمیل معتبر و رمز عبور حداقل ۱۰ کاراکتری وارد کنید.';
          return;
        }
        try {
          serverAccount = { ...(await Api.post('/auth/register', { name, phone, email, password })), ...(await Api.get('/account')), loggedIn: true };
          serverOrders = [];
          showToast('حساب کاربری شما با موفقیت ایجاد شد.', 'success');
          render();
        } catch (error) {
          errorEl.textContent = error.message || 'ثبت‌نام انجام نشد.';
        }
      });

      root.querySelector('#auth-rec-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        showToast('در نسخه سرور، لینک بازیابی به ایمیل شما ارسال خواهد شد.', 'info');
      });
      return;
    }

    const tabs = [
      { id: 'profile', label: 'اطلاعات کاربری' },
      { id: 'orders', label: 'تاریخچه سفارش‌ها' },
      { id: 'addresses', label: 'نشانی‌های ارسال' },
      { id: 'wishlist', label: 'علاقه‌مندی‌ها' },
      { id: 'recent', label: 'بازدیدهای اخیر' },
      { id: 'settings', label: 'تنظیمات حساب' }
    ];

    const wishProds = getWishlist().map((id) => products.find((p) => p.id === id)).filter(Boolean);
    const recentProds = Store.getRecentlyViewed().map((id) => products.find((p) => p.id === id)).filter(Boolean);

    root.innerHTML = `
      <div class="account-layout">
        <nav class="account-nav" aria-label="بخش‌های حساب کاربری">
          <div style="padding:0.75rem 1rem;border-bottom:1px solid var(--divider-color);margin-bottom:0.5rem;">
            <strong style="display:block;font-size:0.95rem;color:var(--text-heading);">${escapeHTML(acc.name)}</strong>
            <span class="text-muted" style="font-size:0.75rem;">${escapeHTML(acc.email)}</span>
          </div>
          ${tabs.map((t) => `<button type="button" class="account-nav-btn ${t.id === activeTab ? 'active' : ''}" data-acc-tab="${t.id}">${t.label}</button>`).join('')}
          <button type="button" class="account-nav-btn text-error" id="acc-logout-btn" style="margin-top:0.5rem;border-top:1px solid var(--divider-color);">خروج از حساب</button>
        </nav>

        <div class="panel">
          ${activeTab === 'profile' ? `
            <h2 style="font-size:1.2rem;margin-bottom:1rem;">اطلاعات شخصی</h2>
            <form id="profile-form" class="form-grid">
              <div class="field"><label>نام و نام خانوادگی</label><input id="prof-name" class="input" value="${escapeHTML(acc.name)}" /></div>
              <div class="field"><label>شماره موبایل</label><input id="prof-phone" class="input" value="${escapeHTML(acc.phone)}" /></div>
              <div class="field span-2"><label>ایمیل</label><input id="prof-email" type="email" class="input" value="${escapeHTML(acc.email)}" /></div>
              <div class="span-2"><button type="submit" class="btn btn-primary">ذخیره تغییرات</button></div>
            </form>` : ''}

          ${activeTab === 'orders' ? `
            <h2 style="font-size:1.2rem;margin-bottom:0.5rem;">تاریخچه سفارش‌ها</h2>
            <p class="text-muted" style="font-size:0.8rem;margin-bottom:1rem;">این فهرست شامل داده‌های نمونه برای نمایش ساختار پیگیری سفارش است.</p>
            <div class="table-wrap">
              <table class="admin-table">
                <thead><tr><th>شماره سفارش</th><th>تاریخ</th><th>اقلام</th><th>مبلغ کل</th><th>وضعیت</th></tr></thead>
                <tbody>
                  ${orders.map((o) => `
                    <tr>
                      <td class="mono">${escapeHTML(o.id)}</td>
                      <td class="tabular">${escapeHTML(o.date)}</td>
                      <td class="tabular">${toPersianDigits(o.itemsCount)} کالا</td>
                      <td class="tabular">${formatToman(o.total)}</td>
                      <td><span class="status-text status-text--${o.statusKey}">${escapeHTML(o.status)}</span></td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>` : ''}

          ${activeTab === 'addresses' ? `
            <h2 style="font-size:1.2rem;margin-bottom:1rem;">مدیریت نشانی‌ها</h2>
            <div style="display:flex;flex-direction:column;gap:0.75rem;margin-bottom:1.5rem;">
              ${(acc.addresses || []).map((a) => `
                <div style="padding:1rem;border:1px solid var(--border-color);border-radius:var(--radius-sm);display:flex;justify-content:space-between;gap:1rem;">
                  <div>
                    <strong style="font-size:0.9rem;color:var(--text-heading);">${escapeHTML(a.title)}</strong>
                    <div class="text-secondary" style="font-size:0.82rem;margin-top:4px;">${escapeHTML(a.province)}، ${escapeHTML(a.city)} — ${escapeHTML(a.address)}</div>
                    <div class="text-muted mono" style="font-size:0.74rem;margin-top:2px;">کد پستی: ${escapeHTML(a.postalCode)}</div>
                  </div>
                  <button type="button" class="btn btn-ghost btn-sm text-error" data-del-addr="${escapeHTML(a.id)}">حذف</button>
                </div>`).join('') || '<p class="text-muted">هنوز نشانی ثبت نشده است.</p>'}
            </div>
            <form id="add-addr-form" class="form-grid" style="border-top:1px solid var(--divider-color);padding-top:1.25rem;">
              <div class="field"><label>عنوان نشانی</label><input id="ad-title" class="input" placeholder="مثلاً: محل کار" required /></div>
              <div class="field"><label>استان</label><input id="ad-province" class="input" placeholder="خراسان رضوی" required /></div>
              <div class="field"><label>شهر</label><input id="ad-city" class="input" placeholder="قوچان" required /></div>
              <div class="field span-2"><label>نشانی کامل</label><input id="ad-line" class="input" required /></div>
              <div class="field"><label>کد پستی</label><input id="ad-postal" class="input mono" maxlength="10" required /></div>
              <div class="span-2"><button type="submit" class="btn btn-secondary">افزودن نشانی جدید</button></div>
            </form>` : ''}

          ${activeTab === 'wishlist' ? `
            <h2 style="font-size:1.2rem;margin-bottom:1rem;">علاقه‌مندی‌های شما</h2>
            ${wishProds.length ? `
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:1rem;">
                ${wishProds.map((p) => `
                  <div style="border:1px solid var(--border-color);border-radius:var(--radius-sm);overflow:hidden;">
                    <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" style="display:block;aspect-ratio:1/1;">${renderMedia(p, p.title)}</a>
                    <div style="padding:0.75rem;">
                      <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" style="font-size:0.84rem;display:block;margin-bottom:4px;">${escapeHTML(p.title)}</a>
                      <div style="display:flex;justify-content:space-between;align-items:center;">
                        <span class="price-current tabular" style="font-size:0.8rem;">${formatToman(p.price)}</span>
                        <button type="button" class="text-error" style="font-size:0.74rem;" data-acc-unwish="${escapeHTML(p.id)}">حذف</button>
                      </div>
                    </div>
                  </div>`).join('')}
              </div>` : '<p class="text-muted">لیست علاقه‌مندی‌های شما خالی است.</p>'}` : ''}

          ${activeTab === 'recent' ? `
            <h2 style="font-size:1.2rem;margin-bottom:1rem;">بازدیدهای اخیر</h2>
            ${recentProds.length ? `
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:1rem;">
                ${recentProds.map((p) => `
                  <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" style="border:1px solid var(--border-color);border-radius:var(--radius-sm);overflow:hidden;display:block;">
                    <div style="aspect-ratio:1/1;">${renderMedia(p, p.title)}</div>
                    <div style="padding:0.7rem;font-size:0.82rem;">${escapeHTML(p.title)}</div>
                  </a>`).join('')}
              </div>` : '<p class="text-muted">هنوز محصولی مشاهده نکرده‌اید.</p>'}` : ''}

          ${activeTab === 'settings' ? `
            <h2 style="font-size:1.2rem;margin-bottom:1rem;">تنظیمات حساب</h2>
            <p class="text-secondary" style="font-size:0.88rem;line-height:1.8;">تنظیمات اطلاع‌رسانی سفارش‌ها و تغییر رمز عبور امن پس از راه‌اندازی بک‌اند PHP/MySQL در این بخش در دسترس خواهد بود.</p>` : ''}
        </div>
      </div>`;

    root.querySelectorAll('[data-acc-tab]').forEach((b) =>
      b.addEventListener('click', () => { activeTab = b.dataset.accTab; render(); })
    );

    root.querySelector('#acc-logout-btn')?.addEventListener('click', async () => {
      try {
        await Api.post('/auth/logout', {});
      } catch (error) {
        showToast(error.message || 'خروج انجام نشد.', 'error');
        return;
      }
      serverAccount = null;
      serverOrders = [];
      Api.clearCsrf();
      showToast('از حساب کاربری خارج شدید.', 'info');
      render();
    });

    root.querySelector('#profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const updated = await Api.patch('/account', {
          name: document.getElementById('prof-name').value.trim(),
          phone: toEnglishDigits(document.getElementById('prof-phone').value.trim()),
          email: document.getElementById('prof-email').value.trim()
        });
        serverAccount = { ...serverAccount, ...updated, loggedIn: true };
        showToast('اطلاعات حساب با موفقیت ذخیره شد.', 'success');
        render();
      } catch (error) {
        showToast(error.message || 'ذخیره اطلاعات انجام نشد.', 'error');
      }
    });

    root.querySelector('#add-addr-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await Api.post('/account/addresses', {
          title: document.getElementById('ad-title').value.trim(),
          province: document.getElementById('ad-province').value.trim(),
          city: document.getElementById('ad-city').value.trim(),
          address: document.getElementById('ad-line').value.trim(),
          postalCode: toEnglishDigits(document.getElementById('ad-postal').value.trim())
        });
        serverAccount = { ...serverAccount, ...(await Api.get('/account')), loggedIn: true };
        showToast('نشانی جدید ذخیره شد.', 'success');
        render();
      } catch (error) {
        showToast(error.message || 'ثبت نشانی انجام نشد.', 'error');
      }
    });

    root.querySelectorAll('[data-del-addr]').forEach((b) =>
      b.addEventListener('click', async () => {
        try {
          await Api.delete(`/account/addresses/${encodeURIComponent(b.dataset.delAddr)}`);
          serverAccount = { ...serverAccount, ...(await Api.get('/account')), loggedIn: true };
          render();
        } catch (error) {
          showToast(error.message || 'حذف نشانی انجام نشد.', 'error');
        }
      })
    );

    root.querySelectorAll('[data-acc-unwish]').forEach((b) =>
      b.addEventListener('click', () => { toggleWishlist(b.dataset.accUnwish); render(); })
    );
  }

  render();
}
