/**
 * DENAVAND — Three-Mode Theme Manager (DARK default, LIGHT, DIM)
 * Applies custom theme overrides saved from the Admin Visual Theme Editor
 * via centralized CSS custom properties without page reload.
 */

import { Store } from './storage.js';
import { DEFAULT_THEMES, THEME_MODES } from '../data/theme-defaults.js';

function hexToRgba(hex, alpha) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return hex;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyThemeTokens(mode, configOverride = null) {
  const cfg = configOverride || Store.getThemeConfig();
  const tokens = cfg[mode] || DEFAULT_THEMES[mode] || DEFAULT_THEMES.dark;
  const root = document.documentElement;

  Object.entries(tokens).forEach(([key, value]) => {
    if (!value) return;
    if (key === '--header-bg' && value.startsWith('#')) {
      root.style.setProperty(key, hexToRgba(value, 0.93));
    } else if (key === '--hover-overlay' && value.startsWith('#')) {
      root.style.setProperty(key, hexToRgba(value, 0.52));
    } else if (key === '--shadow-color' && value.startsWith('#')) {
      root.style.setProperty(key, hexToRgba(value, mode === 'light' ? 0.1 : 0.42));
    } else {
      root.style.setProperty(key, value);
    }
  });
}

let transitionTimer = null;

function applyModeImmediate(valid) {
  document.documentElement.setAttribute('data-theme', valid);
  Store.setThemeMode(valid);
  applyThemeTokens(valid);
  window.dispatchEvent(new CustomEvent('denavand:theme-change', { detail: { mode: valid } }));
}

export function setThemeMode(mode, { animate = true } = {}) {
  const valid = THEME_MODES.includes(mode) ? mode : 'dark';
  const current = getThemeMode();
  if (valid === current) return valid;

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!animate || prefersReduced) {
    applyModeImmediate(valid);
    return valid;
  }

  const root = document.documentElement;
  root.classList.add('theme-transitioning');
  clearTimeout(transitionTimer);

  // Apply synchronously so every rapid click responds instantaneously
  applyModeImmediate(valid);

  transitionTimer = setTimeout(() => {
    root.classList.remove('theme-transitioning');
  }, 320);

  return valid;
}

export function cycleThemeMode() {
  const current = getThemeMode();
  const idx = THEME_MODES.indexOf(current);
  const next = THEME_MODES[(idx + 1) % THEME_MODES.length];
  return setThemeMode(next, { animate: true });
}

export function getThemeMode() {
  return document.documentElement.getAttribute('data-theme') || Store.getThemeMode();
}

export function applyCustomizeBtnTokens(configOverride = null) {
  const cfg = configOverride || Store.getCustomizeBtnConfig();
  const root = document.documentElement;
  root.style.setProperty('--cbtn-c1', cfg.color1 || '#c6a46c');
  root.style.setProperty('--cbtn-c2', cfg.color2 || '#f0d59c');
  root.style.setProperty('--cbtn-c3', cfg.color3 || '#9e6b43');
  root.style.setProperty('--cbtn-bg', cfg.bgColor || '#17191f');
  root.style.setProperty('--cbtn-text', cfg.textColor || '#faf6ee');
  root.style.setProperty('--cbtn-speed', `${Number(cfg.speed) || 3.4}s`);
  root.style.setProperty('--cbtn-glow', String(cfg.glowIntensity ?? 0.72));
}

export function initTheme() {
  const mode = Store.getThemeMode();
  document.documentElement.setAttribute('data-theme', mode);
  applyThemeTokens(mode);
  applyCustomizeBtnTokens();
}
