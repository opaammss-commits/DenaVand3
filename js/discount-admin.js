/**
 * DENAVAND — Advanced Discount Management System (Admin Module)
 * Sidebar section: «سیستم تخفیف پیشرفته»
 * Sub-tabs: Overview · Campaigns · Coupons · Stacking Rules · Analytics
 * Strictly matches DENAVAND Dark / Light / Dim themes & full Persian RTL.
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import { DEMO_CUSTOMERS } from '../data/admin-demo.js';
import {
  escapeHTML,
  formatToman,
  showToast,
  toEnglishDigits,
  toPersianDigits
} from './utils.js';
import {
  CAMPAIGN_STATUS_META,
  DISCOUNT_APPLICATION_LABELS,
  DISCOUNT_SCOPE_LABELS,
  DISCOUNT_TYPE_LABELS,
  computeCampaignStatus,
  computeDiscountAnalytics,
  generateBulkCoupons,
  generateCouponCode,
  getEffectiveCampaignUsedCount,
  getEffectiveCouponUsedCount,
  normalizeCampaign,
  normalizeCode,
  normalizePhone,
  toNonNegativeInt
} from './discount-engine.js';

let activeTab = 'overview';
let editingCampaignId = null;
let campaignFilters = { query: '', status: 'all', mode: 'all' };
let couponFilters = { query: '', campaignId: 'all', status: 'all' };
let lastBulkGenerated = [];

function maskPhone(phone) {
  const digits = normalizePhone(phone);
  if (digits.length >= 10) {
    return toPersianDigits(`${digits.slice(0, 4)}***${digits.slice(-3)}`);
  }
  return phone ? toPersianDigits(String(phone)) : '—';
}

function formatDateTimeFa(iso) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch {
    return String(iso).slice(0, 16);
  }
}

function formatScheduleLabel(camp) {
  const hasStart = Boolean(camp.startDate);
  const hasEnd = Boolean(camp.endDate);
  if (!hasStart && !hasEnd) return 'بدون محدودیت زمانی';
  const start = hasStart ? `${camp.startDate} ${camp.startTime || '00:00'}` : 'فوری';
  const end = hasEnd ? `${camp.endDate} ${camp.endTime || '23:59'}` : 'نامحدود';
  return `${start} ← ${end}`;
}

function getAllCustomerChoices() {
  const map = new Map();
  for (const c of DEMO_CUSTOMERS) {
    const key = c.email || c.id;
    map.set(key, {
      token: c.email || c.id,
      id: c.id,
      label: c.name,
      sub: c.email || c.city || ''
    });
  }
  const orders = Store.getOrders();
  for (const o of orders) {
    const phone = normalizePhone(o.phone);
    if (!phone) continue;
    if ([...map.values()].some((x) => normalizePhone(x.token) === phone)) continue;
    if (!map.has(phone)) {
      map.set(phone, {
        token: phone,
        id: o.customerId || phone,
        label: o.customer || 'مشتری فروشگاه',
        sub: maskPhone(phone)
      });
    }
  }
  return [...map.values()];
}

function getAllExistingCodes(campaigns) {
  const codes = [];
  for (const c of campaigns) {
    for (const cp of (Array.isArray(c.coupons) ? c.coupons : [])) {
      if (cp?.code) codes.push(normalizeCode(cp.code));
    }
  }
  return codes;
}

async function copyText(text) {
  const clean = String(text || '');
  if (!clean) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(clean);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = clean;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function createBlankCampaignDraft() {
  return normalizeCampaign({
    id: '',
    title: '',
    description: '',
    application: 'coupon',
    type: 'percent',
    value: 10,
    maxDiscountAmount: 500000,
    scope: 'store',
    active: true,
    stackable: false,
    priority: 10,
    minOrderAmount: 0,
    minQuantity: 1,
    startDate: '',
    startTime: '00:00',
    endDate: '',
    endTime: '23:59',
    maxTotalUsage: 0,
    maxUsagePerCustomer: 0,
    firstPurchaseOnly: false,
    eligibleProducts: [],
    excludedProducts: [],
    eligibleCategories: [],
    eligibleCustomers: [],
    coupons: []
  });
}

function renderStatusBadge(status) {
  const meta = CAMPAIGN_STATUS_META[status] || CAMPAIGN_STATUS_META.inactive;
  const cls = meta.tone === 'muted' ? 'dm-badge dm-badge--muted' : `dm-badge dm-badge--${meta.tone}`;
  return `<span class="${cls}">${meta.label}</span>`;
}

function renderUsageBar(used, max) {
  const u = toNonNegativeInt(used, 0);
  const m = toNonNegativeInt(max, 0);
  if (m <= 0) {
    return `<span class="tabular text-muted" style="font-size:0.78rem;">${toPersianDigits(u)} / نامحدود</span>`;
  }
  const pct = Math.min(100, Math.round((u / m) * 100));
  return `
    <div class="dm-usage-cell">
      <div class="tabular" style="font-size:0.76rem;">${toPersianDigits(u)} / ${toPersianDigits(m)}</div>
      <div class="dm-progress"><span style="width:${pct}%;"></span></div>
    </div>`;
}

export function renderAdvancedDiscountsSection(el, ctx = {}) {
  const tabs = [
    { id: 'overview', label: 'نمای کلی', icon: ICONS.grid },
    { id: 'campaigns', label: 'کمپین‌های تخفیف', icon: ICONS.tag },
    { id: 'coupons', label: 'مدیریت کوپن‌ها', icon: ICONS.percent },
    { id: 'stacking', label: 'قوانین ترکیب', icon: ICONS.layers },
    { id: 'analytics', label: 'تحلیل و گزارش', icon: ICONS.barChart }
  ];

  el.innerHTML = `
    <div class="dm-shell">
      <div class="dm-header-bar">
        <div>
          <p class="text-muted" style="font-size:0.84rem;margin:0;">
            مدیریت یکپارچه کمپین‌های درصدی، مبلغ ثابت، خودکار، کدهای کوپن، محدودیت‌های پیشرفته و قوانین ترکیب تخفیف در دِناوند.
          </p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="dm-quick-new-btn">
          ${ICONS.plus}
          <span>ایجاد کمپین جدید</span>
        </button>
      </div>

      <div class="dm-tabs" role="tablist" aria-label="بخش‌های سیستم تخفیف پیشرفته">
        ${tabs.map((t) => `
          <button type="button" role="tab" aria-selected="${t.id === activeTab}" class="dm-tab ${t.id === activeTab ? 'active' : ''}" data-dm-tab="${t.id}">
            ${t.icon}
            <span>${t.label}</span>
          </button>`).join('')}
      </div>

      <div id="dm-tab-content"></div>
    </div>`;

  el.querySelectorAll('[data-dm-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.dmTab;
      editingCampaignId = null;
      renderAdvancedDiscountsSection(el, ctx);
    });
  });

  el.querySelector('#dm-quick-new-btn')?.addEventListener('click', () => {
    activeTab = 'campaigns';
    editingCampaignId = '__new__';
    renderAdvancedDiscountsSection(el, ctx);
  });

  const body = el.querySelector('#dm-tab-content');
  if (editingCampaignId) {
    renderCampaignEditor(body, el, ctx);
    return;
  }

  switch (activeTab) {
    case 'overview': renderOverviewTab(body, el, ctx); break;
    case 'campaigns': renderCampaignsTab(body, el, ctx); break;
    case 'coupons': renderCouponsTab(body, el, ctx); break;
    case 'stacking': renderStackingTab(body, el, ctx); break;
    case 'analytics': renderAnalyticsTab(body, el, ctx); break;
  }
}

/* ----------------------------- 1. OVERVIEW ----------------------------- */
function renderOverviewTab(body, rootEl, ctx) {
  const campaigns = Store.getDiscountCampaigns();
  const usageLog = Store.getDiscountUsageLog();
  const orders = Store.getOrders();
  const settings = Store.getDiscountSettings();
  const stats = computeDiscountAnalytics({ campaigns, usageLog, orders });

  body.innerHTML = `
    <div class="dm-kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">کل کمپین‌ها</div>
        <div class="kpi-value">${toPersianDigits(stats.totalCampaigns)}</div>
        <div class="kpi-sub">${toPersianDigits(stats.inactiveCampaigns)} غیرفعال</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">کمپین‌های فعال</div>
        <div class="kpi-value text-success">${toPersianDigits(stats.activeCampaigns)}</div>
        <div class="kpi-sub">قابل اعمال روی سفارش‌ها</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">زمان‌بندی‌شده</div>
        <div class="kpi-value" style="color:var(--info-color, #4f86c6);">${toPersianDigits(stats.scheduledCampaigns)}</div>
        <div class="kpi-sub">در انتظار تاریخ شروع</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">منقضی‌شده</div>
        <div class="kpi-value text-error">${toPersianDigits(stats.expiredCampaigns)}</div>
        <div class="kpi-sub">پایان بازه زمانی</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">مجموع تخفیف اعطاشده</div>
        <div class="kpi-value" style="font-size:1.25rem;">${formatToman(stats.totalDiscountGranted)}</div>
        <div class="kpi-sub">${toPersianDigits(stats.totalUsageCount)} بار استفاده</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">سفارش‌های دارای تخفیف</div>
        <div class="kpi-value">${toPersianDigits(stats.ordersWithDiscount)}</div>
        <div class="kpi-sub">درآمد: ${formatToman(stats.revenueGenerated)}</div>
      </div>
    </div>

    <div class="admin-grid-2">
      <div class="panel">
        <div class="dm-panel-head">
          <h3>موفق‌ترین کمپین‌های تخفیف</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-dm-go="analytics">گزارش کامل</button>
        </div>
        ${stats.topCampaigns.length ? `
          <div class="table-wrap">
            <table class="admin-table" style="min-width:520px;">
              <thead>
                <tr>
                  <th>عنوان کمپین</th>
                  <th>وضعیت</th>
                  <th>تعداد استفاده</th>
                  <th>مجموع تخفیف</th>
                  <th>درآمد ایجادشده</th>
                </tr>
              </thead>
              <tbody>
                ${stats.topCampaigns.map((c) => `
                  <tr>
                    <td><strong>${escapeHTML(c.title)}</strong><div class="text-muted" style="font-size:0.72rem;">${DISCOUNT_APPLICATION_LABELS[c.application] || ''}</div></td>
                    <td>${renderStatusBadge(c.status)}</td>
                    <td class="tabular">${toPersianDigits(c.usageCount)}</td>
                    <td class="tabular">${formatToman(c.discountValue)}</td>
                    <td class="tabular">${formatToman(c.revenue)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : `<div class="empty-state"><p>هنوز کمپینی ثبت نشده است.</p></div>`}
      </div>

      <div class="panel" style="display:flex;flex-direction:column;gap:0.9rem;">
        <h3 style="font-size:1rem;margin:0;">وضعیت قوانین ترکیب</h3>
        <div class="dm-rule-summary">
          <div class="summary-row"><span>ترکیب هم‌زمان تخفیف‌ها</span><strong class="${settings.allowStacking ? 'text-success' : 'text-muted'}">${settings.allowStacking ? `مجاز (حداکثر ${toPersianDigits(settings.maxStackedDiscounts)})` : 'غیرمجاز'}</strong></div>
          <div class="summary-row"><span>جلوگیری از تخفیف مضاعف</span><strong class="${settings.preventAlreadyDiscounted ? 'text-success' : 'text-muted'}">${settings.preventAlreadyDiscounted ? 'فعال' : 'غیرفعال'}</strong></div>
          <div class="summary-row"><span>شیوه محاسبه ترکیبی</span><strong>${settings.stackMode === 'additive' ? 'تجمیعی روی مبلغ پایه' : 'متوالی (پله‌ای)'}</strong></div>
        </div>
        <div style="display:flex;flex-direction:column;gap:0.5rem;margin-top:auto;">
          <button type="button" class="btn btn-secondary btn-sm btn-block" data-dm-go="coupons">${ICONS.percent}<span>مدیریت و تولید انبوه کوپن</span></button>
          <button type="button" class="btn btn-outline btn-sm btn-block" data-dm-go="stacking">${ICONS.layers}<span>ویرایش قوانین ترکیب و اولویت</span></button>
        </div>
      </div>
    </div>

    <div class="notice-bar" style="font-size:0.8rem;">
      یادداشت معماری: این نسخه در محیط فرانت‌اند Vite ذخیره می‌شود و از مخزن <strong>Store (localStorage)</strong> استفاده می‌کند. تمامی اعتبارسنجی‌ها و محاسبات در ماژول مستقل <code>/js/discount-engine.js</code> پیاده‌سازی شده‌اند تا هنگام اتصال به سرور PHP/MySQL یا Node/Express بدون تغییر ساختار رابط کاربری به سمت سرور منتقل شوند.
    </div>`;

  body.querySelectorAll('[data-dm-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.dmGo;
      renderAdvancedDiscountsSection(rootEl, ctx);
    });
  });
}

