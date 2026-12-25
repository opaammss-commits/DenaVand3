/**
 * DENAVAND — Live Persian Search Experience
 * Supports thumbnails, category suggestions, recent searches, clear, empty state & keyboard navigation.
 */

import { Store } from './storage.js';
import { ICONS } from './icons.js';
import { escapeHTML, formatToman, renderMedia, debounce, toPersianDigits } from './utils.js';

function normalizePersian(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\s]+/g, ' ')
    .trim();
}

export function initSearchOverlay() {
  const overlay = document.getElementById('search-overlay');
  const input = document.getElementById('global-search-input');
  const clearBtn = document.getElementById('global-search-clear');
  const closeBtn = document.getElementById('global-search-close');
  const resultsEl = document.getElementById('global-search-results');
  const backdrop = document.getElementById('site-backdrop');
  if (!overlay || !input || !resultsEl) return;

  let activeIdx = -1;

  function openSearch() {
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('open');
    renderResults(input.value);
    setTimeout(() => input.focus(), 60);
  }

  function closeSearch() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.drawer.open, .modal.open')) {
      backdrop?.classList.remove('open');
    }
  }

  function renderResults(rawQuery) {
    activeIdx = -1;
    const query = normalizePersian(rawQuery);
    const products = Store.getProducts();
    const categories = Store.getCategories();
    const history = Store.getSearchHistory();

    clearBtn?.classList.toggle('hidden', !rawQuery.trim());

    if (!query) {
      resultsEl.innerHTML = `
        <div class="search-results-grid">
          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.75rem;">
              <span class="mega-menu-title" style="margin:0;">جستجوهای اخیر</span>
              ${history.length ? `<button type="button" class="text-muted" style="font-size:0.72rem;" id="clear-history-btn">پاک‌سازی</button>` : ''}
            </div>
            <div class="search-suggestion-list">
              ${history.length
                ? history.map((term) => `<button type="button" class="search-suggestion-item" data-search-term="${escapeHTML(term)}"><span>${escapeHTML(term)}</span>${ICONS.arrowLeft}</button>`).join('')
                : `<p class="text-muted" style="font-size:0.8rem;">هنوز جستجویی ثبت نشده است.</p>`}
            </div>
            <div class="mega-menu-title" style="margin-top:1.5rem;">دسته‌بندی‌های محبوب</div>
            <div class="search-suggestion-list">
              ${categories.slice(0, 5).map((cat) => `<a href="/pages/category.html?cat=${encodeURIComponent(cat.slug)}" class="search-suggestion-item"><span>${escapeHTML(cat.name)}</span>${ICONS.arrowLeft}</a>`).join('')}
            </div>
          </div>
          <div>
            <div class="mega-menu-title">پیشنهادهای منتخب دِناوند</div>
            <div class="search-products-list">
              ${products.slice(0, 6).map((p) => `
                <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" class="search-product-row" data-kbd-item>
                  ${renderMedia(p, p.title)}
                  <div style="min-width:0;">
                    <div style="font-size:0.82rem;color:var(--text-heading);font-weight:500;">${escapeHTML(p.title)}</div>
                    <div class="price-current tabular" style="font-size:0.78rem;margin-top:4px;">${formatToman(p.price)}</div>
                  </div>
                </a>`).join('')}
            </div>
          </div>
        </div>`;
      bindDynamic();
      return;
    }

    const matchedCats = categories.filter((c) => normalizePersian(`${c.name} ${c.description}`).includes(query));
    const matchedProducts = products.filter((p) =>
      normalizePersian(`${p.title} ${p.code} ${p.materialLabel} ${p.productType} ${p.description}`).includes(query)
    );

    if (!matchedProducts.length && !matchedCats.length) {
      resultsEl.innerHTML = `
        <div class="empty-state" style="padding:2.5rem 1rem;border:0;background:transparent;">
          <h3>نتیجه‌ای برای «${escapeHTML(rawQuery)}» یافت نشد</h3>
          <p>واژه کوتاه‌تری امتحان کنید؛ مانند: دیوارکوب، جاشمعی، گردو، عودسوز یا تخت‌جمشید.</p>
          <a href="/pages/shop.html" class="btn btn-secondary btn-sm">مشاهده همه محصولات</a>
        </div>`;
      return;
    }

    resultsEl.innerHTML = `
      <div class="search-results-grid">
        <div>
          <div class="mega-menu-title">دسته‌بندی‌های مرتبط (${toPersianDigits(matchedCats.length)})</div>
          <div class="search-suggestion-list">
            ${matchedCats.length
              ? matchedCats.map((c) => `<a href="/pages/category.html?cat=${encodeURIComponent(c.slug)}" class="search-suggestion-item" data-kbd-item><span>${escapeHTML(c.name)}</span>${ICONS.arrowLeft}</a>`).join('')
              : `<p class="text-muted" style="font-size:0.8rem;">دسته‌ای یافت نشد.</p>`}
          </div>
          <a href="/pages/shop.html?q=${encodeURIComponent(rawQuery.trim())}" class="btn btn-outline btn-sm btn-block" style="margin-top:1.25rem;">مشاهده نتایج کامل در فروشگاه</a>
        </div>
        <div>
          <div class="mega-menu-title">محصولات یافت‌شده (${toPersianDigits(matchedProducts.length)})</div>
          <div class="search-products-list">
            ${matchedProducts.slice(0, 6).map((p) => `
              <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" class="search-product-row" data-kbd-item>
                ${renderMedia(p, p.title)}
                <div style="min-width:0;">
                  <div style="font-size:0.82rem;color:var(--text-heading);font-weight:500;">${escapeHTML(p.title)}</div>
                  <div class="text-muted" style="font-size:0.72rem;margin-top:2px;">${escapeHTML(p.materialLabel)}</div>
                  <div class="price-current tabular" style="font-size:0.78rem;margin-top:4px;">${formatToman(p.price)}</div>
                </div>
              </a>`).join('')}
          </div>
        </div>
      </div>`;
    bindDynamic();
  }

  function bindDynamic() {
    resultsEl.querySelectorAll('[data-search-term]').forEach((btn) => {
      btn.addEventListener('click', () => {
        input.value = btn.dataset.searchTerm;
        renderResults(input.value);
      });
    });
    resultsEl.querySelector('#clear-history-btn')?.addEventListener('click', () => {
      Store.clearSearchHistory();
      renderResults('');
    });
  }

  document.querySelectorAll('[data-open-search]').forEach((btn) => btn.addEventListener('click', openSearch));
  closeBtn?.addEventListener('click', closeSearch);
  clearBtn?.addEventListener('click', () => {
    input.value = '';
    renderResults('');
    input.focus();
  });

  const debouncedRender = debounce((val) => renderResults(val), 150);
  input.addEventListener('input', (e) => debouncedRender(e.target.value));

  input.addEventListener('keydown', (e) => {
    const items = Array.from(resultsEl.querySelectorAll('[data-kbd-item]'));
    if (e.key === 'ArrowDown' && items.length) {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % items.length;
      items.forEach((el, i) => el.classList.toggle('is-active', i === activeIdx));
      items[activeIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp' && items.length) {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + items.length) % items.length;
      items.forEach((el, i) => el.classList.toggle('is-active', i === activeIdx));
      items[activeIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      if (activeIdx >= 0 && items[activeIdx]) {
        e.preventDefault();
        Store.addSearchHistory(input.value);
        items[activeIdx].click();
      } else if (input.value.trim()) {
        Store.addSearchHistory(input.value);
        window.location.href = `/pages/shop.html?q=${encodeURIComponent(input.value.trim())}`;
      }
    } else if (e.key === 'Escape') {
      closeSearch();
    }
  });
}
