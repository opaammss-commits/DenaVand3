/**
 * DENAVAND — Three-Mode Theme Manager (DARK default, LIGHT, DIM)
 * Applies custom theme overrides saved from the Admin Visual Theme Editor
 * via centralized CSS custom properties without page reload.
 */

import { Store } from './storage.js';
import { DEFAULT_THEMES, THEME_MODES, THEME_TOKEN_GROUPS } from '../data/theme-defaults.js';
import { isValidHex } from './utils.js';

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

const ALLOWED_THEME_TOKENS = new Set(THEME_TOKEN_GROUPS.flatMap(group => group.tokens.map(token => token.key)));

function safeColor(value, fallback) {
  return isValidHex(value) ? value : fallback;
}

export function applyThemeTokens(mode, configOverride = null) {
  const cfg = configOverride || Store.getThemeConfig();
  const defaults = DEFAULT_THEMES[mode] || DEFAULT_THEMES.dark;
  const tokens = cfg?.[mode] || defaults;
  const root = document.documentElement;

  for (const key of ALLOWED_THEME_TOKENS) {
    const value = safeColor(tokens[key], defaults[key]);
    if (key === '--header-bg') {
      root.style.setProperty(key, hexToRgba(value, 0.93));
    } else if (key === '--hover-overlay') {
      root.style.setProperty(key, hexToRgba(value, 0.52));
    } else if (key === '--shadow-color') {
      root.style.setProperty(key, hexToRgba(value, mode === 'light' ? 0.1 : 0.42));
    } else {
      root.style.setProperty(key, value);
    }
  }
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
  root.style.setProperty('--cbtn-c1', safeColor(cfg.color1, '#c6a46c'));
  root.style.setProperty('--cbtn-c2', safeColor(cfg.color2, '#f0d59c'));
  root.style.setProperty('--cbtn-c3', safeColor(cfg.color3, '#9e6b43'));
  root.style.setProperty('--cbtn-bg', safeColor(cfg.bgColor, '#17191f'));
  root.style.setProperty('--cbtn-text', safeColor(cfg.textColor, '#faf6ee'));
  const speed = Number(cfg.speed);
  const glow = Number(cfg.glowIntensity);
  root.style.setProperty('--cbtn-speed', `${Number.isFinite(speed) ? Math.min(8, Math.max(1.5, speed)) : 3.4}s`);
  root.style.setProperty('--cbtn-glow', String(Number.isFinite(glow) ? Math.min(1, Math.max(0.2, glow)) : 0.72));
}

export function initTheme() {
  const mode = Store.getThemeMode();
  document.documentElement.setAttribute('data-theme', mode);
  applyThemeTokens(mode);
  applyCustomizeBtnTokens();
}
