/**
 * DENAVAND — Product Comparison State Manager (Up to 4 items)
 */

import { Store } from './storage.js';
import { toPersianDigits, showToast } from './utils.js';

const MAX_COMPARE = 4;

export function getCompareList() {
  return Store.getCompare();
}

export function isCompared(id) {
  return getCompareList().includes(id);
}

export function toggleCompare(id) {
  const list = getCompareList();
  if (list.includes(id)) {
    Store.setCompare(list.filter((x) => x !== id));
    syncCompareUI();
    showToast('از فهرست مقایسه حذف شد.', 'info');
    return false;
  }
  if (list.length >= MAX_COMPARE) {
    showToast('حداکثر ۴ محصول به صورت همزمان قابل مقایسه هستند.', 'info');
    return false;
  }
  Store.setCompare([...list, id]);
  syncCompareUI();
  showToast('به فهرست مقایسه اضافه شد.', 'success');
  return true;
}

export function clearCompare() {
  Store.setCompare([]);
  syncCompareUI();
}

export function syncCompareUI() {
  const list = getCompareList();
  document.querySelectorAll('[data-compare-count]').forEach((el) => {
    el.textContent = list.length > 0 ? toPersianDigits(list.length) : '';
    el.setAttribute('data-count', String(list.length));
  });
  document.querySelectorAll('[data-compare-btn]').forEach((btn) => {
    const active = list.includes(btn.dataset.compareBtn);
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  window.dispatchEvent(new CustomEvent('denavand:compare-change', { detail: { list } }));
}
