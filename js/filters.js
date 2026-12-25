/**
 * DENAVAND — Shop & Category Catalog Controller
 * Dynamic filtering, sorting, active filter chips & continuous masonry layout.
 */

import { Store } from './storage.js';
import { MATERIALS } from '../data/products.js';
import { ICONS } from './icons.js';
import { escapeHTML, formatToman, getParam, renderMedia, toPersianDigits } from './utils.js';
import { renderProductCardHTML } from './products.js';
import { initMasonry } from './masonry.js';
import { applyPageSeo, buildBreadcrumbSchema, formatRobotsDirective } from './seo-engine.js';

export function initCatalogPage({ isCategoryPage = false } = {}) {
  const root = document.getElementById('catalog-root');
  if (!root) return;

  const allProducts = Store.getProducts();
  const categories = Store.getCategories().slice().sort((a, b) => a.order - b.order);
  const maxCatalogPrice = Math.max(...allProducts.map((p) => p.price), 6000000);

  const state = {
    category: getParam('cat') || 'all',
    collection: getParam('collection') || '',
    query: getParam('q') || '',
    materials: [],
    productType: 'all',
    maxPrice: maxCatalogPrice,
    availableOnly: false,
    customOnly: getParam('custom') === '1',
    sort: 'featured'
  };

  const productTypes = Array.from(new Set(allProducts.map((p) => p.productType)));

  const hasDirectFilter = Boolean(getParam('cat') || getParam('collection') || getParam('q') || getParam('custom') === '1');

  function updateBanner() {
    const titleEl = document.getElementById('catalog-page-title');
    const descEl = document.getElementById('catalog-page-desc');
    const crumbEl = document.getElementById('catalog-breadcrumb');
    const cat = categories.find((c) => c.slug === state.category);
    if (titleEl && cat) {
      titleEl.textContent = cat.name;
      if (descEl) descEl.textContent = cat.description;
      if (crumbEl && isCategoryPage) {
        crumbEl.innerHTML = `<a href="/index.html">صفحه اصلی</a><span>/</span><a href="/pages/category.html">دسته‌بندی‌ها</a><span>/</span><span>${escapeHTML(cat.name)}</span>`;
      }
      if (isCategoryPage) {
        const globalSeo = Store.getSeoSettings();
        const cSeo = cat.seo || {};
        applyPageSeo({
          globalSeo,
          title: cSeo.seoTitle || `${cat.name} | دِناوند — DENAVAND`,
          description: cSeo.metaDescription || cat.description || globalSeo.defaultMetaDescription,
          keywords: cSeo.focusKeyword || '',
          canonicalUrl: cSeo.canonicalUrl || `/pages/category.html?cat=${encodeURIComponent(cat.slug)}`,
          robots: formatRobotsDirective(cSeo.robotsIndex, cSeo.robotsFollow),
          ogType: 'website',
          ogTitle: cSeo.ogTitle || cSeo.seoTitle || cat.name,
          ogDescription: cSeo.ogDescription || cSeo.metaDescription || cat.description,
          ogImage: cSeo.ogImage || cat.image || globalSeo.defaultOgImage,
          jsonLd: buildBreadcrumbSchema(globalSeo, [
            { name: 'صفحه اصلی', url: '/' },
            { name: 'دسته‌بندی‌ها', url: '/pages/category.html' },
            { name: cat.name, url: `/pages/category.html?cat=${encodeURIComponent(cat.slug)}` }
          ])
        });
      }
    } else if (titleEl && state.query) {
      titleEl.textContent = `نتایج جستجو برای «${state.query}»`;
      if (descEl) descEl.textContent = 'محصولات منطبق با جستجوی شما در مجموعه دِناوند.';
    } else if (titleEl && state.customOnly) {
      titleEl.textContent = 'محصولات قابل شخصی‌سازی';
      if (descEl) descEl.textContent = 'آثاری که امکان حکاکی نام، تاریخ یا طراحی اختصاصی دارند.';
    } else if (titleEl && isCategoryPage) {
      titleEl.textContent = 'دسته‌بندی‌ها';
      if (descEl) descEl.textContent = 'مجموعه‌های دِناوند را بر اساس کاربرد و فضا انتخاب کنید.';
      if (crumbEl) {
        crumbEl.innerHTML = `<a href="/index.html">صفحه اصلی</a><span>/</span><span>دسته‌بندی‌ها</span>`;
      }
    }
  }

  function renderCategoriesDirectory() {
    updateBanner();
    const countBySlug = allProducts.reduce((acc, p) => {
      acc[p.category] = (acc[p.category] || 0) + 1;
      return acc;
    }, {});

    root.innerHTML = `
      <div class="categories-directory-grid">
        ${categories.map((cat) => {
          const count = countBySlug[cat.slug] || 0;
          return `
            <a href="/pages/category.html?cat=${encodeURIComponent(cat.slug)}" class="cat-dir-card">
              <div class="cat-dir-media">
                ${renderMedia(cat, cat.seo?.imageAlt || Store.getResolvedImageAlt(cat.image, cat.name))}
              </div>
              <div class="cat-dir-body">
                <div class="cat-dir-head">
                  <h2 class="cat-dir-title">${escapeHTML(cat.name)}</h2>
                  <span class="cat-dir-count tabular">${toPersianDigits(count)} محصول</span>
                </div>
                <p class="cat-dir-desc">${escapeHTML(cat.description)}</p>
                <span class="cat-dir-cta">مشاهده آثار ${ICONS.arrowLeft}</span>
              </div>
            </a>`;
        }).join('')}
      </div>

      <div class="cat-dir-footer">
        <div>
          <strong style="display:block;color:var(--text-heading);margin-bottom:4px;">می‌خواهید همه آثار را یکجا ببینید؟</strong>
          <span class="text-muted" style="font-size:0.84rem;">تمامی ${toPersianDigits(allProducts.length)} محصول دِناوند در صفحه فروشگاه با فیلتر قیمت و متریال در دسترس هستند.</span>
        </div>
        <a href="/pages/shop.html" class="btn btn-primary">مشاهده همه محصولات ${ICONS.arrowLeft}</a>
      </div>`;
  }

  function getFiltered() {
    let list = allProducts.filter((p) => {
      if (state.category !== 'all' && p.category !== state.category) return false;
      if (state.collection && !(p.collections || []).includes(state.collection)) return false;
      if (state.query) {
        const hay = `${p.title} ${p.code} ${p.materialLabel} ${p.productType} ${p.description}`.toLowerCase();
        if (!hay.includes(state.query.toLowerCase())) return false;
      }
      if (state.materials.length && !state.materials.includes(p.material)) return false;
      if (state.productType !== 'all' && p.productType !== state.productType) return false;
      if (p.price > state.maxPrice) return false;
      if (state.availableOnly && !p.available) return false;
      if (state.customOnly && !p.customizable) return false;
      return true;
    });

    switch (state.sort) {
      case 'price-asc': list.sort((a, b) => a.price - b.price); break;
      case 'price-desc': list.sort((a, b) => b.price - a.price); break;
      case 'newest': list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0)); break;
      case 'popular': list.sort((a, b) => (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0)); break;
      default: list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
    }
    return list;
  }

  function renderChips() {
    const chips = [];
    if (state.category !== 'all') {
      const cat = categories.find((c) => c.slug === state.category);
      chips.push({ label: `دسته: ${cat?.name || state.category}`, clear: () => { state.category = 'all'; } });
    }
    if (state.query) {
      chips.push({ label: `جستجو: ${state.query}`, clear: () => { state.query = ''; } });
    }
    if (state.collection) {
      chips.push({ label: `مجموعه: ${state.collection}`, clear: () => { state.collection = ''; } });
    }
    state.materials.forEach((mId) => {
      const m = MATERIALS.find((x) => x.id === mId);
      chips.push({ label: m?.label || mId, clear: () => { state.materials = state.materials.filter((x) => x !== mId); } });
    });
    if (state.productType !== 'all') {
      chips.push({ label: `نوع: ${state.productType}`, clear: () => { state.productType = 'all'; } });
    }
    if (state.maxPrice < maxCatalogPrice) {
      chips.push({ label: `سقف قیمت: ${formatToman(state.maxPrice)}`, clear: () => { state.maxPrice = maxCatalogPrice; } });
    }
    if (state.availableOnly) {
      chips.push({ label: 'فقط موجود', clear: () => { state.availableOnly = false; } });
    }
    if (state.customOnly) {
      chips.push({ label: 'قابل شخصی‌سازی', clear: () => { state.customOnly = false; } });
    }
    return chips;
  }

  function render() {
    updateBanner();
    const filtered = getFiltered();
    const chips = renderChips();

    root.innerHTML = `
      ${isCategoryPage ? `
        <div class="filter-tabs" style="margin-bottom:2rem;">
          <a href="/pages/category.html" class="filter-tab">همه دسته‌ها</a>
          ${categories.map((c) => `
            <button type="button" class="filter-tab ${state.category === c.slug ? 'active' : ''}" data-cat-pick="${escapeHTML(c.slug)}">${escapeHTML(c.name)}</button>`).join('')}
        </div>` : ''}

      <div class="catalog-layout">
        <aside class="filter-sidebar" id="filter-sidebar" aria-label="فیلترهای محصولات">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem;">
            <strong style="font-size:0.9rem;color:var(--text-heading);">فیلترها</strong>
            <button type="button" class="text-brand" style="font-size:0.75rem;" id="clear-all-filters">پاک کردن همه</button>
          </div>

          <div class="filter-group">
            <div class="filter-group-title">دسته‌بندی</div>
            <select class="select" id="filter-category-select" aria-label="انتخاب دسته‌بندی">
              <option value="all">همه دسته‌بندی‌ها</option>
              ${categories.map((c) => `<option value="${escapeHTML(c.slug)}" ${state.category === c.slug ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
            </select>
          </div>

          <div class="filter-group">
            <div class="filter-group-title">محدوده قیمت</div>
            <input type="range" class="range-input" id="filter-price-range" min="500000" max="${maxCatalogPrice}" step="100000" value="${state.maxPrice}" aria-label="حداکثر قیمت" />
            <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-muted);margin-top:6px;">
              <span>تا</span>
              <span class="tabular text-heading" id="filter-price-val">${formatToman(state.maxPrice)}</span>
            </div>
          </div>

          <div class="filter-group">
            <div class="filter-group-title">متریال ساخت</div>
            ${MATERIALS.map((m) => `
              <label class="check-row">
                <span class="check-label">
                  <input type="checkbox" value="${escapeHTML(m.id)}" data-mat-check ${state.materials.includes(m.id) ? 'checked' : ''} />
                  <span>${escapeHTML(m.label)}</span>
                </span>
              </label>`).join('')}
          </div>

          <div class="filter-group">
            <div class="filter-group-title">نوع محصول</div>
            <select class="select" id="filter-type-select" aria-label="انتخاب نوع محصول">
              <option value="all">همه انواع</option>
              ${productTypes.map((t) => `<option value="${escapeHTML(t)}" ${state.productType === t ? 'selected' : ''}>${escapeHTML(t)}</option>`).join('')}
            </select>
          </div>

          <div class="filter-group">
            <div class="filter-group-title">وضعیت و سفارش</div>
            <label class="check-row">
              <span class="check-label">
                <input type="checkbox" id="filter-available" ${state.availableOnly ? 'checked' : ''} />
                <span>فقط کالاهای موجود</span>
              </span>
            </label>
            <label class="check-row">
              <span class="check-label">
                <input type="checkbox" id="filter-custom" ${state.customOnly ? 'checked' : ''} />
                <span>قابل شخصی‌سازی</span>
              </span>
            </label>
          </div>
        </aside>

        <div>
          <div class="catalog-toolbar">
            <div style="display:flex;align-items:center;gap:0.75rem;">
              <button type="button" class="btn btn-secondary btn-sm mobile-filter-btn" id="mobile-filter-toggle">
                ${ICONS.filter}
                فیلترها
              </button>
              <span style="font-size:0.84rem;color:var(--text-secondary);">
                <strong class="tabular">${toPersianDigits(filtered.length)}</strong> محصول یافت شد
              </span>
            </div>

            <div style="display:flex;align-items:center;gap:0.5rem;">
              <label for="catalog-sort" class="text-muted" style="font-size:0.78rem;white-space:nowrap;">مرتب‌سازی:</label>
              <select class="select" id="catalog-sort" style="width:auto;min-width:165px;padding:0.45rem 0.75rem;">
                <option value="featured" ${state.sort === 'featured' ? 'selected' : ''}>منتخب دِناوند</option>
                <option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>جدیدترین</option>
                <option value="popular" ${state.sort === 'popular' ? 'selected' : ''}>محبوب‌ترین</option>
                <option value="price-asc" ${state.sort === 'price-asc' ? 'selected' : ''}>ارزان‌ترین</option>
                <option value="price-desc" ${state.sort === 'price-desc' ? 'selected' : ''}>گران‌ترین</option>
              </select>
            </div>
          </div>

          ${chips.length ? `
            <div class="active-filters">
              ${chips.map((ch, idx) => `
                <span class="active-filter-chip">
                  ${escapeHTML(ch.label)}
                  <button type="button" data-remove-chip="${idx}" aria-label="حذف فیلتر">${ICONS.close}</button>
                </span>`).join('')}
            </div>` : ''}

          ${filtered.length
            ? `<div class="masonry-grid" id="catalog-masonry-grid">
                 ${filtered.map((p) => renderProductCardHTML(p, { masonry: true })).join('')}
               </div>`
            : `<div class="empty-state">
                 <h3>محصولی با این فیلترها یافت نشد</h3>
                 <p>محدوده قیمت یا فیلترهای انتخاب‌شده را تغییر دهید تا آثار بیشتری نمایش داده شوند.</p>
                 <button type="button" class="btn btn-primary btn-sm" id="empty-reset-btn">پاک کردن فیلترها</button>
               </div>`}
        </div>
      </div>`;

    const grid = document.getElementById('catalog-masonry-grid');
    if (grid) initMasonry(grid);

    root.querySelector('#mobile-filter-toggle')?.addEventListener('click', () => {
      document.getElementById('filter-sidebar')?.classList.toggle('mobile-open');
    });

    root.querySelector('#filter-category-select')?.addEventListener('change', (e) => {
      state.category = e.target.value;
      render();
    });

    root.querySelectorAll('[data-cat-pick]').forEach((b) =>
      b.addEventListener('click', () => {
        state.category = b.dataset.catPick;
        render();
      })
    );

    const range = root.querySelector('#filter-price-range');
    range?.addEventListener('input', (e) => {
      document.getElementById('filter-price-val').textContent = formatToman(e.target.value);
    });
    range?.addEventListener('change', (e) => {
      state.maxPrice = Number(e.target.value);
      render();
    });

    root.querySelectorAll('[data-mat-check]').forEach((cb) =>
      cb.addEventListener('change', () => {
        state.materials = Array.from(root.querySelectorAll('[data-mat-check]:checked')).map((el) => el.value);
        render();
      })
    );

    root.querySelector('#filter-type-select')?.addEventListener('change', (e) => {
      state.productType = e.target.value;
      render();
    });

    root.querySelector('#filter-available')?.addEventListener('change', (e) => {
      state.availableOnly = e.target.checked;
      render();
    });

    root.querySelector('#filter-custom')?.addEventListener('change', (e) => {
      state.customOnly = e.target.checked;
      render();
    });

    root.querySelector('#catalog-sort')?.addEventListener('change', (e) => {
      state.sort = e.target.value;
      render();
    });

    root.querySelectorAll('[data-remove-chip]').forEach((btn) =>
      btn.addEventListener('click', () => {
        chips[Number(btn.dataset.removeChip)]?.clear();
        render();
      })
    );

    const resetAll = () => {
      state.category = 'all';
      state.collection = '';
      state.query = '';
      state.materials = [];
      state.productType = 'all';
      state.maxPrice = maxCatalogPrice;
      state.availableOnly = false;
      state.customOnly = false;
      render();
    };
    root.querySelector('#clear-all-filters')?.addEventListener('click', resetAll);
    root.querySelector('#empty-reset-btn')?.addEventListener('click', resetAll);
  }

  if (isCategoryPage && !hasDirectFilter) {
    renderCategoriesDirectory();
  } else {
    render();
  }
}
