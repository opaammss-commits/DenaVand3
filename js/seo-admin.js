/**
 * DENAVAND — Advanced Manual SEO Management System (Admin Module)
 * Sidebar section: «مدیریت سئو پیشرفته»
 * Sub-tabs: Dashboard · Global · Pages · Images (ALT) · Technical · Redirects · Google
 * Strictly manual & rule-based — ZERO AI, ZERO external APIs, ZERO paid services.
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import { escapeHTML, sanitizeSafeImgSrc, showToast, toPersianDigits } from './utils.js';
import {
  DEFAULT_SEO_SETTINGS,
  analyzeSeoEntity,
  buildAbsoluteUrl,
  buildArticleSchema,
  buildBreadcrumbSchema,
  buildOrganizationSchema,
  buildProductSchema,
  buildWebSiteSchema,
  formatRobotsDirective,
  generateDefaultRobotsTxt,
  generateSitemapXml,
  isValidGa4Id,
  sanitizeBaseUrl,
  sanitizeGa4Id,
  sanitizeGscToken,
  sanitizeSlug,
  sanitizeText,
  sanitizeUrl,
  validateRedirectRule,
  validateRobotsTxt
} from './seo-engine.js';

let activeTab = 'dashboard';
let editingPageId = null;
let imageFilter = 'all';
let editingRedirectId = null;

function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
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

function collectAllAudits() {
  const globalSeo = Store.getSeoSettings();
  const pagesSeo = Store.getSeoPages();
  const products = Store.getProducts();
  const categories = Store.getCategories();
  const journal = Store.getJournal();
  const mediaAlts = Store.getSeoMediaAlts();

  const pageSlugs = Object.values(pagesSeo).map((p) => p.slug).filter(Boolean);
  const catSlugs = categories.map((c) => c.slug).filter(Boolean);
  const prodSlugs = products.map((p) => p.slug).filter(Boolean);

  const items = [];

  for (const page of Object.values(pagesSeo)) {
    if (!page) continue;
    const audit = analyzeSeoEntity({
      label: page.label || page.id,
      type: 'page',
      title: page.seoTitle || '',
      description: page.metaDescription || '',
      slug: page.slug || '',
      requireSlug: Boolean(page.isCustom),
      canonical: page.canonicalUrl || buildAbsoluteUrl(globalSeo, page.path || '/'),
      robotsIndex: page.robotsIndex || 'index',
      focusKeyword: page.focusKeyword || '',
      images: page.ogImage ? [{ src: page.ogImage, alt: mediaAlts[page.ogImage] || page.seoTitle || '' }] : [],
      hasStructuredData: page.id === 'home' ? true : true,
      allSlugs: pageSlugs
    });
    items.push({
      kind: 'page',
      id: page.id,
      label: page.label || page.id,
      path: page.path || '/',
      seoTitle: page.seoTitle || '',
      metaDescription: page.metaDescription || '',
      robotsIndex: page.robotsIndex || 'index',
      audit
    });
  }

  for (const cat of categories) {
    const seo = cat.seo || {};
    const title = seo.seoTitle || '';
    const desc = seo.metaDescription || cat.description || '';
    const imgAlt = cat.image ? (seo.imageAlt || mediaAlts[cat.image] || '') : '';
    const audit = analyzeSeoEntity({
      label: cat.name,
      type: 'category',
      title,
      description: desc,
      slug: cat.slug || '',
      requireSlug: true,
      canonical: seo.canonicalUrl || buildAbsoluteUrl(globalSeo, `/pages/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`),
      robotsIndex: seo.robotsIndex || 'index',
      focusKeyword: seo.focusKeyword || '',
      images: cat.image ? [{ src: cat.image, alt: imgAlt }] : [],
      hasStructuredData: true,
      allSlugs: catSlugs
    });
    items.push({
      kind: 'category',
      id: cat.id,
      label: `دسته: ${cat.name}`,
      path: `/pages/category.html?cat=${encodeURIComponent(cat.slug || cat.id)}`,
      seoTitle: title,
      metaDescription: seo.metaDescription || '',
      robotsIndex: seo.robotsIndex || 'index',
      audit
    });
  }

  for (const prod of products) {
    const seo = prod.seo || {};
    const title = seo.seoTitle || '';
    const desc = seo.metaDescription || '';
    const imgs = [];
    if (Array.isArray(prod.gallery) && prod.gallery.length) {
      prod.gallery.forEach((g) => {
        if (g?.type === 'image' && g.src) {
          imgs.push({ src: g.src, alt: g.alt || mediaAlts[g.src] || '' });
        }
      });
    } else if (prod.image) {
      imgs.push({ src: prod.image, alt: seo.imageAlt || mediaAlts[prod.image] || '' });
    }
    const audit = analyzeSeoEntity({
      label: prod.title,
      type: 'product',
      title,
      description: desc,
      slug: prod.slug || '',
      requireSlug: true,
      canonical: seo.canonicalUrl || buildAbsoluteUrl(globalSeo, `/pages/product.html?id=${encodeURIComponent(prod.id)}`),
      robotsIndex: seo.robotsIndex || 'index',
      focusKeyword: seo.focusKeyword || '',
      images: imgs,
      hasStructuredData: true,
      allSlugs: prodSlugs
    });
    items.push({
      kind: 'product',
      id: prod.id,
      label: `محصول: ${prod.title}`,
      path: `/pages/product.html?id=${encodeURIComponent(prod.id)}`,
      seoTitle: title,
      metaDescription: desc,
      robotsIndex: seo.robotsIndex || 'index',
      audit
    });
  }

  const sitemapInfo = generateSitemapXml({ globalSeo, pagesSeo, products, categories, journal });
  const robotsCheck = validateRobotsTxt(globalSeo.robotsTxt || generateDefaultRobotsTxt(globalSeo));

  return { items, sitemapInfo, robotsCheck, globalSeo };
}

function collectAllImages(studioMedia = []) {
  const products = Store.getProducts();
  const categories = Store.getCategories();
  const mediaAlts = Store.getSeoMediaAlts();
  const rows = [];

  for (const prod of products) {
    if (Array.isArray(prod.gallery) && prod.gallery.length) {
      prod.gallery.forEach((g, idx) => {
        if (g?.type === 'image' && g.src) {
          rows.push({
            key: `prod::${prod.id}::${idx}`,
            kind: 'product',
            entityId: prod.id,
            galleryIndex: idx,
            label: `${prod.title} (تصویر ${toPersianDigits(idx + 1)})`,
            src: g.src,
            alt: g.alt || mediaAlts[g.src] || ''
          });
        }
      });
    } else if (prod.image) {
      rows.push({
        key: `prod::${prod.id}::main`,
        kind: 'product',
        entityId: prod.id,
        galleryIndex: -1,
        label: `${prod.title} (تصویر اصلی)`,
        src: prod.image,
        alt: prod.seo?.imageAlt || mediaAlts[prod.image] || ''
      });
    }
  }

  for (const cat of categories) {
    if (!cat.image) continue;
    rows.push({
      key: `cat::${cat.id}`,
      kind: 'category',
      entityId: cat.id,
      galleryIndex: -1,
      label: `دسته‌بندی: ${cat.name}`,
      src: cat.image,
      alt: cat.seo?.imageAlt || mediaAlts[cat.image] || ''
    });
  }

  const seenContent = new Set();
  for (const m of (Array.isArray(studioMedia) ? studioMedia : [])) {
    if (!m?.path || seenContent.has(m.path)) continue;
    seenContent.add(m.path);
    rows.push({
      key: `media::${m.path}`,
      kind: 'media',
      entityId: m.path,
      galleryIndex: -1,
      label: `رسانه استودیو: ${m.name}`,
      src: m.path,
      alt: mediaAlts[m.path] || ''
    });
  }

  return rows;
}

export function renderSeoAdminSection(el, ctx = {}) {
  const tabs = [
    { id: 'dashboard', label: 'داشبورد سئو', icon: ICONS.grid },
    { id: 'global', label: 'تنظیمات عمومی', icon: ICONS.settings },
    { id: 'pages', label: 'سئوی صفحات', icon: ICONS.fileText },
    { id: 'images', label: 'سئوی تصاویر (ALT)', icon: ICONS.image },
    { id: 'technical', label: 'سئوی فنی', icon: ICONS.layers },
    { id: 'redirects', label: 'تغییر مسیرها (301)', icon: ICONS.arrowLeft },
    { id: 'google', label: 'اتصال گوگل', icon: ICONS.check }
  ];

  el.innerHTML = `
    <div class="dm-shell">
      <div class="dm-header-bar">
        <p class="text-muted" style="font-size:0.84rem;margin:0;">
          سیستم مدیریت سئوی دستی و قاعده‌محور دِناوند — بدون هوش مصنوعی، بدون API خارجی و کاملاً سازگار با زبان فارسی (fa-IR).
        </p>
      </div>

      <div class="dm-tabs" role="tablist" aria-label="بخش‌های مدیریت سئو">
        ${tabs.map((t) => `
          <button type="button" role="tab" aria-selected="${t.id === activeTab}" class="dm-tab ${t.id === activeTab ? 'active' : ''}" data-seo-tab="${t.id}">
            ${t.icon}
            <span>${t.label}</span>
          </button>`).join('')}
      </div>

      <div id="seo-tab-body"></div>
    </div>`;

  el.querySelectorAll('[data-seo-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.seoTab;
      editingPageId = null;
      editingRedirectId = null;
      renderSeoAdminSection(el, ctx);
    });
  });

  const body = el.querySelector('#seo-tab-body');
  switch (activeTab) {
    case 'dashboard': renderDashboardTab(body, el, ctx); break;
    case 'global': renderGlobalTab(body, el, ctx); break;
    case 'pages': renderPagesTab(body, el, ctx); break;
    case 'images': renderImagesTab(body, el, ctx); break;
    case 'technical': renderTechnicalTab(body, el, ctx); break;
    case 'redirects': renderRedirectsTab(body, el, ctx); break;
    case 'google': renderGoogleTab(body, el, ctx); break;
  }
}

/* ---------------------- 1. SEO DASHBOARD ---------------------- */
function renderDashboardTab(body, rootEl, ctx) {
  const { items, sitemapInfo, robotsCheck } = collectAllAudits();
  const redirects = Store.getSeoRedirects();

  const indexableCount = items.filter((x) => x.robotsIndex !== 'noindex').length;
  const missingTitle = items.filter((x) => !String(x.seoTitle || '').trim()).length;
  const missingDesc = items.filter((x) => !String(x.metaDescription || '').trim()).length;
  const withErrors = items.filter((x) => x.audit.errors.length > 0).length;
  const withWarnings = items.filter((x) => x.audit.warnings.length > 0).length;

  body.innerHTML = `
    <div class="dm-kpi-grid" style="grid-template-columns:repeat(4, minmax(0, 1fr));">
      <div class="kpi-card">
        <div class="kpi-label">صفحات قابل نمایه‌سازی</div>
        <div class="kpi-value text-success">${toPersianDigits(indexableCount)}</div>
        <div class="kpi-sub">از مجموع ${toPersianDigits(items.length)} مورد</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">فاقد عنوان سئو اختصاصی</div>
        <div class="kpi-value ${missingTitle > 0 ? 'text-error' : 'text-success'}">${toPersianDigits(missingTitle)}</div>
        <div class="kpi-sub">محصول / دسته / صفحه</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">فاقد توضیحات متا</div>
        <div class="kpi-value ${missingDesc > 0 ? 'text-error' : 'text-success'}">${toPersianDigits(missingDesc)}</div>
        <div class="kpi-sub">نیازمند تکمیل دستی</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">صفحات دارای خطا</div>
        <div class="kpi-value ${withErrors > 0 ? 'text-error' : 'text-success'}">${toPersianDigits(withErrors)}</div>
        <div class="kpi-sub">${toPersianDigits(withWarnings)} مورد دارای هشدار</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">وضعیت نقشه سایت (Sitemap)</div>
        <div class="kpi-value text-success" style="font-size:1.2rem;">آماده</div>
        <div class="kpi-sub">${toPersianDigits(sitemapInfo.count)} نشانی قابل ایندکس</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">وضعیت robots.txt</div>
        <div class="kpi-value ${robotsCheck.ok ? 'text-success' : 'text-error'}" style="font-size:1.2rem;">${robotsCheck.ok ? 'معتبر' : 'دارای خطا'}</div>
        <div class="kpi-sub">${toPersianDigits(robotsCheck.warnings.length)} هشدار</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">تعداد ریدایرکت‌ها</div>
        <div class="kpi-value">${toPersianDigits(redirects.length)}</div>
        <div class="kpi-sub">${toPersianDigits(redirects.filter((r) => r.active !== false).length)} قانون فعال</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">روش ارزیابی</div>
        <div class="kpi-value" style="font-size:1.1rem;">قاعده‌محور</div>
        <div class="kpi-sub">بدون هوش مصنوعی</div>
      </div>
    </div>

    <div class="panel">
      <div class="dm-panel-head">
        <h3>بررسی سئوی صفحات، محصولات و دسته‌بندی‌ها</h3>
        <span class="text-muted" style="font-size:0.76rem;">این بررسی صرفاً فنی و قاعده‌محور است و تضمینی برای رتبه در گوگل نیست.</span>
      </div>
      <div class="table-wrap">
        <table class="admin-table" style="min-width:760px;">
          <thead>
            <tr>
              <th>صفحه / موجودیت</th>
              <th>امتیاز قاعده‌محور</th>
              <th>موفق</th>
              <th>هشدار</th>
              <th>خطا</th>
              <th>اصلاح</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((it) => `
              <tr>
                <td>
                  <strong>${escapeHTML(it.label)}</strong>
                  <div class="mono text-muted" style="font-size:0.72rem;direction:ltr;text-align:right;">${escapeHTML(it.path)}</div>
                </td>
                <td><span class="dm-badge ${it.audit.score >= 80 ? 'dm-badge--success' : it.audit.score >= 55 ? 'dm-badge--info' : 'dm-badge--error'} tabular">${toPersianDigits(it.audit.score)}٪</span></td>
                <td class="tabular text-success">${toPersianDigits(it.audit.passed.length)}</td>
                <td class="tabular">${toPersianDigits(it.audit.warnings.length)}</td>
                <td class="tabular ${it.audit.errors.length ? 'text-error' : ''}">${toPersianDigits(it.audit.errors.length)}</td>
                <td>
                  <button type="button" class="btn btn-secondary btn-sm" data-seo-fix="${escapeHTML(it.kind)}::${escapeHTML(it.id)}">ویرایش و رفع</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  body.querySelectorAll('[data-seo-fix]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [kind, id] = btn.dataset.seoFix.split('::');
      if (kind === 'page') {
        activeTab = 'pages';
        editingPageId = id;
        renderSeoAdminSection(rootEl, ctx);
      } else if (kind === 'product' && typeof ctx.openProductEditor === 'function') {
        ctx.openProductEditor(id);
      } else if (kind === 'category' && typeof ctx.openCategoriesSection === 'function') {
        ctx.openCategoriesSection();
      }
    });
  });
}

