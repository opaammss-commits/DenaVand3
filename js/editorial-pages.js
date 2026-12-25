/**
 * DENAVAND — Wishlist, Comparison, About, Contact & Journal Controllers
 */

import { Store } from './storage.js';
import { Api } from './api-client.js';
import { ICONS } from './icons.js';
import { escapeHTML, formatToman, getParam, renderMedia, showToast } from './utils.js';
import { getWishlist } from './wishlist.js';
import { getCompareList, toggleCompare, clearCompare } from './comparison.js';
import { renderProductCardHTML } from './products.js';
import { initMasonry } from './masonry.js';
import { addToCart } from './cart.js';
import { applyPageSeo, buildArticleSchema, buildBreadcrumbSchema } from './seo-engine.js';

export function initWishlistPage() {
  const root = document.getElementById('wishlist-root');
  if (!root) return;

  function render() {
    const ids = getWishlist();
    const products = Store.getProducts().filter((p) => ids.includes(p.id));
    if (!products.length) {
      root.innerHTML = `
        <div class="empty-state">
          ${ICONS.heart}
          <h3>لیست علاقه‌مندی‌ها خالی است</h3>
          <p>آثار مورد علاقه خود را با آیکون قلب ذخیره کنید تا دسترسی سریعی داشته باشید.</p>
          <a href="/pages/shop.html" class="btn btn-primary">کشف آثار دِناوند</a>
        </div>`;
      return;
    }
    root.innerHTML = `<div class="masonry-grid" id="wishlist-grid">${products.map((p) => renderProductCardHTML(p, { masonry: true })).join('')}</div>`;
    initMasonry(document.getElementById('wishlist-grid'));
  }

  render();
  window.addEventListener('denavand:wishlist-change', render);
}

