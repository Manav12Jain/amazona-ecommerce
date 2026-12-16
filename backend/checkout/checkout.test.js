import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { totals, sellerView, cents } from './pricing.js';
import { verifyStripe, verifyPayPal, stripeEvent } from './providers.js';

const items = [
  { seller: 'first', qty: 1, price: 120 },
  { seller: 'second', qty: 1, price: 100 },
];
const coupon = { code: 'SAVE10', active: true, minimum: 90, type: 'percent', value: 10 };

test('standard shipping preserves the free shipping threshold and tax', () => {
  assert.equal(totals([items[1]], {}).totalPrice, 125);
  assert.equal(totals(items, {}).totalPrice, 253);
});

test('a coupon reduces taxable merchandise, with gift and express charged once', () => {
  const options = { delivery: 'Express', giftWrap: true };
  const prices = totals(items, options, coupon);
  assert.equal(prices.discountPrice, 22);
  assert.equal(prices.taxPrice, 29.7);
  assert.equal(prices.totalPrice, 242.7);
  assert.equal(totals(items, {}, { ...coupon, type: 'fixed', value: 500 }).totalPrice, 0);
});

test('reject unavailable coupons and unsupported checkout options', () => {
  for (const patch of [{ active: false }, { minimum: 500 }, { expiresAt: new Date(0) }]) {
    assert.throws(() => totals(items, {}, { ...coupon, ...patch }));
  }
  assert.throws(() => totals(items, { delivery: 'invalid' }));
  assert.throws(() => totals(items, { giftWrap: 'false' }));
});

test('seller views exclude other items and payment details and preserve cents', () => {
  const rows = items.concat({ seller: 'third', qty: 3, price: 12.31 });
  const order = { orderItems: rows, paymentResult: { id: 'private' },
    ...totals(rows, { giftWrap: true, delivery: 'Express' }, coupon) };
  const parts = rows.map((row) => sellerView(order, row.seller));
  for (const view of parts) {
    assert.equal(view.orderItems.length, 1);
    assert.equal(view.paymentResult, undefined);
  }
  assert.equal(sellerView(order, 'outsider'), null);
  assert.equal(parts.reduce((sum, part) => sum + cents(part.totalPrice), 0), cents(order.totalPrice));
});

test('legacy orders still belong to the original seller', () => {
  const order = { seller: 'old', orderItems: [{ price: 30, qty: 1 }],
    itemsPrice: 30, taxPrice: 4.5, shippingPrice: 10 };
  assert.equal(sellerView(order, 'old').totalPrice, 44.5);
});

const order = { id: 'order', paymentSession: 'session', totalPrice: 45 };
test('Stripe requires a paid session for the correct order, amount and currency', () => {
  const session = { id: 'session', client_reference_id: 'order', currency: 'usd',
    amount_total: 4500, payment_status: 'paid' };
  assert.equal(verifyStripe(order, session), 'session');
  for (const patch of [{ id: 'other' }, { currency: 'eur' }, { amount_total: 1 },
    { client_reference_id: 'other' }, { payment_status: 'unpaid' }]) {
    assert.throws(() => verifyStripe(order, { ...session, ...patch }));
  }
});

test('PayPal requires a completed matching capture', () => {
  const capture = { id: 'capture', status: 'COMPLETED', amount: { currency_code: 'USD', value: '45.00' } };
  const result = { id: 'session', status: 'COMPLETED',
    purchase_units: [{ custom_id: 'order', payments: { captures: [capture] } }] };
  assert.equal(verifyPayPal(order, result), 'capture');
  capture.status = 'PENDING';
  assert.throws(() => verifyPayPal(order, result));
});

test('Stripe signature verification rejects stale events and edited payloads', () => {
  const raw = Buffer.from('{"type":"test"}');
  const key = 'local-test-secret';
  process.env.STRIPE_WEBHOOK_SECRET = key;
  const signature = (time) => 't=' + time + ',v1=' + createHmac('sha256', key)
    .update(time + '.').update(raw).digest('hex');
  const now = Math.floor(Date.now() / 1000);
  assert.equal(stripeEvent(raw, signature(now)).type, 'test');
  assert.throws(() => stripeEvent(raw, signature(now - 400)));
  assert.throws(() => stripeEvent(Buffer.from('{}'), signature(now)));
});
