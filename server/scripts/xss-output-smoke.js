import { escapeHTML } from '../../js/utils.js';

const payload = `"><img src=x onerror=alert(1)> & '`;
const escaped = escapeHTML(payload);
const expected = '&quot;&gt;&lt;img src=x onerror=alert(1)&gt; &amp; &#39;';
if (escaped !== expected) {
  throw new Error('HTML text/attribute escaping regression detected');
}
if (/[<>"']/.test(escaped)) {
  throw new Error('Escaped output still contains HTML metacharacters');
}

console.log('XSS output-encoding smoke test passed: HTML metacharacters are encoded.');