/* ----------------------------- 2. CAMPAIGNS LIST ----------------------------- */
function renderCampaignsTab(body, rootEl, ctx) {
  const campaigns = Store.getDiscountCampaigns();
  const usageLog = Store.getDiscountUsageLog();
  const q = campaignFilters.query.trim().toLowerCase();

  const filtered = campaigns
    .map((c) => ({ ...c, _status: computeCampaignStatus(c) }))
    .filter((c) => {
      if (campaignFilters.status !== 'all' && c._status !== campaignFilters.status) return false;
      if (campaignFilters.mode !== 'all' && c.application !== campaignFilters.mode) return false;
      if (q) {
        const hay = `${c.title} ${c.description} ${(c.coupons || []).map((x) => x.code).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (a.priority || 10) - (b.priority || 10));

  body.innerHTML = `
    <div class="panel" style="margin-bottom:1rem;">
      <div class="dm-filter-row">
        <input id="dm-camp-search" class="input" placeholder="جستجوی عنوان یا کد کوپن..." value="${escapeHTML(campaignFilters.query)}" />
        <select id="dm-camp-status" class="select">
          <option value="all" ${campaignFilters.status === 'all' ? 'selected' : ''}>همه وضعیت‌ها</option>
          <option value="active" ${campaignFilters.status === 'active' ? 'selected' : ''}>فعال</option>
          <option value="scheduled" ${campaignFilters.status === 'scheduled' ? 'selected' : ''}>زمان‌بندی‌شده</option>
          <option value="expired" ${campaignFilters.status === 'expired' ? 'selected' : ''}>منقضی‌شده</option>
          <option value="inactive" ${campaignFilters.status === 'inactive' ? 'selected' : ''}>غیرفعال</option>
        </select>
        <select id="dm-camp-mode" class="select">
          <option value="all" ${campaignFilters.mode === 'all' ? 'selected' : ''}>همه نوع‌ها</option>
          <option value="coupon" ${campaignFilters.mode === 'coupon' ? 'selected' : ''}>با کد کوپن</option>
          <option value="automatic" ${campaignFilters.mode === 'automatic' ? 'selected' : ''}>خودکار (بدون کد)</option>
        </select>
        <button type="button" class="btn btn-primary btn-sm" id="dm-new-camp-btn">${ICONS.plus}<span>کمپین جدید</span></button>
      </div>
    </div>

    ${filtered.length ? `
      <div class="table-wrap">
        <table class="admin-table" style="min-width:900px;">
          <thead>
            <tr>
              <th>اولویت</th>
              <th>عنوان و محدوده</th>
              <th>نوع / مقدار</th>
              <th>زمان‌بندی</th>
              <th>مصرف</th>
              <th>وضعیت</th>
              <th>عملیات</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((c) => {
              const used = getEffectiveCampaignUsedCount(c, usageLog);
              const valLabel = c.type === 'percent'
                ? `${toPersianDigits(c.value)}٪${c.maxDiscountAmount > 0 ? `<div class="text-muted" style="font-size:0.7rem;">سقف: ${formatToman(c.maxDiscountAmount)}</div>` : ''}`
                : formatToman(c.value);
              return `
                <tr>
                  <td><span class="dm-priority-badge tabular">#${toPersianDigits(c.priority || 10)}</span></td>
                  <td>
                    <strong>${escapeHTML(c.title)}</strong>
                    <div class="text-muted" style="font-size:0.72rem;margin-top:2px;">
                      ${DISCOUNT_APPLICATION_LABELS[c.application]} · ${DISCOUNT_SCOPE_LABELS[c.scope]}
                      ${c.stackable ? ' · <span class="text-brand">قابل ترکیب</span>' : ''}
                      ${c.firstPurchaseOnly ? ' · خرید اول' : ''}
                    </div>
                  </td>
                  <td class="tabular">${valLabel}</td>
                  <td class="mono" style="font-size:0.74rem;direction:ltr;text-align:right;">${escapeHTML(formatScheduleLabel(c))}</td>
                  <td>${renderUsageBar(used, c.maxTotalUsage)}</td>
                  <td>${renderStatusBadge(c._status)}</td>
                  <td>
                    <div class="dm-row-actions">
                      <button type="button" class="btn btn-ghost btn-sm" data-camp-edit="${escapeHTML(c.id)}">ویرایش</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-camp-toggle="${escapeHTML(c.id)}">${c.active ? 'غیرفعال' : 'فعال'}</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-camp-dup="${escapeHTML(c.id)}">کپی</button>
                      <button type="button" class="btn btn-ghost btn-sm text-error" data-camp-del="${escapeHTML(c.id)}">حذف</button>
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>` : `<div class="empty-state"><h3>کمپینی با این فیلتر پیدا نشد</h3><p>یک کمپین تخفیف جدید ایجاد کنید یا فیلترها را تغییر دهید.</p></div>`}`;

  body.querySelector('#dm-camp-search')?.addEventListener('input', (e) => {
    campaignFilters.query = e.target.value;
    clearTimeout(body.__dmSearchTimer);
    body.__dmSearchTimer = setTimeout(() => renderCampaignsTab(body, rootEl, ctx), 180);
  });
  body.querySelector('#dm-camp-status')?.addEventListener('change', (e) => {
    campaignFilters.status = e.target.value;
    renderCampaignsTab(body, rootEl, ctx);
  });
  body.querySelector('#dm-camp-mode')?.addEventListener('change', (e) => {
    campaignFilters.mode = e.target.value;
    renderCampaignsTab(body, rootEl, ctx);
  });
  body.querySelector('#dm-new-camp-btn')?.addEventListener('click', () => {
    editingCampaignId = '__new__';
    renderAdvancedDiscountsSection(rootEl, ctx);
  });

  body.querySelectorAll('[data-camp-edit]').forEach((b) =>
    b.addEventListener('click', () => {
      editingCampaignId = b.dataset.campEdit;
      renderAdvancedDiscountsSection(rootEl, ctx);
    })
  );

  body.querySelectorAll('[data-camp-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      const next = Store.getDiscountCampaigns().map((c) =>
        c.id === b.dataset.campToggle ? { ...c, active: !c.active, updatedAt: new Date().toISOString() } : c
      );
      Store.setDiscountCampaigns(next);
      showToast('وضعیت کمپین به‌روزرسانی شد.', 'success');
      renderCampaignsTab(body, rootEl, ctx);
    })
  );

  body.querySelectorAll('[data-camp-dup]').forEach((b) =>
    b.addEventListener('click', () => {
      const list = Store.getDiscountCampaigns();
      const orig = list.find((c) => c.id === b.dataset.campDup);
      if (!orig) return;
      const existing = new Set(getAllExistingCodes(list));
      const newCoupons = (orig.coupons || []).map((cp) => {
        let code = `${normalizeCode(cp.code)}-COPY`;
        let n = 1;
        while (existing.has(code)) {
          n++;
          code = `${normalizeCode(cp.code)}-C${n}`;
        }
        existing.add(code);
        return { code, active: false, maxUsage: cp.maxUsage || 0, usedCount: 0, createdAt: new Date().toISOString() };
      });
      const copy = normalizeCampaign({
        ...structuredClone(orig),
        id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `${orig.title} (کپی)`,
        active: false,
        usedCount: 0,
        ordersCount: 0,
        totalDiscountGranted: 0,
        revenueGenerated: 0,
        coupons: newCoupons
      });
      list.unshift(copy);
      Store.setDiscountCampaigns(list);
      showToast('کمپین با وضعیت غیرفعال کپی شد.', 'success');
      renderCampaignsTab(body, rootEl, ctx);
    })
  );

  body.querySelectorAll('[data-camp-del]').forEach((b) =>
    b.addEventListener('click', () => {
      const targetId = b.dataset.campDel;
      const next = Store.getDiscountCampaigns().filter((c) => c.id !== targetId);
      Store.setDiscountCampaigns(next);
      showToast('کمپین تخفیف حذف شد.', 'info');
      renderCampaignsTab(body, rootEl, ctx);
    })
  );
}

/* ----------------------------- 2B. CAMPAIGN EDITOR ----------------------------- */
function renderCampaignEditor(body, rootEl, ctx) {
  const allCampaigns = Store.getDiscountCampaigns();
  const isNew = editingCampaignId === '__new__';
  const existing = isNew ? null : allCampaigns.find((c) => c.id === editingCampaignId);
  const draft = existing ? structuredClone(existing) : createBlankCampaignDraft();

  const products = Store.getProducts();
  const categories = Store.getCategories();
  const customers = getAllCustomerChoices();

  let draftCoupons = Array.isArray(draft.coupons) ? structuredClone(draft.coupons) : [];

  function drawChecklist(name, items, selectedSet, query = '') {
    const q = query.trim().toLowerCase();
    const list = q ? items.filter((it) => `${it.label} ${it.sub || ''}`.toLowerCase().includes(q)) : items;
    if (!list.length) return `<div class="text-muted" style="font-size:0.78rem;padding:0.5rem;">موردی یافت نشد.</div>`;
    return list.map((it) => `
      <label class="dm-check-item">
        <input type="checkbox" data-pick="${name}" value="${escapeHTML(it.id)}" ${selectedSet.has(it.id) ? 'checked' : ''} />
        <span>
          <strong>${escapeHTML(it.label)}</strong>
          ${it.sub ? `<small class="text-muted">${escapeHTML(it.sub)}</small>` : ''}
        </span>
      </label>`).join('');
  }

  const selProducts = new Set((draft.eligibleProducts || []).map(String));
  const selExcluded = new Set((draft.excludedProducts || []).map(String));
  const selCats = new Set((draft.eligibleCategories || []).map(String));
  const selCustomers = new Set((draft.eligibleCustomers || []).map(String));

  const productItems = products.map((p) => ({ id: String(p.id), label: p.title, sub: `${p.code || ''} · ${formatToman(p.price)}` }));
  const catItems = categories.map((c) => ({ id: String(c.slug || c.id), label: c.name, sub: c.slug || c.id }));
  const custItems = customers.map((c) => ({ id: String(c.token), label: c.label, sub: c.sub }));

  body.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <div class="dm-panel-head" style="margin-bottom:1rem;">
        <div>
          <h3 style="margin:0;">${isNew ? 'ایجاد کمپین تخفیف جدید' : `ویرایش کمپین: ${escapeHTML(draft.title)}`}</h3>
          <p class="text-muted" style="font-size:0.78rem;margin:0.2rem 0 0;">تمامی شرایط، زمان‌بندی، سقف مصرف و محدوده کالاها را به‌دقت تنظیم کنید.</p>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="dm-ed-cancel">بازگشت به فهرست</button>
      </div>

      <form id="dm-campaign-form" class="dm-editor-grid">
        <!-- Main Info -->
        <div class="dm-section-card">
          <h4>۱. مشخصات اصلی و نوع تخفیف</h4>
          <div class="form-grid">
            <div class="field span-2">
              <label for="dm-title">عنوان کمپین *</label>
              <input id="dm-title" class="input" required value="${escapeHTML(draft.title)}" placeholder="مثلاً: تخفیف افتتاحیه بهار" />
            </div>
            <div class="field span-2">
              <label for="dm-desc">توضیحات داخلی</label>
              <textarea id="dm-desc" class="textarea" rows="2" placeholder="یادداشت برای مدیریت یا شرح کمپین...">${escapeHTML(draft.description || '')}</textarea>
            </div>
            <div class="field">
              <label for="dm-app">شیوه اعمال</label>
              <select id="dm-app" class="select">
                <option value="coupon" ${draft.application === 'coupon' ? 'selected' : ''}>با کد کوپن</option>
                <option value="automatic" ${draft.application === 'automatic' ? 'selected' : ''}>خودکار (بدون نیاز به کد)</option>
              </select>
            </div>
            <div class="field">
              <label for="dm-scope">محدوده تخفیف</label>
              <select id="dm-scope" class="select">
                <option value="store" ${draft.scope === 'store' ? 'selected' : ''}>کل فروشگاه</option>
                <option value="products" ${draft.scope === 'products' ? 'selected' : ''}>محصولات منتخب</option>
                <option value="categories" ${draft.scope === 'categories' ? 'selected' : ''}>دسته‌بندی‌های منتخب</option>
              </select>
            </div>
            <div class="field">
              <label for="dm-type">نوع محاسبه</label>
              <select id="dm-type" class="select">
                <option value="percent" ${draft.type === 'percent' ? 'selected' : ''}>درصدی (٪)</option>
                <option value="fixed" ${draft.type === 'fixed' ? 'selected' : ''}>مبلغ ثابت (تومان)</option>
              </select>
            </div>
            <div class="field">
              <label for="dm-value">مقدار تخفیف *</label>
              <input id="dm-value" type="number" min="1" class="input mono" required value="${escapeHTML(String(draft.value || 10))}" />
            </div>
            <div class="field" id="dm-cap-wrap" style="${draft.type === 'fixed' ? 'display:none;' : ''}">
              <label for="dm-cap">سقف مبلغ تخفیف (تومان — ۰ = نامحدود)</label>
              <input id="dm-cap" type="number" min="0" class="input mono" value="${escapeHTML(String(draft.maxDiscountAmount || 0))}" />
            </div>
            <div class="field">
              <label for="dm-priority">اولویت اجرا (عدد کمتر = اولویت بالاتر)</label>
              <input id="dm-priority" type="number" min="1" max="999" class="input mono" value="${escapeHTML(String(draft.priority || 10))}" />
            </div>
          </div>
          <div class="dm-toggle-row">
            <label class="check-label"><input type="checkbox" id="dm-active" ${draft.active ? 'checked' : ''} /><span>کمپین فعال باشد</span></label>
            <label class="check-label"><input type="checkbox" id="dm-stackable" ${draft.stackable ? 'checked' : ''} /><span>قابل ترکیب با تخفیف‌های دیگر</span></label>
            <label class="check-label"><input type="checkbox" id="dm-first-only" ${draft.firstPurchaseOnly ? 'checked' : ''} /><span>فقط برای اولین خرید مشتری</span></label>
          </div>
        </div>

        <!-- Conditions & Schedule -->
        <div class="dm-section-card">
          <h4>۲. شرایط، محدودیت‌ها و زمان‌بندی</h4>
          <div class="form-grid">
            <div class="field">
              <label for="dm-min-order">حداقل مبلغ سبد خرید (تومان)</label>
              <input id="dm-min-order" type="number" min="0" class="input mono" value="${escapeHTML(String(draft.minOrderAmount || 0))}" />
            </div>
            <div class="field">
              <label for="dm-min-qty">حداقل تعداد کالای مشمول</label>
              <input id="dm-min-qty" type="number" min="1" class="input mono" value="${escapeHTML(String(draft.minQuantity || 1))}" />
            </div>
            <div class="field">
              <label for="dm-max-total">حداکثر استفاده کل (۰ = نامحدود)</label>
              <input id="dm-max-total" type="number" min="0" class="input mono" value="${escapeHTML(String(draft.maxTotalUsage || 0))}" />
            </div>
            <div class="field">
              <label for="dm-max-cust">حداکثر استفاده به ازای هر مشتری (۰ = نامحدود)</label>
              <input id="dm-max-cust" type="number" min="0" class="input mono" value="${escapeHTML(String(draft.maxUsagePerCustomer || 0))}" />
            </div>
            <div class="field">
              <label for="dm-start-date">تاریخ شروع (اختیاری)</label>
              <input id="dm-start-date" type="date" class="input mono" value="${escapeHTML(draft.startDate || '')}" />
            </div>
            <div class="field">
              <label for="dm-start-time">ساعت شروع</label>
              <input id="dm-start-time" type="time" class="input mono" value="${escapeHTML(draft.startTime || '00:00')}" />
            </div>
            <div class="field">
              <label for="dm-end-date">تاریخ پایان / انقضا (اختیاری)</label>
              <input id="dm-end-date" type="date" class="input mono" value="${escapeHTML(draft.endDate || '')}" />
            </div>
            <div class="field">
              <label for="dm-end-time">ساعت پایان</label>
              <input id="dm-end-time" type="time" class="input mono" value="${escapeHTML(draft.endTime || '23:59')}" />
            </div>
          </div>
        </div>

        <!-- Inline Coupon Codes -->
        <div class="dm-section-card span-2" id="dm-coupons-section" style="${draft.application === 'automatic' ? 'display:none;' : ''}">
          <h4>۳. کدهای کوپن این کمپین</h4>
          <div class="dm-coupon-add-row">
            <input id="dm-ed-cp-code" class="input mono" placeholder="کد دلخواه (مثلاً SPRING15)" />
            <input id="dm-ed-cp-max" type="number" min="0" class="input mono" placeholder="سقف (۰ = نامحدود)" style="max-width:165px;" />
            <button type="button" class="btn btn-secondary btn-sm" id="dm-ed-cp-rand">تولید خودکار</button>
            <button type="button" class="btn btn-primary btn-sm" id="dm-ed-cp-add">افزودن کد</button>
          </div>
          <div id="dm-ed-cp-list" class="dm-chip-list"></div>
        </div>

        <!-- Targeting Pickers -->
        <div class="dm-section-card">
          <h4>۴. محصولات مشمول</h4>
          <input type="text" class="input" data-pick-search="products" placeholder="جستجو در محصولات..." style="margin-bottom:0.5rem;" />
          <div class="dm-checklist" id="dm-list-products">${drawChecklist('products', productItems, selProducts)}</div>
        </div>

        <div class="dm-section-card">
          <h4>۵. محصولات مستثنی (بدون تخفیف)</h4>
          <input type="text" class="input" data-pick-search="excluded" placeholder="جستجو در محصولات..." style="margin-bottom:0.5rem;" />
          <div class="dm-checklist" id="dm-list-excluded">${drawChecklist('excluded', productItems, selExcluded)}</div>
        </div>

        <div class="dm-section-card">
          <h4>۶. دسته‌بندی‌های مشمول</h4>
          <div class="dm-checklist" id="dm-list-categories">${drawChecklist('categories', catItems, selCats)}</div>
        </div>

        <div class="dm-section-card">
          <h4>۷. مشتریان مجاز (خالی = همه مشتریان)</h4>
          <input type="text" class="input" data-pick-search="customers" placeholder="جستجوی نام، ایمیل یا شماره..." style="margin-bottom:0.5rem;" />
          <div class="dm-checklist" id="dm-list-customers">${drawChecklist('customers', custItems, selCustomers)}</div>
        </div>

        <div class="span-2 dm-editor-footer">
          <button type="submit" class="btn btn-primary">${isNew ? 'ذخیره و ایجاد کمپین' : 'ذخیره تغییرات کمپین'}</button>
          <button type="button" class="btn btn-outline" id="dm-ed-cancel-2">انصراف</button>
        </div>
      </form>
    </div>`;

  function renderDraftCoupons() {
    const wrap = body.querySelector('#dm-ed-cp-list');
    if (!wrap) return;
    if (!draftCoupons.length) {
      wrap.innerHTML = `<span class="text-muted" style="font-size:0.78rem;">هنوز کدی اضافه نشده است. می‌توانید یک کد دلخواه وارد کنید یا دکمه «تولید خودکار» را بزنید.</span>`;
      return;
    }
    wrap.innerHTML = draftCoupons.map((cp, idx) => `
      <span class="dm-coupon-chip ${cp.active ? '' : 'is-off'}">
        <strong class="mono">${escapeHTML(cp.code)}</strong>
        <small class="text-muted">${cp.maxUsage > 0 ? `سقف ${toPersianDigits(cp.maxUsage)}` : 'نامحدود'}</small>
        <button type="button" data-dcp-toggle="${idx}" title="فعال/غیرفعال">${cp.active ? '●' : '○'}</button>
        <button type="button" data-dcp-del="${idx}" aria-label="حذف">${ICONS.close}</button>
      </span>`).join('');
    wrap.querySelectorAll('[data-dcp-toggle]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.dcpToggle);
        draftCoupons[i].active = !draftCoupons[i].active;
        renderDraftCoupons();
      })
    );
    wrap.querySelectorAll('[data-dcp-del]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.dcpDel);
        draftCoupons.splice(i, 1);
        renderDraftCoupons();
      })
    );
  }
  renderDraftCoupons();

  // Dynamic UI toggles
  body.querySelector('#dm-app')?.addEventListener('change', (e) => {
    body.querySelector('#dm-coupons-section').style.display = e.target.value === 'automatic' ? 'none' : '';
  });
  body.querySelector('#dm-type')?.addEventListener('change', (e) => {
    body.querySelector('#dm-cap-wrap').style.display = e.target.value === 'fixed' ? 'none' : '';
  });

  // Coupon inline add / random
  body.querySelector('#dm-ed-cp-rand')?.addEventListener('click', () => {
    const code = generateCouponCode({ prefix: 'DNV', length: 6 });
    body.querySelector('#dm-ed-cp-code').value = code;
  });
  body.querySelector('#dm-ed-cp-add')?.addEventListener('click', () => {
    const codeInput = body.querySelector('#dm-ed-cp-code');
    const maxInput = body.querySelector('#dm-ed-cp-max');
    const code = normalizeCode(codeInput.value);
    if (!code) {
      showToast('کد کوپن معتبر وارد کنید.', 'error');
      return;
    }
    const existingOtherCodes = getAllExistingCodes(allCampaigns.filter((c) => c.id !== draft.id));
    if (draftCoupons.some((x) => normalizeCode(x.code) === code) || existingOtherCodes.includes(code)) {
      showToast('این کد کوپن قبلاً ثبت شده است.', 'error');
      return;
    }
    draftCoupons.push({
      code,
      active: true,
      maxUsage: toNonNegativeInt(maxInput.value, 0),
      usedCount: 0,
      createdAt: new Date().toISOString()
    });
    codeInput.value = '';
    maxInput.value = '';
    renderDraftCoupons();
  });

  // Searchable checklists keeping selections intact
  const syncPickedSet = (name, set) => {
    body.querySelectorAll(`[data-pick="${name}"]`).forEach((cb) => {
      if (cb.checked) set.add(cb.value);
      else set.delete(cb.value);
    });
  };
  body.addEventListener('change', (e) => {
    const pick = e.target?.dataset?.pick;
    if (!pick) return;
    const map = { products: selProducts, excluded: selExcluded, categories: selCats, customers: selCustomers };
    if (!map[pick]) return;
    if (e.target.checked) map[pick].add(e.target.value);
    else map[pick].delete(e.target.value);
  });
  body.querySelectorAll('[data-pick-search]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const target = inp.dataset.pickSearch;
      if (target === 'products') {
        body.querySelector('#dm-list-products').innerHTML = drawChecklist('products', productItems, selProducts, inp.value);
      } else if (target === 'excluded') {
        body.querySelector('#dm-list-excluded').innerHTML = drawChecklist('excluded', productItems, selExcluded, inp.value);
      } else if (target === 'customers') {
        body.querySelector('#dm-list-customers').innerHTML = drawChecklist('customers', custItems, selCustomers, inp.value);
      }
    });
  });

  const cancel = () => {
    editingCampaignId = null;
    renderAdvancedDiscountsSection(rootEl, ctx);
  };
  body.querySelector('#dm-ed-cancel')?.addEventListener('click', cancel);
  body.querySelector('#dm-ed-cancel-2')?.addEventListener('click', cancel);

  body.querySelector('#dm-campaign-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    syncPickedSet('products', selProducts);
    syncPickedSet('excluded', selExcluded);
    syncPickedSet('categories', selCats);
    syncPickedSet('customers', selCustomers);

    const title = body.querySelector('#dm-title').value.trim();
    const type = body.querySelector('#dm-type').value;
    const value = toNonNegativeInt(body.querySelector('#dm-value').value, 0);
    const application = body.querySelector('#dm-app').value;
    const scope = body.querySelector('#dm-scope').value;
    const startDate = body.querySelector('#dm-start-date').value;
    const endDate = body.querySelector('#dm-end-date').value;

    if (!title) { showToast('عنوان کمپین الزامی است.', 'error'); return; }
    if (value <= 0) { showToast('مقدار تخفیف باید بیشتر از صفر باشد.', 'error'); return; }
    if (type === 'percent' && value > 100) { showToast('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.', 'error'); return; }
    if (startDate && endDate && startDate > endDate) {
      showToast('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.', 'error');
      return;
    }
    if (scope === 'products' && selProducts.size === 0) {
      showToast('برای تخفیف محصول‌محور حداقل یک محصول را انتخاب کنید.', 'error');
      return;
    }
    if (scope === 'categories' && selCats.size === 0) {
      showToast('برای تخفیف دسته‌بندی‌محور حداقل یک دسته‌بندی را انتخاب کنید.', 'error');
      return;
    }

    const saved = normalizeCampaign({
      ...draft,
      id: isNew ? `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : draft.id,
      title,
      description: body.querySelector('#dm-desc').value.trim(),
      application,
      type,
      value,
      maxDiscountAmount: type === 'percent' ? toNonNegativeInt(body.querySelector('#dm-cap').value, 0) : 0,
      scope,
      active: body.querySelector('#dm-active').checked,
      stackable: body.querySelector('#dm-stackable').checked,
      priority: toNonNegativeInt(body.querySelector('#dm-priority').value, 10) || 10,
      minOrderAmount: toNonNegativeInt(body.querySelector('#dm-min-order').value, 0),
      minQuantity: Math.max(1, toNonNegativeInt(body.querySelector('#dm-min-qty').value, 1) || 1),
      maxTotalUsage: toNonNegativeInt(body.querySelector('#dm-max-total').value, 0),
      maxUsagePerCustomer: toNonNegativeInt(body.querySelector('#dm-max-cust').value, 0),
      startDate,
      startTime: body.querySelector('#dm-start-time').value || '00:00',
      endDate,
      endTime: body.querySelector('#dm-end-time').value || '23:59',
      firstPurchaseOnly: body.querySelector('#dm-first-only').checked,
      eligibleProducts: [...selProducts],
      excludedProducts: [...selExcluded],
      eligibleCategories: [...selCats],
      eligibleCustomers: [...selCustomers],
      coupons: application === 'coupon' ? draftCoupons : []
    });

    const list = Store.getDiscountCampaigns();
    if (isNew) list.unshift(saved);
    else {
      const idx = list.findIndex((x) => x.id === saved.id);
      if (idx >= 0) list[idx] = saved;
      else list.unshift(saved);
    }
    Store.setDiscountCampaigns(list);
    editingCampaignId = null;
    showToast(isNew ? 'کمپین تخفیف جدید ایجاد شد.' : 'تغییرات کمپین ذخیره شد.', 'success');
    renderAdvancedDiscountsSection(rootEl, ctx);
  });
}

