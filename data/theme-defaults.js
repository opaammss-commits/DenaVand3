/**
 * DENAVAND — Complete Three-Theme Configuration Schema & Defaults
 * Structured for future PHP/MySQL JSON persistence (e.g. `theme_configs` table).
 */

export const THEME_MODES = ['dark', 'light', 'dim'];

export const THEME_LABELS = {
  dark: 'تاریک',
  light: 'روشن',
  dim: 'نیمه‌تاریک'
};

export const THEME_TOKEN_GROUPS = [
  {
    id: 'global',
    title: 'رنگ‌های سراسری و سطوح',
    tokens: [
      { key: '--bg-main', label: 'پس‌زمینه اصلی' },
      { key: '--bg-secondary', label: 'پس‌زمینه ثانویه' },
      { key: '--surface-primary', label: 'سطح اصلی' },
      { key: '--surface-secondary', label: 'سطح ثانویه' },
      { key: '--surface-elevated', label: 'سطح برجسته' },
      { key: '--header-bg', label: 'پس‌زمینه هدر' },
      { key: '--footer-bg', label: 'پس‌زمینه فوتر' }
    ]
  },
  {
    id: 'typography',
    title: 'تایپوگرافی و متون',
    tokens: [
      { key: '--text-primary', label: 'متن اصلی' },
      { key: '--text-secondary', label: 'متن ثانویه' },
      { key: '--text-muted', label: 'متن کمرنگ' },
      { key: '--text-heading', label: 'عنوان‌ها' },
      { key: '--text-inverted', label: 'متن معکوس' },
      { key: '--text-disabled', label: 'متن غیرفعال' }
    ]
  },
  {
    id: 'brand',
    title: 'رنگ‌های هویت برند',
    tokens: [
      { key: '--brand-primary', label: 'رنگ اصلی برند' },
      { key: '--brand-secondary', label: 'رنگ ثانویه برند' },
      { key: '--accent-color', label: 'رنگ تاکیدی (Accent)' },
      { key: '--highlight-color', label: 'رنگ هایلایت' },
      { key: '--decorative-color', label: 'رنگ تزئینی' }
    ]
  },
  {
    id: 'buttons',
    title: 'دکمه‌ها و تعاملات',
    tokens: [
      { key: '--btn-primary-bg', label: 'پس‌زمینه دکمه اصلی' },
      { key: '--btn-primary-text', label: 'متن دکمه اصلی' },
      { key: '--btn-primary-hover', label: 'هاور دکمه اصلی' },
      { key: '--btn-secondary-bg', label: 'پس‌زمینه دکمه ثانویه' },
      { key: '--btn-secondary-text', label: 'متن دکمه ثانویه' },
      { key: '--btn-secondary-hover', label: 'هاور دکمه ثانویه' },
      { key: '--active-color', label: 'حالت فعال (Active)' },
      { key: '--focus-ring', label: 'حلقه فوکوس (Focus)' },
      { key: '--disabled-bg', label: 'پس‌زمینه غیرفعال' }
    ]
  },
  {
    id: 'cards',
    title: 'کارت محصولات',
    tokens: [
      { key: '--card-bg', label: 'پس‌زمینه کارت' },
      { key: '--card-border', label: 'حاشیه کارت' },
      { key: '--card-title', label: 'عنوان محصول' },
      { key: '--card-price', label: 'قیمت محصول' },
      { key: '--discount-badge-bg', label: 'پس‌زمینه نشان تخفیف' },
      { key: '--discount-badge-text', label: 'متن نشان تخفیف' },
      { key: '--wishlist-icon', label: 'آیکون علاقه‌مندی' },
      { key: '--hover-overlay', label: 'پوشش هاور تصویر' }
    ]
  },
  {
    id: 'structure',
    title: 'عناصر ساختاری و فرم‌ها',
    tokens: [
      { key: '--border-color', label: 'خط حاشیه' },
      { key: '--divider-color', label: 'خط جداکننده' },
      { key: '--shadow-color', label: 'رنگ سایه' },
      { key: '--input-bg', label: 'پس‌زمینه ورودی‌ها' },
      { key: '--input-border', label: 'حاشیه ورودی‌ها' },
      { key: '--dropdown-bg', label: 'پس‌زمینه منوهای بازشو' },
      { key: '--modal-bg', label: 'پس‌زمینه پنجره‌ها (Modal)' },
      { key: '--nav-bg', label: 'پس‌زمینه ناوبری' }
    ]
  },
  {
    id: 'status',
    title: 'رنگ‌های وضعیت',
    tokens: [
      { key: '--status-success', label: 'موفقیت' },
      { key: '--status-warning', label: 'هشدار' },
      { key: '--status-error', label: 'خطا' },
      { key: '--status-info', label: 'اطلاعات' }
    ]
  }
];

