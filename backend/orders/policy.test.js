import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, requestItem, remaining, stages, status, refundTotal } from './policy.js';
import { issueRefund } from './refunds.js';
import { cash } from '../checkout/providers.js';
import { cents, sellerView } from '../checkout/pricing.js';

const example = () => ({
  paymentMethod: cash, progress: [], requests: [], orderItems: [
    { _id: 'a', qty: 3, price: 5, seller: 'one' },
    { _id: 'b', qty: 1, price: 10, seller: 'two' },
  ],
  itemsPrice: 25, taxPrice: 3.38, discountPrice: 2.5, shippingPrice: 10, giftPrice: 5, totalPrice: 40.88,
});

test('tracking advances sequentially and cash is collected only on delivery', () => {
  const order = example();
  assert.equal(status(order), 'Order Placed');
  assert.throws(() => advance(order, 'Packed'));
  for (const stage of stages.slice(1)) {
    assert.ok(!order.isPaid);
    advance(order, stage);
    assert.equal(status(order), stage);
  }
  assert.equal(order.isPaid, true);
  assert.equal(order.paidAt, order.deliveredAt);
  assert.throws(() => advance(order, 'Delivered', true));
});

test('a cancelled order and an unpaid online order cannot be delivered', () => {
  assert.throws(() => advance({ ...example(), cancelledAt: new Date() }, 'Delivered', true));
  assert.throws(() => advance({ ...example(), paymentMethod: 'Stripe' }, 'Delivered', true));
  assert.equal(status({ isDelivered: true }), 'Delivered');
});

test('requests are limited to quantities delivered and declined units are released', () => {
  const order = example();
  const request = { kind: 'Replacement', itemId: 'a', qty: 2, reason: 'Damaged' };
  assert.throws(() => requestItem(order, request));
  advance(order, 'Delivered', true);
  for (const qty of [0, -1, 1.5, 4]) assert.throws(() => requestItem(order, { ...request, qty }));
  requestItem(order, request);
  assert.throws(() => requestItem(order, request));
  assert.equal(remaining(order, order.orderItems[0]), 1);
  order.requests[0].status = 'Declined';
  assert.equal(remaining(order, order.orderItems[0]), 3);
});

test('partial refunds include tax, exclude extras and preserve cents after a decline', () => {
  const order = example();
  advance(order, 'Delivered', true);
  const ask = (itemId) => requestItem(order, { itemId, kind: 'Return', qty: 1, reason: 'Incorrect' });
  ask('a');
  ask('a');
  order.requests[0].status = 'Declined';
  ask('a');
  ask('a');
  ask('b');
  const total = order.requests.slice(1).reduce((n, r) => n + cents(r.amount), 0);
  assert.equal(total, 2588);
});

test('cash refunds require confirmation and cannot be repeated', async () => {
  const order = example();
  advance(order, 'Delivered', true);
  order.refund = { amount: order.totalPrice, status: 'Refund due' };
  await assert.rejects(issueRefund(order, order.refund, false));
  await issueRefund(order, order.refund, true);
  assert.equal(refundTotal(order), order.totalPrice);
  await assert.rejects(issueRefund(order, order.refund, true));
});

test('item refunds stay with the seller who supplied the item', () => {
  const order = example();
  advance(order, 'Delivered', true);
  requestItem(order, { itemId: 'b', qty: 1, kind: 'Return', reason: 'Private reason' });
  const row = order.requests[0];
  row.status = 'Refunded';
  order.refundedPrice = row.amount;
  const other = sellerView(order, 'one');
  assert.deepEqual(other.requests, []);
  assert.equal(other.refundedPrice, 0);
  const seller = sellerView(order, 'two');
  assert.equal(seller.refundedPrice, row.amount);
  assert.equal(seller.requests[0].reason, undefined);
});