export function initComparePage() {
  const root = document.getElementById('compare-root');
  if (!root) return;

  function render() {
    const ids = getCompareList();
    const products = Store.getProducts().filter((p) => ids.includes(p.id));
    if (!products.length) {
      root.innerHTML = `
        <div class="empty-state">
          ${ICONS.compare}
          <h3>محصولی برای مقایسه انتخاب نشده است</h3>
          <p>می‌توانید تا ۴ اثر دِناوند را از فروشگاه برای مقایسه ابعاد، متریال و قیمت انتخاب کنید.</p>
          <a href="/pages/shop.html" class="btn btn-primary">رفتن به فروشگاه</a>
        </div>`;
      return;
    }

    root.innerHTML = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:1rem;">
        <button type="button" class="btn btn-outline btn-sm" id="clear-compare-btn">پاک کردن لیست مقایسه</button>
      </div>
      <div class="compare-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th>مشخصه</th>
              ${products.map((p) => `
                <th style="min-width:200px;">
                  <div style="aspect-ratio:4/3;overflow:hidden;border-radius:var(--radius-xs);margin-bottom:0.75rem;background:var(--surface-secondary);">
                    ${renderMedia(p, p.title)}
                  </div>
                  <a href="/pages/product.html?id=${encodeURIComponent(p.id)}" style="color:var(--text-heading);font-weight:600;display:block;margin-bottom:0.35rem;">${escapeHTML(p.title)}</a>
                  <button type="button" class="text-error" style="font-size:0.74rem;" data-rem-cmp="${escapeHTML(p.id)}">حذف</button>
                </th>`).join('')}
            </tr>
          </thead>
          <tbody>
            <tr><td>قیمت</td>${products.map((p) => `<td class="tabular text-brand"><strong>${formatToman(p.price)}</strong></td>`).join('')}</tr>
            <tr><td>کد اثر</td>${products.map((p) => `<td class="mono">${escapeHTML(p.code)}</td>`).join('')}</tr>
            <tr><td>متریال</td>${products.map((p) => `<td>${escapeHTML(p.materialLabel)}</td>`).join('')}</tr>
            <tr><td>ابعاد</td>${products.map((p) => `<td>${escapeHTML(p.dimensions)}</td>`).join('')}</tr>
            <tr><td>وزن</td>${products.map((p) => `<td>${escapeHTML(p.weight)}</td>`).join('')}</tr>
            <tr><td>وضعیت موجودی</td>${products.map((p) => `<td class="${p.available ? 'text-success' : 'text-error'}">${p.available ? 'موجود' : 'ناموجود'}</td>`).join('')}</tr>
            <tr><td>شخصی‌سازی</td>${products.map((p) => `<td>${p.customizable ? 'دارد' : 'ندارد'}</td>`).join('')}</tr>
            <tr>
              <td>اقدام</td>
              ${products.map((p) => `<td><button type="button" class="btn btn-primary btn-sm btn-block" data-cmp-add="${escapeHTML(p.id)}" ${!p.available ? 'disabled' : ''}>افزودن به سبد</button></td>`).join('')}
            </tr>
          </tbody>
        </table>
      </div>`;

    root.querySelector('#clear-compare-btn')?.addEventListener('click', () => { clearCompare(); render(); });
    root.querySelectorAll('[data-rem-cmp]').forEach((b) => b.addEventListener('click', () => { toggleCompare(b.dataset.remCmp); render(); }));
    root.querySelectorAll('[data-cmp-add]').forEach((b) => b.addEventListener('click', () => {
      const prod = Store.getProducts().find((p) => p.id === b.dataset.cmpAdd);
      if (prod) addToCart(prod);
    }));
  }

  render();
}

export function initBlogPage() {
  const root = document.getElementById('blog-root');
  if (!root) return;

  const articles = Store.getJournal();
  const slug = getParam('article');
  const activeArticle = slug ? articles.find((a) => a.slug === slug) : null;

  if (activeArticle) {
    const globalSeo = Store.getSeoSettings();
    applyPageSeo({
      globalSeo,
      title: `${activeArticle.title} | مجله دِناوند`,
      description: activeArticle.excerpt || globalSeo.defaultMetaDescription,
      canonicalUrl: `/pages/blog.html?article=${encodeURIComponent(activeArticle.slug || activeArticle.id)}`,
      ogType: 'article',
      ogTitle: activeArticle.title,
      ogDescription: activeArticle.excerpt,
      ogImage: activeArticle.image || globalSeo.defaultOgImage,
      jsonLd: [
        buildArticleSchema(globalSeo, activeArticle),
        buildBreadcrumbSchema(globalSeo, [
          { name: 'صفحه اصلی', url: '/' },
          { name: 'مجله دِناوند', url: '/pages/blog.html' },
          { name: activeArticle.title, url: `/pages/blog.html?article=${encodeURIComponent(activeArticle.slug || activeArticle.id)}` }
        ])
      ]
    });
    root.innerHTML = `
      <div class="container-narrow" style="padding-inline:0;">
        <a href="/pages/blog.html" class="section-link" style="margin-bottom:1.5rem;display:inline-flex;">بازگشت به مجله دِناوند</a>
        <div class="journal-meta" style="margin-bottom:0.75rem;">${escapeHTML(activeArticle.category)} · ${escapeHTML(activeArticle.date)} · ${escapeHTML(activeArticle.readTime)}</div>
        <h2 style="font-size:var(--text-3xl);margin-bottom:1.5rem;">${escapeHTML(activeArticle.title)}</h2>
        <div style="aspect-ratio:16/9;overflow:hidden;border-radius:var(--radius-sm);margin-bottom:2rem;border:1px solid var(--border-color);">
          ${renderMedia(activeArticle, activeArticle.title)}
        </div>
        <div class="article-content">
          ${activeArticle.content.map((p) => `<p>${escapeHTML(p)}</p>`).join('')}
        </div>
      </div>`;
    return;
  }

  root.innerHTML = `
    <div class="journal-grid">
      ${articles.map((art) => `
        <a href="/pages/blog.html?article=${encodeURIComponent(art.slug)}" class="journal-card">
          <div class="journal-card-media">${renderMedia(art, art.title)}</div>
          <div class="journal-card-body">
            <div class="journal-meta">${escapeHTML(art.category)} · ${escapeHTML(art.date)} · ${escapeHTML(art.readTime)}</div>
            <h3>${escapeHTML(art.title)}</h3>
            <p>${escapeHTML(art.excerpt)}</p>
            <span style="margin-top:auto;font-size:0.82rem;color:var(--brand-primary);display:inline-flex;align-items:center;gap:0.35rem;">مطالعه مقاله ${ICONS.arrowLeft}</span>
          </div>
        </a>`).join('')}
    </div>`;
}

export function initContactPage() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('ct-name').value.trim();
    const contact = document.getElementById('ct-phone').value.trim();
    const subject = document.getElementById('ct-subject').value.trim();
    const message = document.getElementById('ct-msg').value.trim();
    if (name.length < 2 || contact.length < 5 || message.length < 8) {
      showToast('لطفاً نام، راه ارتباطی و متن پیام را کامل وارد کنید.', 'error');
      return;
    }
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    try {
      await Api.post('/contact-messages', { name, contact, subject, message });
      showToast('پیام شما با موفقیت ثبت شد. به‌زودی با شما تماس می‌گیریم.', 'success');
      form.reset();
    } catch (error) {
      showToast(error.message || 'ثبت پیام انجام نشد. لطفاً دوباره تلاش کنید.', 'error');
    } finally {
      if (submit) submit.disabled = false;
    }
  });
}