export const DEFAULT_THEMES = {
  dark: {
    '--bg-main': '#0e0f12',
    '--bg-secondary': '#14161b',
    '--surface-primary': '#181a20',
    '--surface-secondary': '#1f2229',
    '--surface-elevated': '#252932',
    '--header-bg': '#0e0f12',
    '--footer-bg': '#0b0c0f',
    '--text-primary': '#f2efea',
    '--text-secondary': '#bcb7ae',
    '--text-muted': '#8b867c',
    '--text-heading': '#faf8f4',
    '--text-inverted': '#111215',
    '--text-disabled': '#5e5a54',
    '--brand-primary': '#c6a46c',
    '--brand-secondary': '#9c7d49',
    '--accent-color': '#d6b680',
    '--highlight-color': '#e4caa0',
    '--decorative-color': '#463c2b',
    '--btn-primary-bg': '#c6a46c',
    '--btn-primary-text': '#111215',
    '--btn-primary-hover': '#d6b680',
    '--btn-secondary-bg': '#22262f',
    '--btn-secondary-text': '#f2efea',
    '--btn-secondary-hover': '#2d323e',
    '--active-color': '#b49158',
    '--focus-ring': '#d6b680',
    '--disabled-bg': '#1e2026',
    '--card-bg': '#15171c',
    '--card-border': '#262a33',
    '--card-title': '#f2efea',
    '--card-price': '#e4caa0',
    '--discount-badge-bg': '#9e4234',
    '--discount-badge-text': '#faf6f3',
    '--wishlist-icon': '#d8d3c9',
    '--hover-overlay': '#0a0b0e',
    '--border-color': '#272b34',
    '--divider-color': '#1f232b',
    '--shadow-color': '#000000',
    '--input-bg': '#121418',
    '--input-border': '#2f3440',
    '--dropdown-bg': '#181b22',
    '--modal-bg': '#16181f',
    '--nav-bg': '#0e0f12',
    '--status-success': '#4f9e73',
    '--status-warning': '#d49a3a',
    '--status-error': '#cf564a',
    '--status-info': '#5d8fb8'
  },
  light: {
    '--bg-main': '#f6f4ef',
    '--bg-secondary': '#ece8df',
    '--surface-primary': '#ffffff',
    '--surface-secondary': '#f2efe8',
    '--surface-elevated': '#ffffff',
    '--header-bg': '#f6f4ef',
    '--footer-bg': '#ebe6dc',
    '--text-primary': '#181614',
    '--text-secondary': '#4c4740',
    '--text-muted': '#6c665d',
    '--text-heading': '#11100e',
    '--text-inverted': '#faf8f4',
    '--text-disabled': '#9f998f',
    '--brand-primary': '#8a642c',
    '--brand-secondary': '#6b4c1f',
    '--accent-color': '#9e7334',
    '--highlight-color': '#705020',
    '--decorative-color': '#d8ccb8',
    '--btn-primary-bg': '#181614',
    '--btn-primary-text': '#faf8f4',
    '--btn-primary-hover': '#2e2a25',
    '--btn-secondary-bg': '#e7e1d6',
    '--btn-secondary-text': '#181614',
    '--btn-secondary-hover': '#dcd4c5',
    '--active-color': '#8a642c',
    '--focus-ring': '#8a642c',
    '--disabled-bg': '#e9e5dc',
    '--card-bg': '#ffffff',
    '--card-border': '#e1dbd0',
    '--card-title': '#181614',
    '--card-price': '#6e4e1f',
    '--discount-badge-bg': '#9b3528',
    '--discount-badge-text': '#fff9f7',
    '--wishlist-icon': '#3f3a34',
    '--hover-overlay': '#181614',
    '--border-color': '#ddd6c9',
    '--divider-color': '#e6e0d5',
    '--shadow-color': '#181614',
    '--input-bg': '#ffffff',
    '--input-border': '#cfc7b8',
    '--dropdown-bg': '#ffffff',
    '--modal-bg': '#fbfaf7',
    '--nav-bg': '#f6f4ef',
    '--status-success': '#246b45',
    '--status-warning': '#99620f',
    '--status-error': '#a63226',
    '--status-info': '#285d87'
  },
  dim: {
    '--bg-main': '#20242a',
    '--bg-secondary': '#262b32',
    '--surface-primary': '#2b3038',
    '--surface-secondary': '#323842',
    '--surface-elevated': '#39404b',
    '--header-bg': '#20242a',
    '--footer-bg': '#1b1f24',
    '--text-primary': '#edeae4',
    '--text-secondary': '#c0bcb3',
    '--text-muted': '#98938a',
    '--text-heading': '#f7f4ee',
    '--text-inverted': '#1a1d22',
    '--text-disabled': '#6f737a',
    '--brand-primary': '#d1b17a',
    '--brand-secondary': '#b0915b',
    '--accent-color': '#dec18d',
    '--highlight-color': '#ecd5a9',
    '--decorative-color': '#4f483a',
    '--btn-primary-bg': '#d1b17a',
    '--btn-primary-text': '#1b1f24',
    '--btn-primary-hover': '#dec18d',
    '--btn-secondary-bg': '#353b46',
    '--btn-secondary-text': '#edeae4',
    '--btn-secondary-hover': '#404856',
    '--active-color': '#be9d64',
    '--focus-ring': '#dec18d',
    '--disabled-bg': '#2e333c',
    '--card-bg': '#272c34',
    '--card-border': '#3a414c',
    '--card-title': '#f2efe9',
    '--card-price': '#e5cb9d',
    '--discount-badge-bg': '#a8493b',
    '--discount-badge-text': '#fbf6f4',
    '--wishlist-icon': '#dedad1',
    '--hover-overlay': '#14171c',
    '--border-color': '#3c434f',
    '--divider-color': '#313742',
    '--shadow-color': '#080a0e',
    '--input-bg': '#23272e',
    '--input-border': '#434b59',
    '--dropdown-bg': '#2a2f38',
    '--modal-bg': '#282d36',
    '--nav-bg': '#20242a',
    '--status-success': '#5cad81',
    '--status-warning': '#dca649',
    '--status-error': '#d9695d',
    '--status-info': '#70a2cb'
  }
};

