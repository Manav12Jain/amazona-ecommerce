import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { answer, rank } from './matching.js';
import { retained } from './recommendations.js';
import { redemption, rewardSummary } from './rewards.js';
import { applySale } from './sales.js';
import { fingerprint, distance } from './images.js';

const catalog = [
  { _id: 'a', name: 'Black jeans', category: 'Pants', price: 60, countInStock: 2 },
  { _id: 'b', name: 'Slim jeans', category: 'Pants', price: 55, countInStock: 1 },
  { _id: 'c', name: 'Blue shirt', category: 'Shirts', price: 75, countInStock: 2 },
  { _id: 'd', name: 'Black jeans', category: 'Pants', price: 55, countInStock: 0 },
];

test('personalization excludes seeds and unavailable items and incorporates co-purchases', () => {
  assert.deepEqual(rank(catalog, ['a']).map((p) => p._id), ['b']);
  const picks = rank(catalog, ['a'], ['a'], new Map([['c', 12]]));
  assert.equal(picks[0]._id, 'c');
  assert.deepEqual(rank(catalog, ['unknown']), []);
});

test('assistant respects budget, stock, aliases and follow-up context', () => {
  const result = answer(catalog, 'Cheapest trousers under $70');
  assert.deepEqual(result.items.map((p) => p._id), ['b', 'a']);
  assert.match(answer(catalog, 'compare these', ['a', 'b']).message, /5.00 less/);
  assert.deepEqual(answer(catalog, 'show cheaper ones', ['a', 'b']).items.map((p) => p._id), ['b']);
  assert.equal(answer(catalog, 'shirts under $75').items.length, 0);
  assert.equal(answer(catalog, 'shirts up to $75').items.length, 1);
  assert.equal(answer(catalog, 'shirts under $50').items.length, 0);
  assert.equal(answer(catalog, 'televisions').items.length, 0);
});

test('assistant does not discard missing attributes or substitute another color', () => {
  for (const text of ['purple shirts', 'show me purple shirts under $100', 'mauve shirts', 'only purple ones']) {
    assert.deepEqual(answer(catalog, text, ['c']).items, []);
  }
  assert.deepEqual(answer(catalog, 'purple shirts').items, []);
  assert.equal(answer(catalog, 'show me cheap blue t-shirts').items[0]._id, 'c');
  const shirt = { ...catalog[2], variants: [
    { _id: 's', color: 'Blue', size: 'S', price: 75, countInStock: 0 },
    { _id: 'm', color: 'Blue', size: 'M', price: 80, countInStock: 1 },
    { _id: 'red', color: 'Red', size: 'S', price: 50, countInStock: 2 },
  ] };
  assert.deepEqual(answer([shirt], 'blue shirts size S').items, []);
  assert.deepEqual(answer([shirt], 'blue shirts under $80').items, []);
  assert.equal(answer([shirt], 'blue shirts size M').items[0].variant, 'm');
  shirt.variants[1].countInStock = 0;
  assert.deepEqual(answer([shirt], 'blue shirts').items, []);
});

test('sale prices and original discounts are restored across variants', () => {
  const product = { price: 90, basePrice: 100, variants: [
    { regularPrice: 100, countInStock: 2 }, { regularPrice: 50, countInStock: 0 },
  ], flash: { start: new Date(10), end: new Date(20), normal: 10, percent: 30 } };
  applySale(product, new Date(9));
  assert.equal(product.price, 90);
  assert.equal(product.flash.active, false);
  applySale(product, new Date(10));
  assert.equal(product.price, 70);
  assert.equal(product.variants[1].price, 35);
  applySale(product, new Date(20));
  assert.equal(product.flash, undefined);
  assert.equal(product.price, 90);
  assert.equal(product.variants[1].price, 45);
});

test('returned quantities adjust rewards, redemptions and purchase seeds', () => {
  const order = { createdAt: new Date(), isPaid: true, isDelivered: true,
    itemsPrice: 202, discountPrice: 2, pointsUsed: 200,
    orderItems: [{ _id: 'line', product: 'a', price: 101, qty: 2 }],
    requests: [{ item: 'line', qty: 1, kind: 'Return', status: 'Refunded' }] };
  assert.deepEqual(retained(order), ['a']);
  assert.equal(rewardSummary([order]).earned, 100);
  assert.equal(rewardSummary([order]).spent, 100);
  assert.equal(rewardSummary([{ ...order, isDelivered: false }]).earned, 0);
  assert.equal(rewardSummary([{ ...order, cancelledAt: new Date() }]).spent, 0);
  order.requests[0].qty = 2;
  assert.deepEqual(retained(order), []);
  assert.equal(rewardSummary([order]).spent, 0);
  assert.equal(rewardSummary([order]).earned, 0);
});

test('points must be available whole dollars and cannot stack with coupons', () => {
  assert.equal(redemption(200, 250, 300).value, 2);
  assert.throws(() => redemption(150, 250, 300));
  assert.throws(() => redemption(300, 250, 300));
  assert.throws(() => redemption(200, 250, 199));
  assert.throws(() => redemption(200, 250, 300, 'SAVE'));
});

test('photos compare consistently across resolutions and reject invalid input', async () => {
  const photo = (background, size) => sharp({ create: { width: size, height: size, channels: 3, background } }).png().toBuffer();
  const sample = await fingerprint(await photo('red', 32));
  const same = await fingerprint(await photo('red', 100));
  const other = await fingerprint(await photo('blue', 32));
  assert.ok(distance(sample, same) < distance(sample, other));
  await assert.rejects(() => fingerprint(Buffer.from('invalid')));
});
