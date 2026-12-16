import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { createApp } from '../backend/app.js';
import { generateToken } from '../backend/utils.js';
import User from '../backend/models/userModel.js';
import Product from '../backend/models/productModel.js';
import Order from '../backend/models/orderModel.js';

// Never connect to the storefront database. Use a disposable database on loopback only.
async function startStore(t) {
  const port = Number(process.env.TEST_MONGO_PORT || 27017);
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  const name = 'amazona_test_' + randomUUID().replaceAll('-', '');
  process.env.JWT_SECRET = randomUUID();
  process.env.NODE_ENV = 'production';
  delete process.env.MAILGUN_API_KEY;
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/' + name, { serverSelectionTimeoutMS: 5000 });
  t.after(async () => {
    if (mongoose.connection.name === name) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const app = createApp();
  const server = await new Promise((resolve) => {
    const handle = app.listen(0, '127.0.0.1', () => resolve(handle));
  });
  t.after(() => server.close());
  const api = async (path, status, token, data, method = data ? 'POST' : 'GET') => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method, body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    });
    assert.equal(response.status, status, path);
    return response.json();
  };
  return { api, server };
}

test('session rotation, permissions, authoritative totals, stock and cancellation', async (t) => {
  const { api, server } = await startStore(t);
  await api('users/seed', 404);
  await api('products/seed', 404);
  const profile = { name: 'Test buyer', email: 'test@example.test', password: randomUUID() };
  const user = await api('users/register', 200, null, profile);
  await api('users/' + user._id, 404);
  await api('products/manage', 401, user.token);
  const { token } = await api('users/profile', 200, user.token, { ...profile, password: randomUUID() }, 'PUT');
  await api('users/session', 401, user.token);
  const seller = await User.create({ name: 'Store', email: 'store@example.test', password: randomUUID(), isSeller: true });
  const product = await Product.create({ name: 'Test item', seller: seller.id, price: 20, countInStock: 1,
    brand: 'Store', image: '/images/p1.jpg', category: 'Shirts', description: 'Test', rating: 0, numReviews: 0 });
  const input = {
    shippingAddress: { fullName: profile.name, address: '1 Example Rd', city: 'Test', postalCode: '12345', country: 'India' },
    paymentMethod: 'Cash on Delivery', orderItems: [{ product: product.id, price: 20, qty: 1 }], totalPrice: 33,
  };
  await api('orders', 409, token, { ...input, totalPrice: 1 });
  await api('orders', 409, token, { ...input, orderItems: [{ ...input.orderItems[0], price: 1 }] });
  const { order } = await api('orders', 201, token, input);
  assert.equal(order.totalPrice, 33);
  assert.equal((await Product.findById(product.id)).countInStock, 0);
  await api('orders', 409, token, input);
  await api('orders/' + order._id + '/actions', 404, generateToken(seller), { operation: 'cancel' }, 'PUT');
  await api('orders/' + order._id + '/actions', 200, token, { operation: 'cancel' }, 'PUT');
  assert.equal((await Product.findById(product.id)).countInStock, 1);

  const sellerToken = generateToken(seller);
  const route = 'shopping/sales/' + product.id;
  await api('shopping/alerts', 200, token, { product: product.id });
  const sale = { percent: 25, end: new Date(Date.now() + 60000) };
  await api(route, 401, token, sale, 'PUT');
  await api(route, 200, sellerToken, sale, 'PUT');
  const [drop] = await api('shopping/alerts', 200, token);
  assert.equal(drop.previous, 20);
  assert.equal(drop.droppedTo, 15);
  assert.equal(drop.unread, true);
  assert.deepEqual(await api('shopping/alerts', 200, sellerToken), []);
  await api('orders/quote', 409, token, input);
  await api(route, 200, sellerToken, { stop: true }, 'PUT');
  assert.equal((await api('shopping/alerts/read', 200, token, {}, 'PUT'))[0].price, 20);
  await api('orders/quote', 409, token, { ...input, pointsUsed: 100 });
  await mongoose.model('Order').create({
    ...input, user: user._id, seller: seller.id, isDelivered: true, isPaid: true, paidAt: new Date(),
    orderItems: [{ name: product.name, product: product.id, seller: seller.id, image: product.image, price: 100, qty: 1 }],
    itemsPrice: 100, shippingPrice: 10, taxPrice: 15, totalPrice: 125,
  });
  const usePoints = { ...input, pointsUsed: 100 };
  const quote = await api('orders/quote', 200, token, usePoints);
  assert.equal(quote.discountPrice, 1);
  const placed = await api('orders', 201, token, { ...usePoints, totalPrice: quote.totalPrice });
  assert.equal((await api('shopping/rewards', 200, token)).balance, 0);
  await api('orders/' + placed.order._id + '/actions', 200, token, { operation: 'cancel' }, 'PUT');
  assert.equal((await api('shopping/rewards', 200, token)).balance, 100);

  const second = await User.create({ name: 'Other', email: 'other@example.test', password: randomUUID(), isSeller: true });
  const variantProduct = await Product.create({
    name: 'Sizes', seller: second.id, price: 20, countInStock: 4, brand: 'Other',
    image: '/images/p2.jpg', category: 'Shirts', description: 'Sizes', rating: 0, numReviews: 0,
    variants: [{ size: 'S', label: 'Size S', regularPrice: 20, price: 20, countInStock: 2 },
      { size: 'M', label: 'Size M', regularPrice: 24, price: 24, countInStock: 2 }],
  });
  const variantRoute = 'shopping/sales/' + variantProduct.id;
  const variant = variantProduct.variants[1].id;
  await api('shopping/alerts', 200, token, { product: variantProduct.id, variant });
  await api(variantRoute, 404, sellerToken, sale, 'PUT');
  await api(variantRoute, 200, generateToken(second), sale, 'PUT');
  const alerts = await api('shopping/alerts', 200, token);
  const watched = alerts.find((row) => row.variant === variant);
  assert.equal(watched.previous, 24);
  assert.equal(watched.droppedTo, 18);

  // Different products must still compete for the same balance.
  const variantInput = { ...usePoints,
    orderItems: [{ product: variantProduct.id, variantId: variant, price: 18, qty: 1 }] };
  const otherQuote = await api('orders/quote', 200, token, variantInput);
  const attempts = await Promise.all([
    { ...usePoints, totalPrice: quote.totalPrice },
    { ...variantInput, totalPrice: otherQuote.totalPrice },
  ].map((body) => fetch('http://127.0.0.1:' + server.address().port + '/api/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })));
  assert.deepEqual(attempts.map((response) => response.status).sort(), [201, 409]);
  assert.equal((await api('shopping/rewards', 200, token)).balance, 0);
});

test('concurrent checkout, inventory on deletion and paid dashboard totals', async (t) => {
  const { api } = await startStore(t);
  const admin = await User.create({ name: 'Store', email: 'admin@example.test', password: randomUUID(),
    isAdmin: true, isSeller: true });
  const staff = generateToken(admin);
  const buyers = await Promise.all([1, 2, 3].map((n) => api('users/register', 200, null,
    { name: 'Buyer ' + n, email: 'buyer' + n + '@example.test', password: randomUUID() })));
  const product = await Product.create({
    name: 'Shirt', seller: admin.id, price: 20, countInStock: 4, brand: 'Store',
    image: '/images/p1.jpg', category: 'Shirts', description: 'Test', rating: 0, numReviews: 0,
    variants: [{ size: 'S', label: 'Size S', regularPrice: 20, price: 20, countInStock: 3 },
      { size: 'M', label: 'Size M', regularPrice: 25, price: 25, countInStock: 1 }],
  });
  const input = {
    shippingAddress: { fullName: 'Test Buyer', address: '1 Test St', city: 'Test', postalCode: '12345', country: 'India' },
    paymentMethod: 'Cash on Delivery', totalPrice: 33,
    orderItems: [{ product: product.id, variantId: product.variants[0].id, price: 20, qty: 1 }],
  };
  const stock = async () => {
    const row = await Product.findById(product.id);
    return [row.countInStock, row.price, ...row.variants.map((v) => v.countInStock)];
  };
  const summary = async (count, sales) => {
    const data = await api('orders/summary', 200, staff);
    assert.equal(data.orders[0].numOrders, count);
    assert.equal(data.orders[0].totalSales, sales);
    assert.equal(data.dailyOrders.reduce((sum, day) => sum + day.sales, 0), sales);
  };
  const results = await Promise.all(buyers.map(({ token }) => api('orders', 201, token, input)));
  const [first, second, third] = results.map(({ order }) => 'orders/' + order._id);
  assert.equal(await Order.countDocuments(), 3);
  assert.deepEqual(await stock(), [1, 25, 0, 1]);
  await api('orders', 409, buyers[0].token, input);
  await summary(3, 0);

  await api(first, 401, buyers[0].token, undefined, 'DELETE');
  await api(first, 200, staff, undefined, 'DELETE');
  await api(first, 404, staff, undefined, 'DELETE');
  assert.deepEqual(await stock(), [2, 20, 1, 1]);
  await api(second + '/actions', 200, staff, { operation: 'cancel' }, 'PUT');
  await api(second, 200, staff, undefined, 'DELETE');
  assert.deepEqual(await stock(), [3, 20, 2, 1]);
  await summary(1, 0);

  await api(third + '/deliver', 200, staff, {}, 'PUT');
  await summary(1, 33);
  await Order.updateOne({ _id: results[2].order._id }, { refundedPrice: 10.25 });
  await summary(1, 22.75);
  await api(third, 200, staff, undefined, 'DELETE');
  assert.deepEqual(await stock(), [3, 20, 2, 1]);
});

test('review ownership survives renames and moderation without claiming older reviews', async (t) => {
  const { api } = await startStore(t);
  const name = 'Alex';
  const [first, second, admin] = await Promise.all(['first', 'second', 'admin'].map((id) =>
    User.create({ name, email: id + '@example.test', password: randomUUID(), isAdmin: id === 'admin' })
  ));
  const product = await Product.create({
    name: 'Review item', seller: admin.id, price: 20, countInStock: 2, brand: 'Store',
    image: '/images/p1.jpg', category: 'Shirts', description: 'Test', rating: 3, numReviews: 1,
    reviews: [{ name, rating: 3, comment: 'Original review' }],
  });
  const path = 'products/' + product.id;
  const submit = (token, status, rating) => api(path + '/reviews', status, token,
    { rating, comment: 'My review', author: second.id });
  const [{ review }] = await Promise.all([
    submit(generateToken(first), 201, 5),
    submit(generateToken(second), 201, 4),
  ]);
  assert.equal(review.author, undefined);
  const current = await api(path, 200);
  assert.equal(current.rating, 4);
  assert.equal(current.numReviews, 3);
  assert.equal(current.reviews[0].comment, 'Original review');
  assert.ok(current.reviews.every((row) => !('author' in row)));

  const renamed = await api('users/profile', 200, generateToken(first),
    { name: 'New name', email: first.email }, 'PUT');
  await submit(renamed.token, 400, 2);
  const moderation = 'products/business/reviews/' + product.id + '/' + review._id;
  await api(moderation, 200, generateToken(admin), { hidden: true }, 'PUT');
  const rows = await api('products/business/reviews', 200, generateToken(admin));
  assert.ok(rows.find((row) => row._id === review._id).hidden);
  assert.ok(rows.every((row) => !('author' in row)));
  assert.equal((await api(path, 200)).rating, 3.5);
  await submit(renamed.token, 400, 2);
  await api(moderation, 200, generateToken(admin), { hidden: false }, 'PUT');
  assert.equal((await api(path, 200)).numReviews, 3);
});
