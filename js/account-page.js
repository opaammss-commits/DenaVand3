/**
 * DENAVAND — Customer Account
 * Authentication and customer identity are owned by the server.
 */

let csrfToken = '';

async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || ('REQUEST_FAILED_' + response.status));
    error.status = response.status;
    throw error;
  }
  return payload;
}

function renderAuthForms(root, message = '') {
  root.innerHTML = '
    <div class="container-narrow" style="max-width:620px;margin-inline:auto;">
      <section class="panel" style="padding:2rem;">
        <h2 style="font-size:1.25rem;margin-bottom:.75rem;">ورود به حساب کاربری</h2>
        <form id="customer-login-form" class="form-stack">
          <label for="customer-login-phone">شماره موبایل</label>
          <input id="customer-login-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09123456789" required />
          <label for="customer-login-password">رمز عبور</label>
          <input id="customer-login-password" name="password" type="password" autocomplete="current-password" required />
          <button class="btn btn-primary" type="submit">ورود</button>
        </form>
        <div class="divider" style="margin:1.5rem 0;"></div>
        <h2 style="font-size:1.25rem;margin-bottom:.75rem;">ساخت حساب جدید</h2>
        <form id="customer-register-form" class="form-stack">
          <label for="customer-register-name">نام و نام خانوادگی</label>
          <input id="customer-register-name" name="name" autocomplete="name" maxlength="160" required />
          <label for="customer-register-phone">شماره موبایل</label>
          <input id="customer-register-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09123456789" required />
          <label for="customer-register-email">ایمیل (اختیاری)</label>
          <input id="customer-register-email" name="email" type="email" autocomplete="email" />
          <label for="customer-register-password">رمز عبور (حداقل ۱۲ کاراکتر)</label>
          <input id="customer-register-password" name="password" type="password" minlength="12" autocomplete="new-password" required />
          <button class="btn btn-primary" type="submit">ثبت‌نام</button>
        </form>
        <p id="customer-auth-message" class="notice-bar" role="status" style="margin-top:1rem;"></p>
        <p class="text-secondary" style="line-height:1.9;margin-top:1rem;">
          شماره موبایل پس از ثبت‌نام هنوز تأییدشده محسوب نمی‌شود؛ تأیید پیامکی پس از اتصال سرویس پیامک فعال خواهد شد.
        </p>
        <a href="/pages/shop.html" class="btn btn-secondary" style="margin-top:1rem;">بازگشت به فروشگاه</a>
      </section>
    </div>';
  const messageNode = root.querySelector('#customer-auth-message');
  messageNode.textContent = message;
  root.querySelector('#customer-login-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    messageNode.textContent = '';
    try {
      const result = await apiRequest('/api/customer/login', {
        method: 'POST',
        body: JSON.stringify({ phone: form.get('phone'), password: form.get('password') })
      });
      csrfToken = result.csrfToken;
      renderCustomerAccount(root, result.customer);
    } catch (error) {
      messageNode.textContent = error.message === 'INVALID_CREDENTIALS'
        ? 'شماره موبایل یا رمز عبور صحیح نیست.'
        : 'ورود انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید.';
    } finally {
      button.disabled = false;
    }
  });

  root.querySelector('#customer-register-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    messageNode.textContent = '';
    try {
      const result = await apiRequest('/api/customer/register', {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'), phone: form.get('phone'),
          email: form.get('email'), password: form.get('password')
        })
      });
      csrfToken = result.csrfToken;
      renderCustomerAccount(root, result.customer);
    } catch (error) {
      const messages = {
        CUSTOMER_ALREADY_EXISTS: 'برای این شماره موبایل قبلاً حساب ساخته شده است.',
        INVALID_PHONE: 'شماره موبایل معتبر نیست.',
        PASSWORD_POLICY_FAILED: 'رمز عبور باید حداقل ۱۲ کاراکتر باشد.'
      };
      messageNode.textContent = messages[error.message] || 'ثبت‌نام انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید.';
    } finally {
      button.disabled = false;
    }
  });
}

function renderCustomerAccount(root, customer) {
  root.innerHTML = '
    <div class="container-narrow" style="max-width:620px;margin-inline:auto;">
      <section class="panel" style="padding:2rem;">
        <h2 id="customer-account-title" style="font-size:1.25rem;margin-bottom:.75rem;"></h2>
        <p id="customer-account-phone" class="text-secondary"></p>
        <p id="customer-account-verification" class="notice-bar notice-bar--warn" role="status" style="margin-top:1rem;"></p>
        <button id="customer-logout" class="btn btn-secondary" type="button" style="margin-top:1.25rem;">خروج از حساب</button>
      </section>
    </div>';
  root.querySelector('#customer-account-title').textContent = 'سلام ' + customer.name;
  root.querySelector('#customer-account-phone').textContent = customer.phone;
  root.querySelector('#customer-account-verification').textContent = customer.phoneVerified
    ? 'شماره موبایل تأیید شده است.'
    : 'شماره موبایل هنوز تأیید نشده است؛ تأیید پیامکی در مرحله اتصال پنل پیامک فعال می‌شود.';
  root.querySelector('#customer-logout').addEventListener('click', async event => {
    event.currentTarget.disabled = true;
    try {
      await apiRequest('/api/customer/logout', {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrfToken }
      });
      csrfToken = '';
      renderAuthForms(root, 'از حساب کاربری خارج شدید.');
    } catch {
      event.currentTarget.disabled = false;
    }
  });
}

export async function initAccountPage() {
  const root = document.getElementById('account-root');
  if (!root) return;
  try {
    const session = await apiRequest('/api/customer/session');
    csrfToken = session.csrfToken;
    renderCustomerAccount(root, session.customer);
  } catch (error) {
    if (error.status === 401) renderAuthForms(root);
    else renderAuthForms(root, 'ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.');
  }
}
