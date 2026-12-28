/**
 * DENAVAND — Utilities: Persian Numbers, Currency, Safe HTML, Color/Contrast Math & Architectural SVG Artwork
 */

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(val) {
  return String(val ?? '').replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEnglishDigits(val) {
  return String(val ?? '').replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)));
}

export function formatToman(amount) {
  const num = Number(amount) || 0;
  return `${toPersianDigits(num.toLocaleString('en-US'))} تومان`;
}

export function escapeHTML(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getParam(key) {
  return new URLSearchParams(window.location.search).get(key);
}

export function debounce(fn, wait = 200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export function calcDiscountPercent(price, oldPrice) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function getProductLeadDays(product, defaultDays = 10) {
  if (product?.readyToShip) return 0;
  if (product?.shippingDays !== undefined && product?.shippingDays !== null && product?.shippingDays !== '') {
    const parsed = Number(product.shippingDays);
    if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed);
  }
  return defaultDays;
}

export function getEstimatedShippingDate(leadDays = 10) {
  const days = Math.max(0, Math.round(Number(leadDays) || 0));
  const target = new Date();
  target.setDate(target.getDate() + days);
  try {
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
    const parts = Object.fromEntries(fmt.formatToParts(target).map((p) => [p.type, p.value]));
    if (parts.weekday && parts.day && parts.month) {
      return `${parts.weekday} ${parts.day} ${parts.month}`;
    }
    return fmt.format(target);
  } catch {
    return `${toPersianDigits(days)} روز آینده`;
  }
}

export function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    container.setAttribute('role', 'status');
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'opacity 180ms ease, transform 180ms ease';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

/* Color & WCAG 2.2 AA Contrast Utilities (used by Theme Visual Editor) */
export function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string') return { r: 0, g: 0, b: 0 };
  const clean = hex.trim().replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 0, g: 0, b: 0 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      case bn: h = (rn - gn) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function isValidHex(val) {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(val || '').trim());
}

function relLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function contrastRatio(hexA, hexB) {
  const l1 = relLuminance(hexA);
  const l2 = relLuminance(hexB);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

/* Bespoke Architectural Inline SVG Compositions for secondary catalog slots & safe fallbacks */
export function renderProductArtSVG(preset = 'column-study', label = 'DENAVAND') {
  const safeLabel = escapeHTML(label);
  const designs = {
    'column-study': `
      <svg class="art-svg" viewBox="0 0 400 540" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <defs>
          <linearGradient id="bgCol" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1b1c20"/><stop offset="100%" stop-color="#101114"/>
          </linearGradient>
          <linearGradient id="walnutCol" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#5c3f2a"/><stop offset="50%" stop-color="#7c563a"/><stop offset="100%" stop-color="#3c281b"/>
          </linearGradient>
        </defs>
        <rect width="400" height="540" fill="url(#bgCol)"/>
        <rect x="82" y="70" width="236" height="400" fill="none" stroke="#c6a46c" stroke-opacity="0.22" stroke-width="1"/>
        <rect x="130" y="110" width="140" height="28" fill="#c6a46c" fill-opacity="0.82"/>
        <rect x="148" y="148" width="104" height="270" fill="url(#walnutCol)"/>
        <g stroke="#24170f" stroke-width="3">
          <line x1="164" y1="148" x2="164" y2="418"/><line x1="182" y1="148" x2="182" y2="418"/>
          <line x1="200" y1="148" x2="200" y2="418"/><line x1="218" y1="148" x2="218" y2="418"/>
          <line x1="236" y1="148" x2="236" y2="418"/>
        </g>
        <rect x="118" y="424" width="164" height="22" fill="#2b211a" stroke="#c6a46c" stroke-opacity="0.45"/>
        <text x="200" y="498" text-anchor="middle" fill="#c6a46c" fill-opacity="0.7" font-family="Cormorant Garamond, serif" font-size="13" letter-spacing="4">APADANA STUDY</text>
      </svg>`,
    'monogram-plaque': `
      <svg class="art-svg" viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="420" height="420" fill="#171614"/>
        <rect x="40" y="128" width="340" height="164" rx="4" fill="#4f3726" stroke="#c6a46c" stroke-opacity="0.5" stroke-width="1.5"/>
        <rect x="56" y="144" width="308" height="132" fill="#1e1c1a" stroke="#c6a46c" stroke-opacity="0.3"/>
        <path d="M90 250 L130 198 L170 250 M120 250 L130 232 L140 250" fill="none" stroke="#c6a46c" stroke-width="1.4" stroke-opacity="0.8"/>
        <line x1="196" y1="186" x2="196" y2="236" stroke="#c6a46c" stroke-opacity="0.35"/>
        <text x="275" y="212" text-anchor="middle" fill="#ece4d6" font-family="Cormorant Garamond, serif" font-size="22" letter-spacing="4">DENAVAND</text>
        <text x="275" y="236" text-anchor="middle" fill="#c6a46c" font-family="Vazirmatn, sans-serif" font-size="11" opacity="0.85">حکاکی اختصاصی نام</text>
      </svg>`,
    'grid-coasters': `
      <svg class="art-svg" viewBox="0 0 480 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="480" height="360" fill="#18191d"/>
        <g transform="translate(84,78)" fill="none" stroke-width="1.5">
          <polygon points="56,0 112,32 112,96 56,128 0,96 0,32" fill="#5e412c" stroke="#c6a46c" stroke-opacity="0.6"/>
          <polygon points="56,18 96,41 96,87 56,110 16,87 16,41" stroke="#c6a46c" stroke-opacity="0.45"/>
          <circle cx="56" cy="64" r="16" stroke="#e4caa0" stroke-opacity="0.5"/>
        </g>
        <g transform="translate(184,152)" fill="none" stroke-width="1.5">
          <polygon points="56,0 112,32 112,96 56,128 0,96 0,32" fill="#463122" stroke="#c6a46c" stroke-opacity="0.7"/>
          <polygon points="56,18 96,41 96,87 56,110 16,87 16,41" stroke="#c6a46c" stroke-opacity="0.5"/>
          <polygon points="56,34 82,64 56,94 30,64" stroke="#e4caa0" stroke-opacity="0.55"/>
        </g>
        <g transform="translate(284,78)" fill="none" stroke-width="1.5">
          <polygon points="56,0 112,32 112,96 56,128 0,96 0,32" fill="#705139" stroke="#c6a46c" stroke-opacity="0.55"/>
          <polygon points="56,18 96,41 96,87 56,110 16,87 16,41" stroke="#261910" stroke-opacity="0.7"/>
          <circle cx="56" cy="64" r="22" stroke="#c6a46c" stroke-opacity="0.45"/>
        </g>
      </svg>`,
    'shamsa-circle': `
      <svg class="art-svg" viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="420" height="420" fill="#15171c"/>
        <circle cx="210" cy="210" r="142" fill="#3d2c20" stroke="#c6a46c" stroke-opacity="0.45" stroke-width="2"/>
        <circle cx="210" cy="210" r="118" fill="#1d1a18" stroke="#c6a46c" stroke-opacity="0.35"/>
        <g transform="translate(210,210)" stroke="#c6a46c" fill="none" stroke-width="1.2">
          <rect x="-70" y="-70" width="140" height="140" transform="rotate(0)" opacity="0.75"/>
          <rect x="-70" y="-70" width="140" height="140" transform="rotate(30)" opacity="0.6"/>
          <rect x="-70" y="-70" width="140" height="140" transform="rotate(60)" opacity="0.45"/>
          <circle r="38" fill="#5b402c" fill-opacity="0.85" stroke="#e4caa0"/>
          <circle r="16" stroke="#c6a46c" opacity="0.7"/>
        </g>
      </svg>`,
    'desk-tray': `
      <svg class="art-svg" viewBox="0 0 480 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="480" height="360" fill="#16171b"/>
        <rect x="70" y="96" width="340" height="168" rx="6" fill="#4f3726" stroke="#c6a46c" stroke-opacity="0.4" stroke-width="1.5"/>
        <rect x="88" y="114" width="140" height="132" rx="3" fill="#231c17"/>
        <rect x="242" y="114" width="150" height="60" rx="3" fill="#1c1d21"/>
        <rect x="242" y="186" width="70" height="60" rx="3" fill="#231c17"/>
        <rect x="324" y="186" width="68" height="60" rx="3" fill="#1c1d21"/>
        <line x1="104" y1="146" x2="212" y2="146" stroke="#c6a46c" stroke-opacity="0.65" stroke-width="5" stroke-linecap="round"/>
      </svg>`,
    'light-arch': `
      <svg class="art-svg" viewBox="0 0 400 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <defs>
          <radialGradient id="archGlow" cx="50%" cy="62%" r="45%">
            <stop offset="0%" stop-color="#e4b76e" stop-opacity="0.42"/>
            <stop offset="100%" stop-color="#121317" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="400" height="500" fill="#121317"/>
        <rect width="400" height="500" fill="url(#archGlow)"/>
        <path d="M110 380 V200 A90 90 0 0 1 290 200 V380 Z" fill="rgba(255,255,255,0.03)" stroke="#e4caa0" stroke-opacity="0.72" stroke-width="1.6"/>
        <path d="M138 380 V210 A62 62 0 0 1 262 210 V380" fill="none" stroke="#c6a46c" stroke-opacity="0.45" stroke-width="1"/>
        <path d="M150 300 L200 220 L250 300" fill="none" stroke="#e4caa0" stroke-opacity="0.75" stroke-width="1.3"/>
        <rect x="92" y="380" width="216" height="36" rx="3" fill="#5b3d28" stroke="#c6a46c" stroke-opacity="0.4"/>
      </svg>`,
    'mountain-blueprint': `
      <svg class="art-svg" viewBox="0 0 480 340" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="480" height="340" fill="#14161a"/>
        <g stroke="#c6a46c" stroke-opacity="0.12" stroke-width="0.8">
          <line x1="0" y1="85" x2="480" y2="85"/><line x1="0" y1="170" x2="480" y2="170"/>
          <line x1="0" y1="255" x2="480" y2="255"/><line x1="120" y1="0" x2="120" y2="340"/>
          <line x1="240" y1="0" x2="240" y2="340"/><line x1="360" y1="0" x2="360" y2="340"/>
        </g>
        <path d="M30 245 L110 175 L175 210 L248 92 L322 186 L378 148 L450 245" fill="none" stroke="#d6b680" stroke-width="2"/>
        <path d="M30 265 L125 205 L195 232 L252 135 L318 208 L385 182 L450 265" fill="none" stroke="#8a7450" stroke-width="1.2"/>
        <text x="240" y="308" text-anchor="middle" fill="#c6a46c" fill-opacity="0.7" font-family="JetBrains Mono, monospace" font-size="11">ELEVATION 5610M · DNV CAD</text>
      </svg>`,
    'persepolis-grid': `
      <svg class="art-svg" viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="420" height="420" fill="#141518"/>
        <g transform="translate(210,210)" stroke="#c6a46c" fill="none" stroke-opacity="0.65" stroke-width="1.3">
          <polygon points="0,-130 92,-92 130,0 92,92 0,130 -92,92 -130,0 -92,-92"/>
          <polygon points="0,-90 64,-64 90,0 64,64 0,90 -64,64 -90,0 -64,-64" stroke-opacity="0.45"/>
          <line x1="-130" y1="0" x2="130" y2="0" stroke-opacity="0.25"/>
          <line x1="0" y1="-130" x2="0" y2="130" stroke-opacity="0.25"/>
          <rect x="-46" y="-46" width="92" height="92" transform="rotate(45)"/>
        </g>
      </svg>`,
    'candle-elevation': `
      <svg class="art-svg" viewBox="0 0 420 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${safeLabel}">
        <rect width="420" height="420" fill="#17171a"/>
        <rect x="112" y="130" width="76" height="106" fill="none" stroke="#c6a46c" stroke-opacity="0.6"/>
        <rect x="112" y="236" width="76" height="114" fill="#523927" stroke="#c6a46c" stroke-opacity="0.35"/>
        <rect x="228" y="210" width="84" height="62" fill="none" stroke="#c6a46c" stroke-opacity="0.6"/>
        <rect x="228" y="272" width="84" height="78" fill="#523927" stroke="#c6a46c" stroke-opacity="0.35"/>
        <line x1="76" y1="350" x2="344" y2="350" stroke="#8b867c" stroke-opacity="0.4"/>
      </svg>`
  };

  return designs[preset] || designs['column-study'];
}

export function renderMedia(item, alt = '') {
  const safeAlt = escapeHTML(alt || item?.title || 'اثر دِناوند');
  const safeImage = sanitizeSafeImgSrc(item?.image);
  if (safeImage) {
    return `<img src="${escapeHTML(safeImage)}" alt="${safeAlt}" loading="lazy" referrerpolicy="no-referrer" />`;
  }
  return renderProductArtSVG(item?.artPreset || 'column-study', alt || item?.title || 'اثر دِناوند');
}

export function sanitizeSafeHref(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val) || val.startsWith('/')) return val;
  return '';
}

