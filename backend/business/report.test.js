import test from 'node:test';
import assert from 'node:assert/strict';
import { salesReport, salesCsv } from './report.js';

const order = {
  _id: 'sale', isPaid: true, isDelivered: true, paidAt: '2026-06-17T23:00Z',
  itemsPrice: 30, discountPrice: 3, costs: [2, 5],
  orderItems: [
    { _id: 'first', seller: 'a', qty: 1, price: 10 },
    { _id: 'second', seller: 'b', qty: 2, price: 10 },
  ],
};

test('seller report uses only the seller’s sales and costs, excluding unpaid and cancelled orders', () => {
  const report = salesReport([order, { ...order, isPaid: false }, { ...order, cancelledAt: new Date() }], 'b');
  assert.equal(report.profit, 8);
  assert.equal(report.sold, 2);
  assert.equal(report.orders, 1);
  assert.equal(report.delivered, 1);
  assert.deepEqual(report.daily, [{ day: '2026-06-17', revenue: 18 }]);
  assert.equal(salesReport([order], 'c').orders, 0);
});

test('completed returns reverse merchandise revenue and item cost only once', () => {
  const request = { kind: 'Return', status: 'Refunded', item: 'second', qty: 1 };
  const report = salesReport([{ ...order, requests: [request, { ...request, status: 'Declined' }] }]);
  assert.equal(report.returned, 1);
  assert.equal(report.profit, 11);
  assert.equal(report.revenue, 18);
  assert.match(salesCsv(report.rows), /sale,3,1,18.00,11.00/);
});

test('zero cost and missing historical costs are distinct', () => {
  const sale = { ...order, costs: [null, 0] };
  const report = salesReport([sale]);
  assert.equal(report.profit, null);
  assert.equal(report.missing, 1);
  assert.equal(salesReport([sale], 'b').profit, 18);
  assert.match(salesCsv(report.rows), /N\/A/);
  assert.equal(salesReport([{ ...sale, costs: undefined }]).profit, null);
});

test('seller revenues sum to the exact cent for indivisible coupons', () => {
  const sales = [{ ...order, discountPrice: 0.01 }];
  const revenue = (id) => Math.round(salesReport(sales, id).revenue * 100);
  assert.equal(revenue('a') + revenue('b'), 2999);
});
