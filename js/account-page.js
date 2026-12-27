/**
 * DENAVAND — Customer Account Placeholder
 * No simulated login or browser-stored customer identity is allowed.
 * Secure customer authentication and profile APIs will be implemented separately.
 */

export function initAccountPage() {
  const root = document.getElementById('account-root');
  if (!root) return;

  root.innerHTML = `
    <div class="container-narrow" style="max-width:620px;margin-inline:auto;">
      <section class="panel" style="text-align:center;padding:2rem;">
        <h2 style="font-size:1.25rem;margin-bottom:.75rem;">حساب کاربری دِناوند</h2>
        <p class="text-secondary" style="line-height:1.9;margin-bottom:1rem;">
          ورود، ثبت‌نام، نشانی‌ها و تاریخچه سفارش‌ها پس از راه‌اندازی احراز هویت امن و اتصال حساب مشتری به پایگاه داده فعال می‌شوند.
        </p>
        <div class="notice-bar notice-bar--warn" role="status">
          در حال حاضر ورود نمایشی انجام نمی‌شود و هیچ اطلاعات هویتی در مرورگر ذخیره نخواهد شد.
        </div>
        <a href="/pages/shop.html" class="btn btn-primary" style="margin-top:1.25rem;">بازگشت به فروشگاه</a>
      </section>
    </div>`;
}
