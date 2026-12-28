import assert from 'node:assert/strict';
import { generateBulkCoupons, generateCouponCode } from '../../js/discount-engine.js';

for (const length of [4, 6, 8, 12, 16]) {
  const code = generateCouponCode({ prefix: 'TEST', length });
  assert.match(code, new RegExp('^TEST-[A-HJ-NP-Z2-9]{' + length + '}$'));
}

const generated = generateBulkCoupons({ prefix: 'CI', count: 100, length: 8 });
assert.equal(generated.length, 100);
assert.equal(new Set(generated.map(item => item.code)).size, 100);
assert.ok(generated.every(item => /^CI-[A-HJ-NP-Z2-9]{8}$/.test(item.code)));

console.log('Verified secure coupon code format and bulk uniqueness.');