/* ---------------------- 2. GLOBAL SEO SETTINGS ---------------------- */
function renderGlobalTab(body, rootEl, ctx) {
  const cfg = Store.getSeoSettings();

  body.innerHTML = `
    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:1rem;">تنظیمات عمومی سئوی وب‌سایت</h3>
      <form id="seo-global-form" class="form-grid">
        <div class="field span-2">
          <label for="sg-title">عنوان پیش‌فرض وب‌سایت *</label>
          <input id="sg-title" class="input" required value="${escapeHTML(cfg.siteTitle)}" />
        </div>
        <div class="field span-2">
          <label for="sg-desc">توضیحات متای پیش‌فرض (Meta Description) *</label>
          <textarea id="sg-desc" class="textarea" rows="3" required>${escapeHTML(cfg.defaultMetaDescription)}</textarea>
          <span class="text-muted" id="sg-desc-count" style="font-size:0.74rem;"></span>
        </div>
        <div class="field">
          <label for="sg-url">نشانی اصلی وب‌سایت (Website URL)</label>
          <input id="sg-url" type="url" class="input mono" required value="${escapeHTML(cfg.siteUrl)}" placeholder="https://denavand.ir" />
        </div>
        <div class="field">
          <label for="sg-canonical">دامنه پایه Canonical</label>
          <input id="sg-canonical" type="url" class="input mono" required value="${escapeHTML(cfg.canonicalBaseUrl)}" placeholder="https://denavand.ir" />
        </div>
        <div class="field">
          <label for="sg-robots">دستور پیش‌فرض Robots</label>
          <select id="sg-robots" class="select mono">
            <option value="index, follow" ${cfg.defaultRobots === 'index, follow' ? 'selected' : ''}>index, follow</option>
            <option value="index, nofollow" ${cfg.defaultRobots === 'index, nofollow' ? 'selected' : ''}>index, nofollow</option>
            <option value="noindex, follow" ${cfg.defaultRobots === 'noindex, follow' ? 'selected' : ''}>noindex, follow</option>
            <option value="noindex, nofollow" ${cfg.defaultRobots === 'noindex, nofollow' ? 'selected' : ''}>noindex, nofollow</option>
          </select>
        </div>
        <div class="field">
          <label for="sg-lang">زبان وب‌سایت</label>
          <input id="sg-lang" class="input mono" value="${escapeHTML(cfg.language || 'fa-IR')}" readonly />
        </div>
        <div class="field">
          <label for="sg-org">نام برند / سازمان (برای Schema.org)</label>
          <input id="sg-org" class="input" value="${escapeHTML(cfg.organizationName || 'دِناوند (DENAVAND)')}" />
        </div>
        <div class="field">
          <label for="sg-logo">نشانی لوگوی سازمان</label>
          <input id="sg-logo" class="input mono" value="${escapeHTML(cfg.organizationLogo || '')}" />
        </div>
        <div class="field span-2">
          <label for="sg-og-img">تصویر پیش‌فرض Open Graph (اشتراک‌گذاری در شبکه‌های اجتماعی)</label>
          <input id="sg-og-img" class="input mono" value="${escapeHTML(cfg.defaultOgImage || '')}" placeholder="/src/assets/images/..." />
        </div>
        <div class="span-2">
          <button type="submit" class="btn btn-primary btn-sm">ذخیره تنظیمات عمومی سئو</button>
        </div>
      </form>
    </div>`;

  const descEl = body.querySelector('#sg-desc');
  const countEl = body.querySelector('#sg-desc-count');
  const syncCount = () => {
    const len = descEl.value.trim().length;
    countEl.textContent = `${toPersianDigits(len)} کاراکتر (بازه پیشنهادی: ۱۲۰ تا ۱۶۰ کاراکتر)`;
  };
  descEl?.addEventListener('input', syncCount);
  syncCount();

  body.querySelector('#seo-global-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const cur = Store.getSeoSettings();
    const siteUrl = sanitizeBaseUrl(body.querySelector('#sg-url').value, DEFAULT_SEO_SETTINGS.siteUrl);
    const canonicalBaseUrl = sanitizeBaseUrl(body.querySelector('#sg-canonical').value, siteUrl);
    Store.setSeoSettings({
      ...cur,
      siteTitle: sanitizeText(body.querySelector('#sg-title').value, 140),
      defaultMetaDescription: sanitizeText(body.querySelector('#sg-desc').value, 300),
      siteUrl,
      canonicalBaseUrl,
      defaultRobots: body.querySelector('#sg-robots').value,
      organizationName: sanitizeText(body.querySelector('#sg-org').value, 120),
      organizationLogo: sanitizeUrl(body.querySelector('#sg-logo').value) || cur.organizationLogo,
      defaultOgImage: sanitizeUrl(body.querySelector('#sg-og-img').value) || cur.defaultOgImage,
      language: 'fa-IR',
      locale: 'fa_IR'
    });
    showToast('تنظیمات عمومی سئو ذخیره شد.', 'success');
    renderGlobalTab(body, rootEl, ctx);
  });
}

