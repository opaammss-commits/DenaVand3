/**
 * DENAVAND — Dynamic Homepage Renderer
 * Reads section visibility/order and Hero copy from Admin Homepage Config.
 */

import { Store } from './storage.js';
import { TRUST_ITEMS } from '../data/navigation.js';
import { ICONS } from './icons.js';
import { escapeHTML, sanitizeSafeHref } from './utils.js';
import { renderProductCardHTML } from './products.js';
import { initMasonry } from './masonry.js';

export function initHomepage() {
  const root = document.getElementById('homepage-root');
  if (!root) return;

  const hp = Store.getHomepageConfig();
  const products = Store.getProducts();

  const heroHTML = `
    <section class="hero" aria-label="معرفی دِناوند">
      <div class="container hero-grid">
        <div class="hero-content">
          <h1 class="hero-title">${escapeHTML(hp.hero.title)}</h1>
          <p class="hero-subtitle">${escapeHTML(hp.hero.subtitle)}</p>
          <div class="hero-actions">
            <a href="${escapeHTML(sanitizeSafeHref(hp.hero.ctaHref) || '/pages/shop.html')}" class="btn btn-primary btn-lg">
              ${escapeHTML(hp.hero.ctaText)}
              ${ICONS.arrowLeft}
            </a>
            <a href="/pages/category.html" class="btn btn-secondary btn-lg">
              ${ICONS.grid}
              دسته‌بندی‌ها
            </a>
            <a href="${escapeHTML(sanitizeSafeHref(hp.hero.secondaryHref) || '/pages/shop.html')}" class="btn btn-outline btn-lg">
              ${escapeHTML(hp.hero.secondaryText)}
            </a>
          </div>
        </div>
      </div>
    </section>`;

  const renderers = {
    masonry: () => `
      <section class="section section-surface" id="explore-section">
        <div class="container">
          <div class="masonry-grid" id="home-masonry-grid">
            ${products.slice(0, 12).map((p) => renderProductCardHTML(p, { masonry: true })).join('')}
          </div>
        </div>
      </section>`,

    trust: () => `
      <section class="section-tight">
        <div class="container">
          <div class="trust-grid">
            ${TRUST_ITEMS.map((item) => `
              <div class="trust-item">
                <h3>${escapeHTML(item.title)}</h3>
                <p>${escapeHTML(item.desc)}</p>
              </div>`).join('')}
          </div>
        </div>
      </section>`
  };

  const orderedSections = hp.sections
    .filter((s) => s.visible && renderers[s.id])
    .map((s) => renderers[s.id]())
    .join('');

  root.innerHTML = heroHTML + orderedSections;

  const masonryGrid = document.getElementById('home-masonry-grid');
  initMasonry(masonryGrid);
}