/* ----------------------------- 3. COUPON MANAGEMENT ----------------------------- */
function renderCouponsTab(body, rootEl, ctx) {
  const campaigns = Store.getDiscountCampaigns();
  const couponCampaigns = campaigns.filter((c) => c.application === 'coupon');
  const usageLog = Store.getDiscountUsageLog();

  const allRows = [];
  for (const camp of couponCampaigns) {
    const campStatus = computeCampaignStatus(camp);
    for (const cp of (Array.isArray(camp.coupons) ? camp.coupons : [])) {
      allRows.push({
        campaignId: camp.id,
        campaignTitle: camp.title,
        campaignStatus: campStatus,
        type: camp.type,
        value: camp.value,
        code: cp.code,
        active: cp.active !== false,
        maxUsage: toNonNegativeInt(cp.maxUsage, 0),
        usedCount: getEffectiveCouponUsedCount(cp, camp.id, usageLog)
      });
    }
  }

  const q = couponFilters.query.trim().toLowerCase();
  const filtered = allRows.filter((r) => {
    if (couponFilters.campaignId !== 'all' && r.campaignId !== couponFilters.campaignId) return false;
    if (couponFilters.status === 'active' && !r.active) return false;
    if (couponFilters.status === 'inactive' && r.active) return false;
    if (q && !`${r.code} ${r.campaignTitle}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (!couponCampaigns.length) {
    body.innerHTML = `
      <div class="empty-state">
        <h3>هنوز کمپین کوپن‌محوری وجود ندارد</h3>
        <p>ابتدا یک کمپین با شیوه اعمال «با کد کوپن» ایجاد کنید تا بتوانید کد تکی یا انبوه تولید نمایید.</p>
        <button type="button" class="btn btn-primary btn-sm" id="dm-create-cp-camp">ایجاد کمپین کوپن‌محور</button>
      </div>`;
    body.querySelector('#dm-create-cp-camp')?.addEventListener('click', () => {
      activeTab = 'campaigns';
      editingCampaignId = '__new__';
      renderAdvancedDiscountsSection(rootEl, ctx);
    });
    return;
  }

  body.innerHTML = `
    <div class="dm-editor-grid" style="margin-bottom:1rem;">
      <!-- Single Coupon Creator -->
      <div class="dm-section-card">
        <h4>ایجاد کد کوپن تکی / تصادفی</h4>
        <form id="dm-single-coupon-form" class="form-grid">
          <div class="field span-2">
            <label for="dm-sc-camp">انتساب به کمپین</label>
            <select id="dm-sc-camp" class="select">
              ${couponCampaigns.map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.title)} (${c.type === 'percent' ? `${toPersianDigits(c.value)}٪` : formatToman(c.value)})</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="dm-sc-code">کد کوپن</label>
            <input id="dm-sc-code" class="input mono" required placeholder="VIP-2026" />
          </div>
          <div class="field">
            <label for="dm-sc-max">سقف استفاده (۰ = نامحدود)</label>
            <input id="dm-sc-max" type="number" min="0" class="input mono" value="1" />
          </div>
          <div class="span-2" style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="dm-sc-rand">تولید خودکار کد</button>
            <button type="submit" class="btn btn-primary btn-sm">افزودن کد</button>
          </div>
        </form>
      </div>

      <!-- Bulk Generator -->
      <div class="dm-section-card">
        <h4>تولید انبوه کد کوپن (Bulk Generator)</h4>
        <form id="dm-bulk-coupon-form" class="form-grid">
          <div class="field span-2">
            <label for="dm-bc-camp">کمپین مقصد</label>
            <select id="dm-bc-camp" class="select">
              ${couponCampaigns.map((c) => `<option value="${escapeHTML(c.id)}">${escapeHTML(c.title)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="dm-bc-prefix">پیشوند</label>
            <input id="dm-bc-prefix" class="input mono" value="DNV" maxlength="10" />
          </div>
          <div class="field">
            <label for="dm-bc-count">تعداد (۱ تا ۱۰۰)</label>
            <input id="dm-bc-count" type="number" min="1" max="100" class="input mono" value="5" />
          </div>
          <div class="field">
            <label for="dm-bc-len">طول بخش تصادفی</label>
            <input id="dm-bc-len" type="number" min="4" max="12" class="input mono" value="6" />
          </div>
          <div class="field">
            <label for="dm-bc-max">سقف استفاده هر کد</label>
            <input id="dm-bc-max" type="number" min="0" class="input mono" value="1" />
          </div>
          <div class="span-2" style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
            <button type="submit" class="btn btn-primary btn-sm">تولید دسته‌ای کدها</button>
            ${lastBulkGenerated.length ? `<button type="button" class="btn btn-outline btn-sm" id="dm-copy-last-bulk">${ICONS.copy}<span>کپی ${toPersianDigits(lastBulkGenerated.length)} کد تولیدشده</span></button>` : ''}
          </div>
        </form>
      </div>
    </div>

    <div class="panel" style="margin-bottom:1rem;">
      <div class="dm-filter-row">
        <input id="dm-cp-search" class="input" placeholder="جستجوی کد یا عنوان کمپین..." value="${escapeHTML(couponFilters.query)}" />
        <select id="dm-cp-camp-filter" class="select">
          <option value="all" ${couponFilters.campaignId === 'all' ? 'selected' : ''}>همه کمپین‌ها</option>
          ${couponCampaigns.map((c) => `<option value="${escapeHTML(c.id)}" ${couponFilters.campaignId === c.id ? 'selected' : ''}>${escapeHTML(c.title)}</option>`).join('')}
        </select>
        <select id="dm-cp-status-filter" class="select">
          <option value="all" ${couponFilters.status === 'all' ? 'selected' : ''}>همه وضعیت‌ها</option>
          <option value="active" ${couponFilters.status === 'active' ? 'selected' : ''}>فعال</option>
          <option value="inactive" ${couponFilters.status === 'inactive' ? 'selected' : ''}>غیرفعال</option>
        </select>
      </div>
    </div>

    <div class="table-wrap">
      <table class="admin-table" style="min-width:780px;">
        <thead>
          <tr>
            <th>کد کوپن</th>
            <th>کمپین</th>
            <th>مقدار تخفیف</th>
            <th>مصرف</th>
            <th>وضعیت کد</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.length ? filtered.map((r) => `
            <tr>
              <td><span class="dm-code-pill mono">${escapeHTML(r.code)}</span></td>
              <td><strong>${escapeHTML(r.campaignTitle)}</strong><div style="margin-top:2px;">${renderStatusBadge(r.campaignStatus)}</div></td>
              <td class="tabular">${r.type === 'percent' ? `${toPersianDigits(r.value)}٪` : formatToman(r.value)}</td>
              <td>${renderUsageBar(r.usedCount, r.maxUsage)}</td>
              <td><span class="status-text status-text--${r.active ? 'success' : 'error'}">${r.active ? 'فعال' : 'غیرفعال'}</span></td>
              <td>
                <div class="dm-row-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-cp-copy="${escapeHTML(r.code)}">${ICONS.copy}<span>کپی</span></button>
                  <button type="button" class="btn btn-ghost btn-sm" data-cp-toggle="${escapeHTML(r.campaignId)}::${escapeHTML(r.code)}">${r.active ? 'غیرفعال' : 'فعال'}</button>
                  <button type="button" class="btn btn-ghost btn-sm text-error" data-cp-del="${escapeHTML(r.campaignId)}::${escapeHTML(r.code)}">حذف</button>
                </div>
              </td>
            </tr>`).join('') : `<tr><td colspan="6" style="text-align:center;" class="text-muted">کد کوپنی یافت نشد.</td></tr>`}
        </tbody>
      </table>
    </div>`;

  body.querySelector('#dm-sc-rand')?.addEventListener('click', () => {
    body.querySelector('#dm-sc-code').value = generateCouponCode({ prefix: 'DNV', length: 6 });
  });

  body.querySelector('#dm-single-coupon-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const campId = body.querySelector('#dm-sc-camp').value;
    const code = normalizeCode(body.querySelector('#dm-sc-code').value);
    const maxUsage = toNonNegativeInt(body.querySelector('#dm-sc-max').value, 0);
    if (!code) { showToast('کد کوپن معتبر نیست.', 'error'); return; }

    const list = Store.getDiscountCampaigns();
    if (getAllExistingCodes(list).includes(code)) {
      showToast('این کد کوپن قبلاً در یکی از کمپین‌ها ثبت شده است.', 'error');
      return;
    }
    const target = list.find((c) => c.id === campId);
    if (!target) return;
    target.coupons = [...(target.coupons || []), { code, active: true, maxUsage, usedCount: 0, createdAt: new Date().toISOString() }];
    Store.setDiscountCampaigns(list);
    showToast(`کد «${code}» اضافه شد.`, 'success');
    renderCouponsTab(body, rootEl, ctx);
  });

  body.querySelector('#dm-bulk-coupon-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const campId = body.querySelector('#dm-bc-camp').value;
    const prefix = body.querySelector('#dm-bc-prefix').value;
    const count = toNonNegativeInt(body.querySelector('#dm-bc-count').value, 5);
    const length = toNonNegativeInt(body.querySelector('#dm-bc-len').value, 6);
    const maxUsage = toNonNegativeInt(body.querySelector('#dm-bc-max').value, 1);

    const list = Store.getDiscountCampaigns();
    const target = list.find((c) => c.id === campId);
    if (!target) return;
    const created = generateBulkCoupons({
      prefix,
      count,
      length,
      maxUsage,
      existingCodes: getAllExistingCodes(list)
    });
    target.coupons = [...created, ...(target.coupons || [])];
    Store.setDiscountCampaigns(list);
    lastBulkGenerated = created.map((x) => x.code);
    showToast(`${toPersianDigits(created.length)} کد کوپن جدید تولید و ذخیره شد.`, 'success');
    renderCouponsTab(body, rootEl, ctx);
  });

  body.querySelector('#dm-copy-last-bulk')?.addEventListener('click', async () => {
    const ok = await copyText(lastBulkGenerated.join('\n'));
    showToast(ok ? 'کدهای تولیدشده در کلیپ‌بورد کپی شدند.' : 'امکان کپی خودکار وجود نداشت.', ok ? 'success' : 'error');
  });

  body.querySelector('#dm-cp-search')?.addEventListener('input', (e) => {
    couponFilters.query = e.target.value;
    clearTimeout(body.__dmCpTimer);
    body.__dmCpTimer = setTimeout(() => renderCouponsTab(body, rootEl, ctx), 180);
  });
  body.querySelector('#dm-cp-camp-filter')?.addEventListener('change', (e) => {
    couponFilters.campaignId = e.target.value;
    renderCouponsTab(body, rootEl, ctx);
  });
  body.querySelector('#dm-cp-status-filter')?.addEventListener('change', (e) => {
    couponFilters.status = e.target.value;
    renderCouponsTab(body, rootEl, ctx);
  });

  body.querySelectorAll('[data-cp-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      const ok = await copyText(b.dataset.cpCopy);
      showToast(ok ? `کد «${b.dataset.cpCopy}» کپی شد.` : 'خطا در کپی کد.', ok ? 'success' : 'error');
    })
  );

  body.querySelectorAll('[data-cp-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      const [cid, code] = b.dataset.cpToggle.split('::');
      const list = Store.getDiscountCampaigns();
      const target = list.find((c) => c.id === cid);
      const cp = target?.coupons?.find((x) => x.code === code);
      if (cp) cp.active = !cp.active;
      Store.setDiscountCampaigns(list);
      showToast('وضعیت کد کوپن به‌روزرسانی شد.', 'success');
      renderCouponsTab(body, rootEl, ctx);
    })
  );

  body.querySelectorAll('[data-cp-del]').forEach((b) =>
    b.addEventListener('click', () => {
      const [cid, code] = b.dataset.cpDel.split('::');
      const list = Store.getDiscountCampaigns();
      const target = list.find((c) => c.id === cid);
      if (target) target.coupons = (target.coupons || []).filter((x) => x.code !== code);
      Store.setDiscountCampaigns(list);
      showToast(`کد «${code}» حذف شد.`, 'info');
      renderCouponsTab(body, rootEl, ctx);
    })
  );
}