/* ---------------------- 3. PAGE-LEVEL SEO ---------------------- */
function renderPagesTab(body, rootEl, ctx) {
  const pagesSeo = Store.getSeoPages();
  const globalSeo = Store.getSeoSettings();

  if (editingPageId && (editingPageId === '__new__' || pagesSeo[editingPageId])) {
    const isNew = editingPageId === '__new__';
    const page = isNew
      ? {
          id: '',
          type: 'page',
          label: '',
          path: '',
          seoTitle: '',
          metaDescription: '',
          slug: '',
          focusKeyword: '',
          keywords: '',
          canonicalUrl: '',
          robotsIndex: 'index',
          robotsFollow: 'follow',
          ogTitle: '',
          ogDescription: '',
          ogImage: globalSeo.defaultOgImage || '',
          isCustom: true,
          published: true
        }
      : pagesSeo[editingPageId];

    const runPreviewAudit = () => {
      const titleVal = body.querySelector('#sp-title')?.value || '';
      const descVal = body.querySelector('#sp-desc')?.value || '';
      const slugVal = body.querySelector('#sp-slug')?.value || '';
      const canVal = body.querySelector('#sp-canonical')?.value || '';
      const kwVal = body.querySelector('#sp-kw')?.value || '';
      const rIdx = body.querySelector('#sp-robots-idx')?.value || 'index';
      const ogTitleVal = body.querySelector('#sp-og-title')?.value || titleVal;
      const ogDescVal = body.querySelector('#sp-og-desc')?.value || descVal;
      const ogImgVal = body.querySelector('#sp-og-img')?.value || globalSeo.defaultOgImage || '';

      const res = analyzeSeoEntity({
        label: page.label || 'صفحه',
        type: 'page',
        title: titleVal,
        description: descVal,
        slug: slugVal,
        requireSlug: isNew,
        canonical: canVal || buildAbsoluteUrl(globalSeo, page.path || '/'),
        robotsIndex: rIdx,
        focusKeyword: kwVal,
        images: ogImgVal ? [{ src: ogImgVal, alt: titleVal }] : [],
        hasStructuredData: true,
        allSlugs: Object.values(pagesSeo).filter((p) => p.id !== page.id).map((p) => p.slug).concat(slugVal ? [slugVal] : [])
      });

      const serp = body.querySelector('#sp-serp-preview');
      if (serp) {
        const displayUrl = canVal || buildAbsoluteUrl(globalSeo, page.path || (slugVal ? `/${slugVal}` : '/'));
        serp.innerHTML = `
          <div class="seo-serp-box">
            <div class="seo-serp-url">${escapeHTML(displayUrl)}</div>
            <div class="seo-serp-title">${escapeHTML(titleVal || globalSeo.siteTitle)}</div>
            <div class="seo-serp-desc">${escapeHTML(descVal || globalSeo.defaultMetaDescription)}</div>
          </div>
          <div class="seo-og-box">
            ${ogImgVal ? `<img src="${escapeHTML(sanitizeUrl(ogImgVal) || globalSeo.defaultOgImage)}" alt="${escapeHTML(ogTitleVal)}" referrerpolicy="no-referrer" />` : ''}
            <div class="seo-og-body">
              <div class="text-muted mono" style="font-size:0.7rem;">${escapeHTML(sanitizeBaseUrl(globalSeo.siteUrl))}</div>
              <strong>${escapeHTML(ogTitleVal || titleVal)}</strong>
              <p>${escapeHTML((ogDescVal || descVal).slice(0, 140))}</p>
            </div>
          </div>`;
      }

      const auditWrap = body.querySelector('#sp-audit-results');
      if (auditWrap) {
        auditWrap.innerHTML = renderAuditListHTML(res);
      }
    };

    body.innerHTML = `
      <div class="panel">
        <div class="dm-panel-head">
          <h3>${isNew ? 'افزودن صفحه فرود سفارشی جدید' : `تنظیمات سئو: ${escapeHTML(page.label)}`}</h3>
          <button type="button" class="btn btn-outline btn-sm" id="sp-back-btn">بازگشت به لیست صفحات</button>
        </div>
        <form id="sp-form" class="dm-editor-grid">
          <div class="dm-section-card">
            <h4>متادیتا و نشانی</h4>
            <div class="form-grid">
              <div class="field span-2">
                <label for="sp-label">نام صفحه در پنل *</label>
                <input id="sp-label" class="input" required value="${escapeHTML(page.label)}" ${!isNew && !page.isCustom ? '' : ''} placeholder="مثلاً: صفحه کمپین یلدا" />
              </div>
              <div class="field span-2">
                <label for="sp-title">عنوان سئو (SEO Title) *</label>
                <input id="sp-title" class="input" required value="${escapeHTML(page.seoTitle)}" placeholder="بازه پیشنهادی: ۳۰ تا ۶۵ کاراکتر" />
              </div>
              <div class="field span-2">
                <label for="sp-desc">توضیحات متا (Meta Description) *</label>
                <textarea id="sp-desc" class="textarea" rows="3" required placeholder="بازه پیشنهادی: ۱۲۰ تا ۱۶۰ کاراکتر">${escapeHTML(page.metaDescription)}</textarea>
              </div>
              <div class="field">
                <label for="sp-slug">نامک فارسی / انگلیسی (Slug)</label>
                <input id="sp-slug" class="input" value="${escapeHTML(page.slug || '')}" placeholder="مثلاً: کمپین-پاییز" />
              </div>
              <div class="field">
                <label for="sp-path">مسیر واقعی صفحه</label>
                <input id="sp-path" class="input mono" value="${escapeHTML(page.path || '')}" ${!page.isCustom ? 'readonly' : ''} placeholder="/pages/landing.html" />
              </div>
              <div class="field">
                <label for="sp-kw">کلمه کلیدی اصلی (Focus Keyword)</label>
                <input id="sp-kw" class="input" value="${escapeHTML(page.focusKeyword || '')}" />
              </div>
              <div class="field">
                <label for="sp-kws">کلمات کلیدی تکمیلی (با کاما)</label>
                <input id="sp-kws" class="input" value="${escapeHTML(page.keywords || '')}" />
              </div>
              <div class="field span-2">
                <label for="sp-canonical">نشانی Canonical اختصاصی (اختیاری)</label>
                <input id="sp-canonical" class="input mono" value="${escapeHTML(page.canonicalUrl || '')}" placeholder="خالی = محاسبه خودکار از نشانی صفحه" />
              </div>
              <div class="field">
                <label for="sp-robots-idx">نمایه (Robots Index)</label>
                <select id="sp-robots-idx" class="select mono">
                  <option value="index" ${page.robotsIndex !== 'noindex' ? 'selected' : ''}>index</option>
                  <option value="noindex" ${page.robotsIndex === 'noindex' ? 'selected' : ''}>noindex</option>
                </select>
              </div>
              <div class="field">
                <label for="sp-robots-flw">دنبال کردن لینک (Follow)</label>
                <select id="sp-robots-flw" class="select mono">
                  <option value="follow" ${page.robotsFollow !== 'nofollow' ? 'selected' : ''}>follow</option>
                  <option value="nofollow" ${page.robotsFollow === 'nofollow' ? 'selected' : ''}>nofollow</option>
                </select>
              </div>
            </div>
          </div>

          <div class="dm-section-card">
            <h4>Open Graph و پیش‌نمایش اشتراک‌گذاری</h4>
            <div class="form-grid">
              <div class="field span-2">
                <label for="sp-og-title">عنوان Open Graph</label>
                <input id="sp-og-title" class="input" value="${escapeHTML(page.ogTitle || '')}" />
              </div>
              <div class="field span-2">
                <label for="sp-og-desc">توضیح Open Graph</label>
                <textarea id="sp-og-desc" class="textarea" rows="2">${escapeHTML(page.ogDescription || '')}</textarea>
              </div>
              <div class="field span-2">
                <label for="sp-og-img">تصویر Open Graph</label>
                <input id="sp-og-img" class="input mono" value="${escapeHTML(page.ogImage || '')}" placeholder="/src/assets/images/..." />
              </div>
            </div>
            <div id="sp-serp-preview" style="display:flex;flex-direction:column;gap:0.75rem;margin-top:0.5rem;"></div>
          </div>

          <div class="dm-section-card span-2">
            <h4>ارزیابی قاعده‌محور سئو (بدون هوش مصنوعی)</h4>
            <div id="sp-audit-results"></div>
          </div>

          <div class="span-2 dm-editor-footer">
            <button type="submit" class="btn btn-primary">ذخیره تنظیمات صفحه</button>
            <button type="button" class="btn btn-outline" id="sp-cancel-btn">انصراف</button>
          </div>
        </form>
      </div>`;

    ['#sp-title', '#sp-desc', '#sp-slug', '#sp-canonical', '#sp-kw', '#sp-robots-idx', '#sp-og-title', '#sp-og-desc', '#sp-og-img'].forEach((sel) => {
      body.querySelector(sel)?.addEventListener('input', runPreviewAudit);
      body.querySelector(sel)?.addEventListener('change', runPreviewAudit);
    });
    runPreviewAudit();

    const goBack = () => {
      editingPageId = null;
      renderPagesTab(body, rootEl, ctx);
    };
    body.querySelector('#sp-back-btn')?.addEventListener('click', goBack);
    body.querySelector('#sp-cancel-btn')?.addEventListener('click', goBack);

    body.querySelector('#sp-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const map = Store.getSeoPages();
      const slug = sanitizeSlug(body.querySelector('#sp-slug').value);
      const id = isNew ? `custom-${Date.now()}` : page.id;
      const pathVal = page.isCustom
        ? (sanitizeUrl(body.querySelector('#sp-path').value) || `/pages/${slug || id}.html`)
        : page.path;

      const updated = {
        ...page,
        id,
        label: sanitizeText(body.querySelector('#sp-label').value, 100) || page.label || 'صفحه سفارشی',
        path: pathVal,
        seoTitle: sanitizeText(body.querySelector('#sp-title').value, 140),
        metaDescription: sanitizeText(body.querySelector('#sp-desc').value, 300),
        slug,
        focusKeyword: sanitizeText(body.querySelector('#sp-kw').value, 100),
        keywords: sanitizeText(body.querySelector('#sp-kws').value, 300),
        canonicalUrl: sanitizeUrl(body.querySelector('#sp-canonical').value),
        robotsIndex: body.querySelector('#sp-robots-idx').value === 'noindex' ? 'noindex' : 'index',
        robotsFollow: body.querySelector('#sp-robots-flw').value === 'nofollow' ? 'nofollow' : 'follow',
        ogTitle: sanitizeText(body.querySelector('#sp-og-title').value, 140),
        ogDescription: sanitizeText(body.querySelector('#sp-og-desc').value, 300),
        ogImage: sanitizeUrl(body.querySelector('#sp-og-img').value),
        published: true
      };

      // Offer 301 redirect if slug changed on an existing page
      if (!isNew && page.slug && slug && page.slug !== slug) {
        const redirects = Store.getSeoRedirects();
        const check = validateRedirectRule({
          source: `/pages/${encodeURIComponent(page.slug)}.html`,
          destination: pathVal,
          code: 301,
          note: `تغییر نامک صفحه ${updated.label}`
        }, redirects);
        if (check.ok) Store.setSeoRedirects([check.normalized, ...redirects]);
      }

      map[id] = updated;
      Store.setSeoPages(map);
      editingPageId = null;
      showToast('تنظیمات سئوی صفحه ذخیره شد.', 'success');
      renderPagesTab(body, rootEl, ctx);
    });
    return;
  }

  const list = Object.values(pagesSeo);
  body.innerHTML = `
    <div class="dm-panel-head">
      <p class="text-muted" style="font-size:0.82rem;margin:0;">ویرایش مستقل متادیتا، نامک فارسی، Robots و Open Graph برای صفحات اصلی و صفحات فرود سفارشی.</p>
      <button type="button" class="btn btn-primary btn-sm" id="sp-new-landing-btn">${ICONS.plus}<span>افزودن صفحه سفارشی</span></button>
    </div>
    <div class="table-wrap">
      <table class="admin-table" style="min-width:740px;">
        <thead><tr><th>صفحه</th><th>نامک (Slug)</th><th>عنوان سئو</th><th>Robots</th><th>عملیات</th></tr></thead>
        <tbody>
          ${list.map((p) => `
            <tr>
              <td><strong>${escapeHTML(p.label)}</strong><div class="mono text-muted" style="font-size:0.72rem;direction:ltr;text-align:right;">${escapeHTML(p.path || '/')}</div></td>
              <td>${escapeHTML(p.slug || '—')}</td>
              <td style="font-size:0.8rem;">${escapeHTML((p.seoTitle || '').slice(0, 52) || '—')}</td>
              <td><span class="dm-badge ${p.robotsIndex === 'noindex' ? 'dm-badge--error' : 'dm-badge--success'} mono">${formatRobotsDirective(p.robotsIndex, p.robotsFollow)}</span></td>
              <td>
                <div class="dm-row-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-sp-edit="${escapeHTML(p.id)}">ویرایش</button>
                  ${p.isCustom ? `<button type="button" class="btn btn-ghost btn-sm text-error" data-sp-del="${escapeHTML(p.id)}">حذف</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  body.querySelector('#sp-new-landing-btn')?.addEventListener('click', () => {
    editingPageId = '__new__';
    renderPagesTab(body, rootEl, ctx);
  });
  body.querySelectorAll('[data-sp-edit]').forEach((b) =>
    b.addEventListener('click', () => {
      editingPageId = b.dataset.spEdit;
      renderPagesTab(body, rootEl, ctx);
    })
  );
  body.querySelectorAll('[data-sp-del]').forEach((b) =>
    b.addEventListener('click', () => {
      const map = Store.getSeoPages();
      delete map[b.dataset.spDel];
      Store.setSeoPages(map);
      showToast('صفحه سفارشی حذف شد.', 'info');
      renderPagesTab(body, rootEl, ctx);
    })
  );
}

/* ---------------------- 4. IMAGE SEO (ALT TEXT) ---------------------- */
function renderImagesTab(body, rootEl, ctx) {
  const rows = collectAllImages(ctx.mediaLibrary || []);
  const filtered = imageFilter === 'missing' ? rows.filter((r) => !String(r.alt || '').trim()) : rows;

  body.innerHTML = `
    <div class="panel" style="margin-bottom:1rem;">
      <div class="dm-panel-head" style="margin-bottom:0;">
        <div>
          <h3 style="margin:0;">مدیریت دستی متن جایگزین تصاویر (ALT)</h3>
          <p class="text-muted" style="font-size:0.78rem;margin:0.2rem 0 0;">متن جایگزین فارسی و توصیفی را بدون نیاز به تعویض تصویر ویرایش و ذخیره کنید.</p>
        </div>
        <select id="seo-img-filter" class="select" style="width:auto;">
          <option value="all" ${imageFilter === 'all' ? 'selected' : ''}>همه تصاویر (${toPersianDigits(rows.length)})</option>
          <option value="missing" ${imageFilter === 'missing' ? 'selected' : ''}>فاقد ALT (${toPersianDigits(rows.filter((r) => !r.alt.trim()).length)})</option>
        </select>
      </div>
    </div>

    <div class="table-wrap">
      <table class="admin-table" style="min-width:740px;">
        <thead><tr><th>تصویر</th><th>مرتبط با</th><th>متن جایگزین فارسی (ALT)</th><th>ذخیره</th></tr></thead>
        <tbody>
          ${filtered.map((r) => `
            <tr>
              <td>${sanitizeSafeImgSrc(r.src) ? `<img src="${escapeHTML(sanitizeSafeImgSrc(r.src))}" alt="${escapeHTML(r.alt || r.label)}" class="table-thumb" referrerpolicy="no-referrer" />` : '—'}</td>
              <td style="font-size:0.8rem;"><strong>${escapeHTML(r.label)}</strong></td>
              <td><input type="text" class="input" data-alt-inp="${escapeHTML(r.key)}" value="${escapeHTML(r.alt)}" placeholder="توضیح دقیق و فارسی تصویر..." /></td>
              <td><button type="button" class="btn btn-primary btn-sm" data-alt-save="${escapeHTML(r.key)}">ذخیره</button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;

  body.querySelector('#seo-img-filter')?.addEventListener('change', (e) => {
    imageFilter = e.target.value;
    renderImagesTab(body, rootEl, ctx);
  });

  body.querySelectorAll('[data-alt-save]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.altSave;
      const row = rows.find((r) => r.key === key);
      if (!row) return;
      const altVal = sanitizeText(body.querySelector(`[data-alt-inp="${CSS.escape(key)}"]`)?.value || '', 220);

      // Always store in global media alt map
      const map = Store.getSeoMediaAlts();
      map[row.src] = altVal;
      Store.setSeoMediaAlts(map);

      // Also sync directly to product / category object
      if (row.kind === 'product') {
        const prods = Store.getProducts().map((p) => {
          if (p.id !== row.entityId) return p;
          const next = { ...p, seo: { ...(p.seo || {}) } };
          if (row.galleryIndex >= 0 && Array.isArray(next.gallery) && next.gallery[row.galleryIndex]) {
            next.gallery = next.gallery.map((g, i) => (i === row.galleryIndex ? { ...g, alt: altVal } : g));
            if (row.galleryIndex === 0) next.seo.imageAlt = altVal;
          } else {
            next.seo.imageAlt = altVal;
          }
          return next;
        });
        Store.setProducts(prods);
      } else if (row.kind === 'category') {
        const cats = Store.getCategories().map((c) =>
          c.id === row.entityId ? { ...c, seo: { ...(c.seo || {}), imageAlt: altVal } } : c
        );
        Store.setCategories(cats);
      }

      showToast('متن جایگزین (ALT) ذخیره شد.', 'success');
      renderImagesTab(body, rootEl, ctx);
    });
  });
}

/* ---------------------- 5. TECHNICAL SEO ---------------------- */
function renderTechnicalTab(body, rootEl, ctx) {
  const globalSeo = Store.getSeoSettings();
  const pagesSeo = Store.getSeoPages();
  const products = Store.getProducts();
  const categories = Store.getCategories();
  const journal = Store.getJournal();
  const siteSettings = Store.getSettings();

  const { xml, count } = generateSitemapXml({ globalSeo, pagesSeo, products, categories, journal });
  const sitemapUrl = buildAbsoluteUrl(globalSeo, '/sitemap.xml');
  const robotsText = globalSeo.robotsTxt || generateDefaultRobotsTxt(globalSeo);
  const robotsCheck = validateRobotsTxt(robotsText);

  const sampleProduct = products[0];
  const sampleArticle = journal[0];
  const sampleSchemas = {
    organization: buildOrganizationSchema(globalSeo, siteSettings),
    website: buildWebSiteSchema(globalSeo),
    breadcrumb: buildBreadcrumbSchema(globalSeo, [
      { name: 'صفحه اصلی', url: '/' },
      { name: 'فروشگاه', url: '/pages/shop.html' }
    ]),
    product: sampleProduct ? buildProductSchema(globalSeo, sampleProduct, categories.find((c) => c.slug === sampleProduct.category)?.name || '') : null,
    article: sampleArticle ? buildArticleSchema(globalSeo, sampleArticle) : null
  };

  body.innerHTML = `
    <div class="dm-editor-grid" style="margin-bottom:1rem;">
      <!-- Sitemap -->
      <div class="dm-section-card">
        <div class="dm-panel-head" style="margin-bottom:0;">
          <h4>نقشه سایت XML (Sitemap)</h4>
          <span class="dm-badge dm-badge--success tabular">${toPersianDigits(count)} نشانی</span>
        </div>
        <div class="field">
          <label>نشانی نقشه سایت</label>
          <div style="display:flex;gap:0.45rem;">
            <input type="text" class="input mono" readonly value="${escapeHTML(sitemapUrl)}" />
            <button type="button" class="btn btn-secondary btn-sm" id="seo-copy-sitemap">${ICONS.copy}<span>کپی</span></button>
          </div>
        </div>
        <textarea class="textarea mono" rows="10" readonly style="font-size:0.74rem;direction:ltr;text-align:left;">${escapeHTML(xml)}</textarea>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="seo-dl-sitemap">دانلود sitemap.xml</button>
          <a href="/sitemap.xml" target="_blank" class="btn btn-outline btn-sm">باز کردن فایل استاتیک</a>
        </div>
        <span class="text-muted" style="font-size:0.72rem;">صفحات خصوصی و noindex به‌طور خودکار از نقشه سایت حذف می‌شوند.</span>
      </div>

      <!-- Robots.txt -->
      <div class="dm-section-card">
        <div class="dm-panel-head" style="margin-bottom:0;">
          <h4>ویرایشگر robots.txt</h4>
          <span class="dm-badge ${robotsCheck.ok ? 'dm-badge--success' : 'dm-badge--error'}">${robotsCheck.ok ? 'معتبر' : 'دارای خطا'}</span>
        </div>
        <textarea id="seo-robots-text" class="textarea mono" rows="10" style="font-size:0.76rem;direction:ltr;text-align:left;">${escapeHTML(robotsText)}</textarea>
        ${robotsCheck.errors.map((er) => `<div class="coupon-feedback coupon-feedback--error">${escapeHTML(er)}</div>`).join('')}
        ${robotsCheck.warnings.map((wr) => `<div class="coupon-feedback coupon-feedback--info">${escapeHTML(wr)}</div>`).join('')}
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" id="seo-save-robots">ذخیره و بررسی</button>
          <button type="button" class="btn btn-secondary btn-sm" id="seo-reset-robots">بازنشانی امن</button>
          <button type="button" class="btn btn-outline btn-sm" id="seo-dl-robots">دانلود robots.txt</button>
        </div>
      </div>
    </div>

    <!-- Structured Data Preview -->
    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:0.5rem;">داده‌های ساختاریافته Schema.org (JSON-LD)</h3>
      <p class="text-muted" style="font-size:0.8rem;margin-bottom:0.85rem;">
        تمامی اسکیماها از داده‌های واقعی فروشگاه ساخته می‌شوند و هیچ امتیاز، دیدگاه یا موجودی جعلی تولید نمی‌شود.
      </p>
      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.75rem;">
        ${['organization', 'website', 'product', 'breadcrumb', 'article'].map((k, idx) => `
          <button type="button" class="dm-tab ${idx === 0 ? 'active' : ''}" data-schema-view="${k}">${k}</button>`).join('')}
      </div>
      <textarea id="seo-schema-preview" class="textarea mono" rows="11" readonly style="font-size:0.75rem;direction:ltr;text-align:left;">${escapeHTML(JSON.stringify(sampleSchemas.organization, null, 2))}</textarea>
    </div>`;

  body.querySelector('#seo-copy-sitemap')?.addEventListener('click', async () => {
    const ok = await copyText(sitemapUrl);
    showToast(ok ? 'نشانی Sitemap کپی شد.' : 'خطا در کپی.', ok ? 'success' : 'error');
  });
  body.querySelector('#seo-dl-sitemap')?.addEventListener('click', () => {
    downloadTextFile('sitemap.xml', xml, 'application/xml;charset=utf-8');
  });
  body.querySelector('#seo-dl-robots')?.addEventListener('click', () => {
    downloadTextFile('robots.txt', body.querySelector('#seo-robots-text').value, 'text/plain;charset=utf-8');
  });
  body.querySelector('#seo-reset-robots')?.addEventListener('click', () => {
    body.querySelector('#seo-robots-text').value = generateDefaultRobotsTxt(globalSeo);
  });
  body.querySelector('#seo-save-robots')?.addEventListener('click', () => {
    const val = body.querySelector('#seo-robots-text').value;
    const check = validateRobotsTxt(val);
    const cur = Store.getSeoSettings();
    Store.setSeoSettings({ ...cur, robotsTxt: val });
    showToast(check.ok ? 'robots.txt ذخیره و تایید شد.' : 'robots.txt ذخیره شد، اما دارای خطاهای فنی است.', check.ok ? 'success' : 'error');
    renderTechnicalTab(body, rootEl, ctx);
  });

  body.querySelectorAll('[data-schema-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      body.querySelectorAll('[data-schema-view]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const data = sampleSchemas[btn.dataset.schemaView] || {};
      body.querySelector('#seo-schema-preview').value = JSON.stringify(data, null, 2);
    });
  });
}

/* ---------------------- 6. URL REDIRECTS (301/302) ---------------------- */
function renderRedirectsTab(body, rootEl, ctx) {
  const redirects = Store.getSeoRedirects();
  const editing = editingRedirectId ? redirects.find((r) => r.id === editingRedirectId) : null;

  body.innerHTML = `
    <div class="panel" style="margin-bottom:1rem;">
      <h3 style="font-size:1rem;margin-bottom:0.85rem;">${editing ? 'ویرایش تغییر مسیر' : 'افزودن تغییر مسیر جدید (301 / 302)'}</h3>
      <form id="seo-redir-form" class="form-grid">
        <div class="field">
          <label for="rd-src">نشانی مبدأ (Source) *</label>
          <input id="rd-src" class="input mono" required value="${escapeHTML(editing?.source || '')}" placeholder="/pages/old-page.html" />
        </div>
        <div class="field">
          <label for="rd-dest">نشانی مقصد (Destination) *</label>
          <input id="rd-dest" class="input mono" required value="${escapeHTML(editing?.destination || '')}" placeholder="/pages/new-page.html" />
        </div>
        <div class="field">
          <label for="rd-code">کد وضعیت</label>
          <select id="rd-code" class="select mono">
            <option value="301" ${(!editing || editing.code === 301) ? 'selected' : ''}>301 (دائمی)</option>
            <option value="302" ${editing?.code === 302 ? 'selected' : ''}>302 (موقت)</option>
          </select>
        </div>
        <div class="field">
          <label for="rd-note">یادداشت (اختیاری)</label>
          <input id="rd-note" class="input" value="${escapeHTML(editing?.note || '')}" placeholder="مثلاً: تغییر نامک دسته‌بندی" />
        </div>
        <div class="span-2" style="display:flex;gap:0.5rem;">
          <button type="submit" class="btn btn-primary btn-sm">${editing ? 'ذخیره تغییرات' : 'ثبت قانون تغییر مسیر'}</button>
          ${editing ? `<button type="button" class="btn btn-outline btn-sm" id="rd-cancel">انصراف</button>` : ''}
        </div>
      </form>
      <div id="rd-error-box"></div>
    </div>

    <div class="table-wrap">
      <table class="admin-table" style="min-width:740px;">
        <thead><tr><th>نشانی مبدأ</th><th>نشانی مقصد</th><th>کد</th><th>وضعیت</th><th>عملیات</th></tr></thead>
        <tbody>
          ${redirects.length ? redirects.map((r) => `
            <tr>
              <td class="mono" style="direction:ltr;text-align:right;">${escapeHTML(r.source)}</td>
              <td class="mono" style="direction:ltr;text-align:right;">${escapeHTML(r.destination)}</td>
              <td class="mono">${escapeHTML(String(r.code || 301))}</td>
              <td><span class="status-text status-text--${r.active !== false ? 'success' : 'error'}">${r.active !== false ? 'فعال' : 'غیرفعال'}</span></td>
              <td>
                <div class="dm-row-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-rd-edit="${escapeHTML(r.id)}">ویرایش</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-rd-toggle="${escapeHTML(r.id)}">${r.active !== false ? 'غیرفعال' : 'فعال'}</button>
                  <button type="button" class="btn btn-ghost btn-sm text-error" data-rd-del="${escapeHTML(r.id)}">حذف</button>
                </div>
              </td>
            </tr>`).join('') : `<tr><td colspan="5" class="text-muted" style="text-align:center;">هنوز قانون تغییر مسیری ثبت نشده است.</td></tr>`}
        </tbody>
      </table>
    </div>`;

  body.querySelector('#rd-cancel')?.addEventListener('click', () => {
    editingRedirectId = null;
    renderRedirectsTab(body, rootEl, ctx);
  });

  body.querySelector('#seo-redir-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const list = Store.getSeoRedirects();
    const check = validateRedirectRule({
      id: editing?.id,
      source: body.querySelector('#rd-src').value,
      destination: body.querySelector('#rd-dest').value,
      code: Number(body.querySelector('#rd-code').value),
      note: body.querySelector('#rd-note').value,
      active: editing ? editing.active : true,
      createdAt: editing?.createdAt
    }, list, editing?.id || null);

    if (!check.ok) {
      body.querySelector('#rd-error-box').innerHTML = `<div class="coupon-feedback coupon-feedback--error" role="alert">${escapeHTML(check.error)}</div>`;
      showToast(check.error, 'error');
      return;
    }

    const next = editing
      ? list.map((r) => (r.id === editing.id ? check.normalized : r))
      : [check.normalized, ...list];
    Store.setSeoRedirects(next);
    editingRedirectId = null;
    showToast('قانون تغییر مسیر با موفقیت ذخیره شد.', 'success');
    renderRedirectsTab(body, rootEl, ctx);
  });

  body.querySelectorAll('[data-rd-edit]').forEach((b) =>
    b.addEventListener('click', () => {
      editingRedirectId = b.dataset.rdEdit;
      renderRedirectsTab(body, rootEl, ctx);
    })
  );
  body.querySelectorAll('[data-rd-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      const next = Store.getSeoRedirects().map((r) => (r.id === b.dataset.rdToggle ? { ...r, active: r.active === false } : r));
      Store.setSeoRedirects(next);
      renderRedirectsTab(body, rootEl, ctx);
    })
  );
  body.querySelectorAll('[data-rd-del]').forEach((b) =>
    b.addEventListener('click', () => {
      Store.setSeoRedirects(Store.getSeoRedirects().filter((r) => r.id !== b.dataset.rdDel));
      showToast('قانون تغییر مسیر حذف شد.', 'info');
      renderRedirectsTab(body, rootEl, ctx);
    })
  );
}

/* ---------------------- 7. GOOGLE INTEGRATION ---------------------- */
function renderGoogleTab(body, rootEl, ctx) {
  const cfg = Store.getSeoSettings();
  const hasGsc = Boolean(sanitizeGscToken(cfg.gscVerification));
  const hasGa4 = Boolean(sanitizeGa4Id(cfg.ga4MeasurementId));

  body.innerHTML = `
    <div class="panel">
      <h3 style="font-size:1rem;margin-bottom:0.5rem;">اتصال دستی به ابزارهای گوگل</h3>
      <p class="text-muted" style="font-size:0.82rem;margin-bottom:1rem;">
        ثبت کد تأیید و شناسه اندازه‌گیری به‌صورت کاملاً دستی انجام می‌شود و نیازی به سرویس پولی یا API هوش مصنوعی ندارد.
      </p>

      <form id="seo-google-form" class="form-grid">
        <div class="field span-2">
          <label for="sg-gsc">کد تأیید Google Search Console (مقدار content یا کل تگ meta)</label>
          <input id="sg-gsc" class="input mono" value="${escapeHTML(cfg.gscVerification || '')}" placeholder="مثلاً: abcDEF123456..." />
          <div class="coupon-feedback ${hasGsc ? 'coupon-feedback--info' : ''}" style="margin-top:0.35rem;">
            ${hasGsc
              ? 'وضعیت: کد ثبت شده است — تا زمانی که دکمه Verify را در کنسول گوگل نزنید، سایت تأییدشده محسوب نمی‌شود.'
              : 'وضعیت: هنوز کدی ثبت نشده است.'}
          </div>
        </div>

        <div class="field span-2">
          <label for="sg-ga4">شناسه Google Analytics 4 (Measurement ID)</label>
          <input id="sg-ga4" class="input mono" value="${escapeHTML(cfg.ga4MeasurementId || '')}" placeholder="G-XXXXXXXXXX" />
          <div class="coupon-feedback ${hasGa4 ? 'coupon-feedback--info' : ''}" style="margin-top:0.35rem;">
            ${hasGa4
              ? `وضعیت: شناسه ${escapeHTML(sanitizeGa4Id(cfg.ga4MeasurementId))} ذخیره شده است.`
              : 'وضعیت: متصل نیست.'}
          </div>
        </div>

        <div class="span-2">
          <button type="submit" class="btn btn-primary btn-sm">ذخیره کدهای گوگل</button>
        </div>
      </form>
    </div>`;

  body.querySelector('#seo-google-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawGsc = body.querySelector('#sg-gsc').value;
    const rawGa4 = body.querySelector('#sg-ga4').value.trim();
    if (rawGa4 && !isValidGa4Id(rawGa4)) {
      showToast('فرمت شناسه GA4 باید مانند G-XXXXXXXXXX باشد.', 'error');
      return;
    }
    const cur = Store.getSeoSettings();
    Store.setSeoSettings({
      ...cur,
      gscVerification: sanitizeGscToken(rawGsc),
      ga4MeasurementId: sanitizeGa4Id(rawGa4)
    });
    showToast('کدهای اتصال گوگل ذخیره شدند.', 'success');
    renderGoogleTab(body, rootEl, ctx);
  });
}

function renderAuditListHTML(res) {
  return `
    <div class="seo-audit-score">امتیاز بررسی قاعده‌محور: <strong class="tabular">${toPersianDigits(res.score)}٪</strong></div>
    <div class="seo-audit-grid">
      <div>
        <div class="dm-badge dm-badge--success" style="margin-bottom:0.4rem;">موفق (${toPersianDigits(res.passed.length)})</div>
        <ul class="seo-audit-list">${res.passed.map((m) => `<li>${escapeHTML(m)}</li>`).join('') || '<li class="text-muted">—</li>'}</ul>
      </div>
      <div>
        <div class="dm-badge dm-badge--info" style="margin-bottom:0.4rem;">هشدار (${toPersianDigits(res.warnings.length)})</div>
        <ul class="seo-audit-list">${res.warnings.map((m) => `<li>${escapeHTML(m)}</li>`).join('') || '<li class="text-muted">—</li>'}</ul>
      </div>
      <div>
        <div class="dm-badge dm-badge--error" style="margin-bottom:0.4rem;">خطا (${toPersianDigits(res.errors.length)})</div>
        <ul class="seo-audit-list">${res.errors.map((m) => `<li>${escapeHTML(m)}</li>`).join('') || '<li class="text-muted">—</li>'}</ul>
      </div>
      <div>
        <div class="dm-badge dm-badge--muted" style="margin-bottom:0.4rem;">پیشنهاد (${toPersianDigits(res.suggestions.length)})</div>
        <ul class="seo-audit-list">${res.suggestions.map((m) => `<li>${escapeHTML(m)}</li>`).join('') || '<li class="text-muted">—</li>'}</ul>
      </div>
    </div>`;
}
