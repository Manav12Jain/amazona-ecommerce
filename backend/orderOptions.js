import { setTimeout as delay } from 'node:timers/promises';
import { redemption, rewards, withRewards } from './shopping/rewards.js';
import mongoose from 'mongoose';
import Product from './models/productModel.js';
import Order from './models/orderModel.js';
import { catalogFilter } from './catalog.js';
import { Coupon, normalizeCode } from './checkout/coupons.js';
import { cleanAddress } from './checkout/addresses.js';
import { cents, check, totals } from './checkout/pricing.js';

export function updateListing(product) {
  if (!product.variants.length) return;
  product.countInStock = product.variants.reduce((sum, row) => sum + row.countInStock, 0);
  const candidates = product.countInStock
    ? product.variants.filter((row) => row.countInStock > 0) : product.variants;
  const first = candidates.reduce((best, row) => row.price < best.price ? row : best);
  product.price = first.price;
  product.originalPrice = first.originalPrice;
}

export async function quote(input, session = null, user = null, preview = false) {
  const rows = input.orderItems;
  check(Array.isArray(rows) && rows.length, 'Cart is empty.');
  check(rows.every((item) => typeof item?.product === 'string' && /^[a-f0-9]{24}$/.test(item.product)),
    'Invalid product.');
  check(rows.every((row) => !row.variantId || (typeof row.variantId === 'string' &&
    /^[a-f0-9]{24}$/.test(row.variantId))), 'Invalid product option.');
  const products = await Product.find({ ...catalogFilter, _id: { $in: rows.map((item) => item.product) } })
    .select('+unitCost').session(session).sort({ _id: 1 }).populate('seller', 'name seller.name');
  const catalog = new Map(products.map((product) => [product.id, product]));
  const orderItems = [];
  const unique = new Set();
  for (const item of rows) {
    const { product: id, variantId, qty } = item;
    const product = catalog.get(id);
    check(product?.seller, 'An item is no longer available. Please review your cart.', 409);
    check(!product.flash || product.flash.changeAt > new Date(),
      'A sale changed. Refresh the product and review your cart.', 409);
    const option = product.variants.find((row) => row.id === variantId);
    check(option || (!variantId && !product.variants.length),
      'A product option changed. Please choose the option again.', 409);
    const key = id + '/' + (variantId || '');
    check(!unique.has(key), 'Duplicate cart item. Please review your cart.');
    unique.add(key);
    const offer = option || product;
    check(Number.isSafeInteger(qty) && qty > 0 && qty <= offer.countInStock,
      'Insufficient stock for ' + product.name + '. Please review your cart.', 409);
    check(item.price === offer.price, 'A price changed. Please add the product again.', 409);
    orderItems.push({
      product: id, qty, price: offer.price, originalPrice: offer.originalPrice, discount: product.discount,
      seller: product.seller._id, sellerName: product.seller.seller?.name || product.seller.name,
      name: product.name, image: option?.image || product.image,
      variantId: option?._id, variantLabel: option?.label,
    });
    // Work on the in-memory snapshot. A quote never writes these deductions.
    offer.countInStock -= qty;
  }
  for (const product of products) updateListing(product);
  const code = normalizeCode(input.couponCode);
  const coupon = code && await Coupon.findOne({ code }).session(session);
  check(!code || coupon, 'Coupon code not found.');
  const { balance } = user && (input.pointsUsed || preview) ? await rewards(user, session) : { balance: 0 };
  const subtotal = orderItems.reduce((sum, item) => sum + cents(item.price) * item.qty, 0);
  const reward = redemption(input.pointsUsed, balance, subtotal, code);
  const prices = totals(orderItems, input, coupon || reward || null);
  if (reward) prices.pointsUsed = input.pointsUsed;
  if (preview) prices.availablePoints = balance;
  return { products, orderItems, prices };
}

async function restoreStock(productId, items) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const product = await Product.findById(productId);
    for (const item of items.filter((row) => row.product === productId)) {
      const offer = item.variantId ? product.variants.id(item.variantId) : product;
      offer.countInStock += item.qty;
    }
    updateListing(product);
    try {
      await product.save();
      return;
    } catch (error) {
      if (error.name !== 'VersionError' || attempt === 4) throw error;
    }
  }
}

async function create(input, user, session) {
  const shippingAddress = cleanAddress(input.shippingAddress);
  check(shippingAddress, 'Please enter a complete shipping address.');
  const { prices, products, orderItems } = await quote(input, session, user);
  check(Number.isFinite(input.totalPrice) && cents(input.totalPrice) === cents(prices.totalPrice),
    'The total changed. Please review your order again.', 409);
  const seller = orderItems[0].seller;
  const order = new Order({
    costs: orderItems.map((line) => products.find((product) => product.id === line.product).unitCost ?? null),
    ...prices, user, shippingAddress, orderItems, paymentMethod: input.paymentMethod,
    seller: orderItems.every((item) => item.seller.equals(seller)) ? seller : undefined,
    ...(prices.totalPrice === 0 && { isPaid: true, paidAt: new Date() }),
  });
  await order.validate();
  const reserved = [];
  try {
    for (const product of products) {
      await product.save({ session });
      reserved.push(product.id);
    }
    return await order.save({ session });
  } catch (error) {
    // Standalone local MongoDB has no multi-document transactions.
    if (!session) await Promise.all(reserved.map((id) => restoreStock(id, orderItems)));
    // Only retry a stale product write, after rollback and before any order insert.
    if (!session && error.name === 'VersionError' && reserved.length < products.length) return null;
    if (error.name === 'VersionError') check(false, 'Stock changed. Review your order and try again.', 409);
    throw error;
  }
}

export function placeOrder(input, user) {
  const work = () => reserve(input, user);
  return input.pointsUsed ? withRewards(user, work) : work();
}

async function reserve(input, user) {
  const db = mongoose.connection;
  const topology = await db.db.admin().command({ hello: 1 });
  if (topology.setName || topology.msg === 'isdbgrid') {
    return db.transaction((session) => create(input, user, session));
  }
  // Re-quote on each standalone retry so changed prices and sold-out items still fail.
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await delay(Math.random() * 5 * 2 ** attempt);
    const order = await create(input, user, null);
    if (order) return order;
  }
  check(false, 'Stock changed. Review your order and try again.', 409);
}
