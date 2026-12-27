import { Store } from './storage.js';
import { restoreAdminSession, loginAdmin, saveAdminState } from './admin-api.js';
import { escapeHTML, showToast } from './utils.js';

export function startAdminAuth(mountAdmin) {
  const root = document.getElementById('admin-app');
  if (!root) return;

  const showLogin = (message = '') => {
    root.innerHTML =
      '<main style="min-height:100vh;display:grid;place-items:center;padding:1.25rem;">' +
        '<section class="panel" style="width:min(100%,440px);padding:2rem;">' +
          '<div style="text-align:center;margin-bottom:1.5rem;">' +
            '<div class="brand-logo-fa" style="font-size:1.2rem;">دِناوند</div>' +
            '<h1 style="font-size:1.35rem;margin:.5rem 0;">ورود امن به پنل مدیریت</h1>' +
            '<p class="text-muted" style="font-size:.85rem;">برای ادامه، اطلاعات مدیر را وارد کنید.</p>' +
          '</div>' +
          (message ? '<div class="notice-bar" role="alert" style="margin-bottom:1rem;">' + escapeHTML(message) + '</div>' : '') +
          '<form id="admin-login-form" style="display:grid;gap:1rem;">' +
            '<label class="field"><span>نام کاربری مدیر</span><input class="input" name="username" autocomplete="username" required maxlength="100" /></label>' +
            '<label class="field"><span>رمز عبور</span><input class="input" type="password" name="password" autocomplete="current-password" required minlength="14" /></label>' +
            '<button class="btn btn-primary" type="submit" id="admin-login-submit">ورود به پنل</button>' +
          '</form>' +
          '<p class="text-muted" style="font-size:.72rem;margin-top:1rem;text-align:center;">نشست امن و کوتاه‌مدت · اطلاعات از پایگاه داده سرور دریافت می‌شود.</p>' +
        '</section>' +
      '</main>';
    document.getElementById('admin-login-form')?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = document.getElementById('admin-login-submit');
      const data = new FormData(form);
      button.disabled = true;
      button.textContent = 'در حال بررسی...';
      try {
        const state = await loginAdmin(String(data.get('username') || ''), String(data.get('password') || ''));
        Store.enableRemoteAdmin(state, saveAdminState, () => showToast('ذخیره در سرور ناموفق بود؛ اتصال را بررسی کنید.', 'error'));
        mountAdmin();
      } catch (error) {
        const text = error.status === 429
          ? 'تعداد تلاش‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.'
          : error.status === 503
            ? 'اطلاعات ورود مدیر هنوز روی سرور تنظیم نشده است. ابتدا تنظیمات سرور را تکمیل کنید.'
            : error.status === 401
              ? 'نام کاربری یا رمز عبور صحیح نیست.'
              : 'ارتباط با سرور یا پایگاه داده ناموفق بود. وضعیت سرویس را بررسی کنید.';
        showLogin(text);
      }
    });
  };

  (async () => {
    try {
      const state = await restoreAdminSession();
      if (!state) return showLogin();
      Store.enableRemoteAdmin(state, saveAdminState, () => showToast('ذخیره در سرور ناموفق بود؛ اتصال را بررسی کنید.', 'error'));
      mountAdmin();
    } catch {
      showLogin('ارتباط با سرور برقرار نشد. سرور و پایگاه داده را بررسی کنید.');
    }
  })();
}
