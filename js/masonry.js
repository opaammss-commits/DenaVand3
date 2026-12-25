/**
 * DENAVAND — True CSS Grid Calculated Row-Span Masonry Engine
 * Ensures correct RTL reading order, zero card overlap, and fluid responsiveness.
 */

const ROW_HEIGHT = 10; // matches grid-auto-rows: 10px in components.css

function resizeItem(item) {
  const card = item.firstElementChild;
  if (!card) return;
  const height = card.getBoundingClientRect().height;
  const mb = parseFloat(window.getComputedStyle(item).marginBottom) || 20;
  const rowSpan = Math.ceil((height + mb) / ROW_HEIGHT);
  item.style.gridRowEnd = `span ${Math.max(rowSpan, 1)}`;
}

export function layoutMasonry(gridEl) {
  if (!gridEl) return;
  gridEl.querySelectorAll('.masonry-item').forEach(resizeItem);
}

const observed = new WeakSet();

export function initMasonry(gridEl) {
  if (!gridEl) return;

  const relayout = () => window.requestAnimationFrame(() => layoutMasonry(gridEl));

  relayout();
  // Re-run after images load and fonts settle
  gridEl.querySelectorAll('img').forEach((img) => {
    if (!img.complete) {
      img.addEventListener('load', relayout, { once: true });
      img.addEventListener('error', relayout, { once: true });
    }
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(relayout);
  }

  if (!observed.has(gridEl)) {
    observed.add(gridEl);
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(relayout);
      ro.observe(gridEl);
    }
    window.addEventListener('resize', relayout);
  }
}