/* ----------------------------- 4. STACKING RULES ----------------------------- */
function renderStackingTab(body, rootEl, ctx) {
  const settings = Store.getDiscountSettings();
  const campaigns = [...Store.getDiscountCampaigns()].sort((a, b) => (a.priority || 10) - (b.priority || 10));

  body.innerHTML = `
    <div class="panel" style="margin-bottom:1.25rem;">
      <h3 style="font-size:1rem;margin-bottom:0.85rem;">تنظیمات سراسری ترکیب تخفیف‌ها</h3>
      <form id="dm-stacking-form" class="form-grid">
        <div class="field span-2">
          <label class="check-label">
            <input type="checkbox" id="dm-st-allow" ${settings.allowStacking ? 'checked' : ''} />
            <span>اجازه ترکیب چند تخفیف روی یک سفارش (تنها کمپین‌هایی که تیک «قابل ترکیب» دارند با هم جمع می‌شوند)</span>
          </label>
        </div>
        <div class="field span-2">
          <label class="check-label">
            <input type="checkbox" id="dm-st-prevent-old" ${settings.preventAlreadyDiscounted ? 'checked' : ''} />
            <span>جلوگیری از اعمال تخفیف جدید روی محصولاتی که هم‌اکنون قیمت خط‌خورده (تخفیف قبلی) دارند</span>
          </label>
        </div>
        <div class="field">
          <label for="dm-st-max">حداکثر تعداد تخفیف ترکیبی در هر سفارش</label>
          <input id="dm-st-max" type="number" min="1" max="10" class="input mono" value="${toEnglishDigits(String(settings.maxStackedDiscounts || 2))}" />
        </div>
        <div class="field">
          <label for="dm-st-mode">نحوه محاسبه هنگام ترکیب</label>
          <select id="dm-st-mode" class="select">
            <option value="sequential" ${settings.stackMode === 'sequential' ? 'selected' : ''}>متوالی (تخفیف دوم روی مبلغ باقی‌مانده)</option>
            <option value="additive" ${settings.stackMode === 'additive' ? 'selected' : ''}>تجمیعی (هر دو روی مبلغ پایه)</option>
          </select>
        </div>
        <div class="span-2">
          <button type="submit" class="btn btn-primary btn-sm">ذخیره قوانین ترکیب</button>
        </div>
      </form>
    </div>

    <div class="panel">
      <div class="dm-panel-head">
        <h3>صف اولویت اجرای کمپین‌ها</h3>
        <span class="text-muted" style="font-size:0.78rem;">عدد اولویت کمتر = اجرای زودتر</span>
      </div>
      <div class="table-wrap">
        <table class="admin-table" style="min-width:650px;">
          <thead>
            <tr>
              <th>عنوان کمپین</th>
              <th>نوع</th>
              <th>وضعیت</th>
              <th>اولویت</th>
              <th>قابل ترکیب</th>
              <th>ذخیره</th>
            </tr>
          </thead>
          <tbody>
            ${campaigns.map((c) => `
              <tr>
                <td><strong>${escapeHTML(c.title)}</strong></td>
                <td>${DISCOUNT_APPLICATION_LABELS[c.application]} · ${DISCOUNT_TYPE_LABELS[c.type]}</td>
                <td>${renderStatusBadge(computeCampaignStatus(c))}</td>
                <td><input type="number" min="1" max="999" class="input mono" style="width:82px;padding:0.35rem 0.5rem;" data-pr-input="${escapeHTML(c.id)}" value="${c.priority || 10}" /></td>
                <td><input type="checkbox" data-st-input="${escapeHTML(c.id)}" ${c.stackable ? 'checked' : ''} aria-label="قابل ترکیب" /></td>
                <td><button type="button" class="btn btn-secondary btn-sm" data-pr-save="${escapeHTML(c.id)}">ثبت</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  body.querySelector('#dm-stacking-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    Store.setDiscountSettings({
      allowStacking: body.querySelector('#dm-st-allow').checked,
      preventAlreadyDiscounted: body.querySelector('#dm-st-prevent-old').checked,
      maxStackedDiscounts: Math.max(1, Math.min(10, toNonNegativeInt(body.querySelector('#dm-st-max').value, 2) || 2)),
      stackMode: body.querySelector('#dm-st-mode').value === 'additive' ? 'additive' : 'sequential'
    });
    showToast('قوانین ترکیب تخفیف ذخیره شد.', 'success');
    renderStackingTab(body, rootEl, ctx);
  });

  body.querySelectorAll('[data-pr-save]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.prSave;
      const prVal = Math.max(1, Math.min(999, toNonNegativeInt(body.querySelector(`[data-pr-input="${id}"]`).value, 10) || 10));
      const stVal = body.querySelector(`[data-st-input="${id}"]`).checked;
      const next = Store.getDiscountCampaigns().map((c) => (c.id === id ? { ...c, priority: prVal, stackable: stVal, updatedAt: new Date().toISOString() } : c));
      Store.setDiscountCampaigns(next);
      showToast('اولویت و قابلیت ترکیب ذخیره شد.', 'success');
      renderStackingTab(body, rootEl, ctx);
    });
  });
}

