/**
 * DENAVAND — Complete Visual Three-Theme Editor
 * Native color picker, HEX input, RGB/HSL readout, Live Desktop/Mobile Preview,
 * WCAG Contrast Warnings, Presets, Unsaved Indicator, Reset, JSON Import/Export.
 */

import { Store } from './storage.js';
import {
  DEFAULT_THEMES,
  THEME_MODES,
  THEME_LABELS,
  THEME_TOKEN_GROUPS,
  THEME_PRESETS,
  CONTRAST_CHECKS
} from '../data/theme-defaults.js';
import { applyThemeTokens, setThemeMode, getThemeMode } from './theme-manager.js';
import {
  contrastRatio,
  escapeHTML,
  hexToRgb,
  isValidHex,
  rgbToHsl,
  showToast,
  toPersianDigits
} from './utils.js';

export function renderThemeEditor(container) {
  if (!container) return;

  let draft = structuredClone(Store.getThemeConfig());
  let editingMode = getThemeMode();
  let previewViewport = 'desktop';
  let hasUnsaved = false;

  function formatColorMeta(hex) {
    if (!isValidHex(hex)) return 'مقدار نامعتبر';
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb);
    return `RGB(${rgb.r}, ${rgb.g}, ${rgb.b}) · HSL(${hsl.h}°, ${hsl.s}%, ${hsl.l}%)`;
  }

  function renderPreviewHTML() {
    const rawTokens = draft[editingMode] || {};
    const defaults = DEFAULT_THEMES[editingMode] || DEFAULT_THEMES.dark;
    const t = Object.fromEntries(Object.keys(defaults).map((key) => [
      key,
      isValidHex(rawTokens[key]) ? rawTokens[key] : defaults[key]
    ]));
    return `
      <div style="background:${t['--bg-main']};color:${t['--text-primary']};font-family:var(--font-persian);direction:rtl;">
        <div style="background:${t['--header-bg']};border-bottom:1px solid ${t['--divider-color']};padding:12px 16px;display:flex;align-items:center;justify-content:space-between;">
          <span style="font-family:var(--font-display-latin);letter-spacing:0.18em;font-weight:600;color:${t['--text-heading']};direction:ltr;">DENAVAND</span>
          <span style="font-size:11px;color:${t['--text-secondary']};">فروشگاه · دسته‌بندی · مجله</span>
        </div>
        <div style="padding:18px 16px;display:grid;grid-template-columns:${previewViewport === 'mobile' ? '1fr' : '1.1fr 0.9fr'};gap:14px;align-items:center;">
          <div>
            <div style="font-size:11px;color:${t['--brand-primary']};margin-bottom:4px;">مجموعه منتخب دِناوند</div>
            <div style="font-size:18px;font-weight:700;color:${t['--text-heading']};margin-bottom:6px;">اصالت در اوج ظرافت</div>
            <div style="font-size:12px;color:${t['--text-secondary']};line-height:1.6;margin-bottom:12px;">نمونه زنده نمایش تایپوگرافی، دکمه‌ها و کارت محصول بر اساس تنظیمات فعلی تم «${THEME_LABELS[editingMode]}».</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <span style="background:${t['--btn-primary-bg']};color:${t['--btn-primary-text']};padding:6px 14px;border-radius:4px;font-size:11px;font-weight:600;">دکمه اصلی</span>
              <span style="background:${t['--btn-secondary-bg']};color:${t['--btn-secondary-text']};border:1px solid ${t['--border-color']};padding:6px 14px;border-radius:4px;font-size:11px;">دکمه ثانویه</span>
            </div>
          </div>
          <div style="background:${t['--card-bg']};border:1px solid ${t['--card-border']};border-radius:4px;overflow:hidden;">
            <div style="position:relative;aspect-ratio:4/3;background:${t['--surface-secondary']};overflow:hidden;">
              <img src="/src/assets/images/product_candle_holder_set_1798132420420.jpg" alt="پیش‌نمایش" style="width:100%;height:100%;object-fit:cover;" referrerpolicy="no-referrer" />
              <span style="position:absolute;top:8px;right:8px;background:${t['--discount-badge-bg']};color:${t['--discount-badge-text']};padding:2px 6px;font-size:10px;border-radius:2px;">۱۴٪ تخفیف</span>
            </div>
            <div style="padding:10px;">
              <div style="font-size:11px;color:${t['--text-muted']};">جاشمعی · گردو</div>
              <div style="font-size:12px;font-weight:600;color:${t['--card-title']};margin:3px 0;">ست جاشمعی دِناوند</div>
              <div style="font-size:12px;font-weight:700;color:${t['--card-price']};">۱,۶۸۰,۰۰۰ تومان</div>
            </div>
          </div>
        </div>
        <div style="padding:10px 16px;background:${t['--bg-secondary']};border-top:1px solid ${t['--divider-color']};display:flex;gap:12px;flex-wrap:wrap;font-size:11px;">
          <span style="color:${t['--status-success']};">موفق</span>
          <span style="color:${t['--status-warning']};">هشدار</span>
          <span style="color:${t['--status-error']};">خطا</span>
          <span style="color:${t['--status-info']};">اطلاعات</span>
        </div>
      </div>`;
  }

  function renderContrastHTML() {
    const t = draft[editingMode];
    return CONTRAST_CHECKS.map((chk) => {
      const ratio = contrastRatio(t[chk.fg] || '#ffffff', t[chk.bg] || '#000000');
      const pass = ratio >= chk.min;
      return `
        <div class="te-contrast-item">
          <span>${escapeHTML(chk.label)}</span>
          <span class="mono ${pass ? 'text-success' : 'text-warning'}" style="font-weight:600;">
            ${ratio.toFixed(2)}:1 · ${pass ? 'مناسب AA' : 'نیاز به بهبود'}
          </span>
        </div>`;
    }).join('');
  }

  function paint() {
    const activeTokens = draft[editingMode];

    container.innerHTML = `
      <div class="te-toolbar">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:0.75rem;">
          <div class="te-mode-tabs" role="tablist" aria-label="انتخاب تم برای ویرایش">
            ${THEME_MODES.map((m) => `
              <button type="button" class="te-mode-btn ${m === editingMode ? 'active' : ''}" data-te-mode="${m}" role="tab" aria-selected="${m === editingMode}">
                ${THEME_LABELS[m]}
              </button>`).join('')}
          </div>
          <span id="te-unsaved-badge" class="status-text status-text--warning ${hasUnsaved ? '' : 'hidden'}">
            تغییرات ذخیره‌نشده وجود دارد
          </span>
        </div>

        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:0.5rem;">
          <button type="button" class="btn btn-secondary btn-sm" id="te-export-btn">خروجی JSON</button>
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            ورود JSON
            <input type="file" id="te-import-input" accept="application/json" class="sr-only" />
          </label>
          <button type="button" class="btn btn-outline btn-sm" id="te-reset-one-btn">بازنشانی این تم</button>
          <button type="button" class="btn btn-outline btn-sm text-error" id="te-reset-all-btn">بازنشانی همه</button>
          <button type="button" class="btn btn-ghost btn-sm" id="te-cancel-btn" ${!hasUnsaved ? 'disabled' : ''}>لغو</button>
          <button type="button" class="btn btn-primary btn-sm" id="te-save-btn">ذخیره تغییرات</button>
        </div>
      </div>

      <div class="te-layout">
        <div>
          <div class="te-group">
            <div class="te-group-head"><span>پالت‌های آماده (Presets)</span></div>
            <div style="padding:1rem 1.25rem;" class="te-presets-grid">
              ${THEME_PRESETS.map((p) => `
                <button type="button" class="te-preset-card" data-te-preset="${escapeHTML(p.id)}">
                  <div style="font-size:0.84rem;font-weight:600;color:var(--text-heading);">${escapeHTML(p.name)}</div>
                  <div class="text-muted" style="font-size:0.72rem;margin-top:2px;">مبنا: ${THEME_LABELS[p.mode]}</div>
                  <div class="te-preset-swatches">
                    <span style="background:${p.tokens['--bg-main'] || DEFAULT_THEMES[p.mode]['--bg-main']};"></span>
                    <span style="background:${p.tokens['--surface-primary'] || DEFAULT_THEMES[p.mode]['--surface-primary']};"></span>
                    <span style="background:${p.tokens['--brand-primary']};"></span>
                    <span style="background:${p.tokens['--accent-color']};"></span>
                  </div>
                </button>`).join('')}
            </div>
          </div>

          ${THEME_TOKEN_GROUPS.map((grp) => `
            <div class="te-group">
              <div class="te-group-head">
                <span>${escapeHTML(grp.title)}</span>
                <span class="text-muted" style="font-size:0.72rem;">${toPersianDigits(grp.tokens.length)} رنگ</span>
              </div>
              <div class="te-group-body">
                ${grp.tokens.map((tok) => {
                  const val = activeTokens[tok.key] || '#000000';
                  return `
                    <div class="te-token-row">
                      <label class="te-token-label" for="hex-${tok.key}">
                        <span>${escapeHTML(tok.label)}</span>
                        <span class="mono" style="font-size:0.65rem;color:var(--text-muted);">${tok.key}</span>
                      </label>
                      <div class="te-picker-wrap">
                        <input type="color" class="te-color-input" data-te-color="${tok.key}" value="${isValidHex(val) ? val : '#000000'}" aria-label="${escapeHTML(tok.label)}" />
                        <input type="text" id="hex-${tok.key}" class="te-hex-input" data-te-hex="${tok.key}" value="${escapeHTML(val)}" maxlength="7" />
                      </div>
                      <span class="te-meta-line" data-te-meta="${tok.key}">${escapeHTML(formatColorMeta(val))}</span>
                    </div>`;
                }).join('')}
              </div>
            </div>`).join('')}
        </div>

        <div class="te-preview-sticky">
          <div class="te-preview-shell">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.85rem;">
              <strong style="font-size:0.9rem;color:var(--text-heading);">پیش‌نمایش زنده (${THEME_LABELS[editingMode]})</strong>
              <div class="te-mode-tabs">
                <button type="button" class="te-mode-btn ${previewViewport === 'desktop' ? 'active' : ''}" data-te-vp="desktop">دسکتاپ</button>
                <button type="button" class="te-mode-btn ${previewViewport === 'mobile' ? 'active' : ''}" data-te-vp="mobile">موبایل</button>
              </div>
            </div>
            <div class="te-preview-canvas ${previewViewport === 'mobile' ? 'is-mobile' : 'is-desktop'}" id="te-preview-canvas">
              ${renderPreviewHTML()}
            </div>
          </div>

          <div class="te-preview-shell">
            <strong style="font-size:0.9rem;color:var(--text-heading);display:block;margin-bottom:0.75rem;">بررسی کنتراست دسترس‌پذیری (WCAG 2.2 AA)</strong>
            <div class="te-contrast-list" id="te-contrast-list">
              ${renderContrastHTML()}
            </div>
          </div>
        </div>
      </div>`;

    bindEvents();
  }

  function updateTokenLive(key, val) {
    if (!isValidHex(val)) return;
    draft[editingMode][key] = val.toLowerCase();
    hasUnsaved = true;
    document.getElementById('te-unsaved-badge')?.classList.remove('hidden');
    const cancelBtn = document.getElementById('te-cancel-btn');
    if (cancelBtn) cancelBtn.disabled = false;

    const meta = container.querySelector(`[data-te-meta="${key}"]`);
    if (meta) meta.textContent = formatColorMeta(val);

    const preview = document.getElementById('te-preview-canvas');
    if (preview) preview.innerHTML = renderPreviewHTML();

    const contrastEl = document.getElementById('te-contrast-list');
    if (contrastEl) contrastEl.innerHTML = renderContrastHTML();

    // Live apply immediately if editing the currently active theme
    if (editingMode === getThemeMode()) {
      applyThemeTokens(editingMode, draft);
    }
  }

  function bindEvents() {
    container.querySelectorAll('[data-te-mode]').forEach((btn) =>
      btn.addEventListener('click', () => {
        editingMode = btn.dataset.teMode;
        setThemeMode(editingMode);
        applyThemeTokens(editingMode, draft);
        paint();
      })
    );

    container.querySelectorAll('[data-te-vp]').forEach((btn) =>
      btn.addEventListener('click', () => {
        previewViewport = btn.dataset.teVp;
        paint();
      })
    );

    container.querySelectorAll('[data-te-color]').forEach((input) =>
      input.addEventListener('input', (e) => {
        const key = e.target.dataset.teColor;
        const val = e.target.value;
        const hexInput = container.querySelector(`[data-te-hex="${key}"]`);
        if (hexInput) hexInput.value = val;
        updateTokenLive(key, val);
      })
    );

    container.querySelectorAll('[data-te-hex]').forEach((input) =>
      input.addEventListener('input', (e) => {
        const key = e.target.dataset.teHex;
        const val = e.target.value.trim();
        if (isValidHex(val)) {
          const colorInput = container.querySelector(`[data-te-color="${key}"]`);
          if (colorInput && val.length === 7) colorInput.value = val;
          updateTokenLive(key, val);
        }
      })
    );

    container.querySelectorAll('[data-te-preset]').forEach((btn) =>
      btn.addEventListener('click', () => {
        const preset = THEME_PRESETS.find((p) => p.id === btn.dataset.tePreset);
        if (!preset) return;
        editingMode = preset.mode;
        draft[editingMode] = { ...DEFAULT_THEMES[editingMode], ...preset.tokens };
        hasUnsaved = true;
        setThemeMode(editingMode);
        applyThemeTokens(editingMode, draft);
        showToast(`پالت «${preset.name}» به عنوان پیش‌نویس اعمال شد.`, 'info');
        paint();
      })
    );

    container.querySelector('#te-save-btn')?.addEventListener('click', () => {
      Store.setThemeConfig(draft);
      applyThemeTokens(getThemeMode(), draft);
      hasUnsaved = false;
      showToast('تنظیمات رنگ‌های سه تم با موفقیت ذخیره شد.', 'success');
      paint();
    });

    container.querySelector('#te-cancel-btn')?.addEventListener('click', () => {
      draft = structuredClone(Store.getThemeConfig());
      hasUnsaved = false;
      applyThemeTokens(getThemeMode(), draft);
      showToast('تغییرات ذخیره‌نشده لغو شد.', 'info');
      paint();
    });

    container.querySelector('#te-reset-one-btn')?.addEventListener('click', () => {
      draft[editingMode] = structuredClone(DEFAULT_THEMES[editingMode]);
      hasUnsaved = true;
      applyThemeTokens(editingMode, draft);
      showToast(`تم «${THEME_LABELS[editingMode]}» به حالت پیش‌فرض بازنشانی شد.`, 'info');
      paint();
    });

    container.querySelector('#te-reset-all-btn')?.addEventListener('click', () => {
      draft = structuredClone(DEFAULT_THEMES);
      Store.setThemeConfig(draft);
      hasUnsaved = false;
      applyThemeTokens(getThemeMode(), draft);
      showToast('هر سه تم به پیکربندی پیش‌فرض دِناوند بازگشتند.', 'success');
      paint();
    });

    container.querySelector('#te-export-btn')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'denavand-theme-config.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('فایل JSON تنظیمات تم دریافت شد.', 'success');
    });

    container.querySelector('#te-import-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed.dark && !parsed.light && !parsed.dim) throw new Error('invalid');
          draft = {
            dark: { ...DEFAULT_THEMES.dark, ...(parsed.dark || {}) },
            light: { ...DEFAULT_THEMES.light, ...(parsed.light || {}) },
            dim: { ...DEFAULT_THEMES.dim, ...(parsed.dim || {}) }
          };
          hasUnsaved = true;
          applyThemeTokens(editingMode, draft);
          showToast('تنظیمات تم از فایل JSON بارگذاری شد. برای ثبت نهایی ذخیره کنید.', 'success');
          paint();
        } catch {
          showToast('ساختار فایل JSON معتبر نیست.', 'error');
        }
      };
      reader.readAsText(file);
    });
  }

  paint();
}