export function sanitizeSafeImgSrc(raw) {
  const val = String(raw || '').trim();
  if (!val || /[\u0000-\u001f\u007f]/.test(val)) return '';
  if (/^https:\/\//i.test(val)) return val;
  const localPath = val.split(/[?#]/, 1)[0];
  const safeLocalPath = val.startsWith('/') && !val.startsWith('//') &&
    !val.includes('\\') && !localPath.split('/').some(segment => segment === '.' || segment === '..');
  return safeLocalPath ? val : '';
}

export function renderTrustModalHTML(cfg, icons) {
  const items = (Array.isArray(cfg?.items) ? cfg.items : []).filter((it) => it && it.enabled !== false);
  const title = cfg?.modalTitle || 'خرید مطمئن از دِناوند';
  const subtitle = cfg?.modalSubtitle || '';

  return `
    <div class="trust-modal-inner">
      <div class="trust-modal-head">
        <span class="trust-modal-head-icon" aria-hidden="true">${icons.shield || ''}</span>
        <div>
          <h3>${escapeHTML(title)}</h3>
          ${subtitle ? `<p>${escapeHTML(subtitle)}</p>` : ''}
        </div>
      </div>

      <div class="trust-modal-grid">
        ${items.map((it) => {
          const safeUrl = sanitizeSafeHref(it.linkUrl);
          const safeImg = sanitizeSafeImgSrc(it.badgeImageUrl);
          const isExternal = /^https?:\/\//i.test(safeUrl);
          const relAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
          const iconMarkup = safeImg
            ? `<img src="${escapeHTML(safeImg)}" alt="${escapeHTML(it.title)}" class="trust-card-badge-img" referrerpolicy="no-referrer" />`
            : `<span class="trust-card-icon" aria-hidden="true">${icons[it.icon] || icons.shield || ''}</span>`;
          const visual = (safeImg && safeUrl)
            ? `<a href="${escapeHTML(safeUrl)}"${relAttr} class="trust-card-media-link" aria-label="${escapeHTML(it.title)}">${iconMarkup}</a>`
            : iconMarkup;

          return `
            <div class="trust-modal-card ${it.id === 'trust-enamad' ? 'trust-modal-card--featured' : ''}">
              <div class="trust-modal-card-top">
                ${visual}
                <h4>${escapeHTML(it.title)}</h4>
              </div>
              <p>${escapeHTML(it.description)}</p>
              ${safeUrl
                ? `<a href="${escapeHTML(safeUrl)}"${relAttr} class="trust-modal-link">
                     <span>${escapeHTML(it.linkLabel || 'مشاهده جزئیات')}</span>
                     ${icons.arrowLeft || ''}
                   </a>`
                : (it.id === 'trust-enamad'
                    ? `<span class="trust-modal-pending">لینک استعلام اینماد پس از فعال‌سازی در این بخش قرار می‌گیرد.</span>`
                    : '')}
            </div>`;
        }).join('')}
      </div>
    </div>`;
}