/* ----------------------------- 5. ANALYTICS ----------------------------- */
function renderAnalyticsTab(body) {
  const campaigns = Store.getDiscountCampaigns();
  const usageLog = Store.getDiscountUsageLog();
  const orders = Store.getOrders();
  const stats = computeDiscountAnalytics({ campaigns, usageLog, orders });
  const maxRev = Math.max(1, ...stats.campaignStats.map((c) => c.revenue || c.discountValue || 1));

  body.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">تعداد کل استفاده</div>
        <div class="kpi-value">${toPersianDigits(stats.totalUsageCount)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">مجموع ارزش تخفیف</div>
        <div class="kpi-value" style="font-size:1.25rem;">${formatToman(stats.totalDiscountGranted)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">درآمد حاصل از کمپین‌ها</div>
        <div class="kpi-value" style="font-size:1.25rem;">${formatToman(stats.revenueGenerated)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">میانگین تخفیف هر سفارش</div>
        <div class="kpi-value" style="font-size:1.25rem;">${formatToman(stats.avgDiscountPerOrder)}</div>
      </div>
    </div>

    <div class="admin-grid-2">
      <div class="panel">
        <h3 style="font-size:1rem;margin-bottom:1rem;">عملکرد کمپین‌ها</h3>
        <div class="dm-bar-list">
          ${stats.campaignStats.map((c) => {
            const pct = Math.round(((c.revenue || c.discountValue) / maxRev) * 100);
            return `
              <div class="dm-bar-row">
                <div class="dm-bar-meta">
                  <strong>${escapeHTML(c.title)}</strong>
                  <span class="tabular text-muted">${toPersianDigits(c.usageCount)} استفاده · ${formatToman(c.discountValue)} تخفیف · ${formatToman(c.revenue)} درآمد</span>
                </div>
                <div class="dm-progress dm-progress--lg"><span style="width:${Math.max(c.usageCount > 0 ? 4 : 0, pct)}%;"></span></div>
              </div>`;
          }).join('')}
        </div>
      </div>

      <div class="panel">
        <h3 style="font-size:1rem;margin-bottom:1rem;">پرمصرف‌ترین کدهای کوپن</h3>
        <div class="table-wrap">
          <table class="admin-table" style="min-width:340px;">
            <thead><tr><th>کد</th><th>کمپین</th><th>مصرف</th><th>مبلغ تخفیف</th></tr></thead>
            <tbody>
              ${stats.topCoupons.length ? stats.topCoupons.map((cp) => `
                <tr>
                  <td class="mono"><strong>${escapeHTML(cp.code)}</strong></td>
                  <td style="font-size:0.78rem;">${escapeHTML(cp.campaignTitle)}</td>
                  <td class="tabular">${toPersianDigits(cp.usedCount)}</td>
                  <td class="tabular">${formatToman(cp.discountSum)}</td>
                </tr>`).join('') : `<tr><td colspan="4" class="text-muted" style="text-align:center;">هنوز کوپنی ثبت نشده است.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:1rem;">تاریخچه اخیر اعمال تخفیف</h3>
      <div class="table-wrap">
        <table class="admin-table" style="min-width:720px;">
          <thead><tr><th>شناسه سفارش</th><th>کمپین</th><th>کد کوپن</th><th>مشتری</th><th>مبلغ تخفیف</th><th>زمان</th></tr></thead>
          <tbody>
            ${usageLog.length ? usageLog.slice(0, 25).map((entry) => `
              <tr>
                <td class="mono">${escapeHTML(entry.orderId || '—')}</td>
                <td>${escapeHTML(entry.campaignTitle || '')}</td>
                <td class="mono">${entry.couponCode ? escapeHTML(entry.couponCode) : '<span class="text-muted">خودکار</span>'}</td>
                <td>${escapeHTML(entry.customerName || 'مشتری')} <span class="text-muted" style="font-size:0.72rem;">(${maskPhone(entry.customerPhone)})</span></td>
                <td class="tabular text-success">- ${formatToman(entry.discountAmount)}</td>
                <td style="font-size:0.76rem;">${formatDateTimeFa(entry.usedAt)}</td>
              </tr>`).join('') : `<tr><td colspan="6" class="text-muted" style="text-align:center;">هنوز سفارشی با تخفیف ثبت نشده است. پس از ثبت سفارش در صفحه تسویه‌حساب، آمار واقعی اینجا نمایش داده می‌شود.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}