export const THEME_PRESETS = [
  {
    id: 'persepolis-gold',
    name: 'تخت‌جمشید (برنجی)',
    mode: 'dark',
    tokens: {
      '--bg-main': '#0e0f12',
      '--surface-primary': '#181a20',
      '--brand-primary': '#c6a46c',
      '--accent-color': '#d6b680',
      '--btn-primary-bg': '#c6a46c',
      '--btn-primary-text': '#111215',
      '--card-price': '#e4caa0'
    }
  },
  {
    id: 'kashan-azure',
    name: 'کاشان (لاجوردی عمیق)',
    mode: 'dark',
    tokens: {
      '--bg-main': '#0c1118',
      '--bg-secondary': '#121923',
      '--surface-primary': '#161f2b',
      '--card-bg': '#141c27',
      '--brand-primary': '#5b92c4',
      '--accent-color': '#7baad4',
      '--btn-primary-bg': '#5b92c4',
      '--btn-primary-text': '#0c1118',
      '--card-price': '#9cc0e0',
      '--focus-ring': '#7baad4'
    }
  },
  {
    id: 'damavand-slate',
    name: 'سنگ دماوند (مینیمال)',
    mode: 'light',
    tokens: {
      '--bg-main': '#f4f3f0',
      '--bg-secondary': '#e9e7e2',
      '--surface-primary': '#ffffff',
      '--brand-primary': '#2d3138',
      '--accent-color': '#49505c',
      '--btn-primary-bg': '#1f2329',
      '--btn-primary-text': '#faf9f7',
      '--card-price': '#2d3138',
      '--focus-ring': '#2d3138'
    }
  },
  {
    id: 'walnut-warm',
    name: 'گردوی کهنه (گرمای چوب)',
    mode: 'dim',
    tokens: {
      '--bg-main': '#211d1a',
      '--bg-secondary': '#28231f',
      '--surface-primary': '#2f2924',
      '--card-bg': '#2b2520',
      '--brand-primary': '#c99a6b',
      '--accent-color': '#daa979',
      '--btn-primary-bg': '#c99a6b',
      '--btn-primary-text': '#1c1815',
      '--card-price': '#e0be96',
      '--focus-ring': '#daa979'
    }
  }
];

export const CONTRAST_CHECKS = [
  { fg: '--text-primary', bg: '--bg-main', label: 'متن اصلی روی پس‌زمینه', min: 4.5 },
  { fg: '--text-secondary', bg: '--surface-primary', label: 'متن ثانویه روی کارت', min: 4.5 },
  { fg: '--btn-primary-text', bg: '--btn-primary-bg', label: 'متن دکمه اصلی', min: 4.5 },
  { fg: '--card-price', bg: '--card-bg', label: 'قیمت روی کارت محصول', min: 4.5 }
];
