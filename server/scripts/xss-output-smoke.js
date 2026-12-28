import { escapeHTML, renderMedia, sanitizeSafeHref, sanitizeSafeImgSrc } from '../../js/utils.js';

const payload = `"><img src=x onerror=alert(1)> & '`;
const escaped = escapeHTML(payload);
const expected = '&quot;&gt;&lt;img src=x onerror=alert(1)&gt; &amp; &#39;';
if (escaped !== expected || /[<>"']/.test(escaped)) {
  throw new Error('HTML text/attribute escaping regression detected');
}
if (sanitizeSafeHref('javascript:alert(1)') !== '' ||
    sanitizeSafeImgSrc('javascript:alert(1)') !== '' ||
    sanitizeSafeImgSrc('data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Lz48L3N2Zz4=') !== '') {
  throw new Error('Unsafe URL scheme passed the HTML URL allowlist');
}
const rendered = renderMedia({ image: 'javascript:alert(1)', title: payload }, payload);
if (rendered.includes('javascript:') || rendered.includes('<img src=x') || rendered.includes('<script') || !rendered.includes('&lt;img')) {
  throw new Error('Unsafe image URL or unescaped alt text reached rendered HTML');
}
const safe = renderMedia({ image: '/uploads/product.webp', title: 'Safe product' }, 'Safe product');
if (!safe.includes('src="/uploads/product.webp"')) {
  throw new Error('A valid same-origin image URL was rejected');
}

console.log('XSS output-encoding smoke test passed: escaping, URL schemes and media rendering.');
