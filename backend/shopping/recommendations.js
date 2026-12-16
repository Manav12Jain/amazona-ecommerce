import Product from '../models/productModel.js';
import Order from '../models/orderModel.js';
import { catalogFilter } from '../catalog.js';
import { rank } from './matching.js';

export function catalog() {
  return Product.find(catalogFilter)
    .select('name brand category description specifications variants image price discount originalPrice rating countInStock flash')
    .lean();
}

export function retained(order) {
  return order.orderItems.filter((line) => {
    const returned = (order.requests || []).filter((row) => String(row.item) === String(line._id)
      && row.kind === 'Return' && ['Refunded', 'Completed'].includes(row.status));
    return returned.reduce((sum, row) => sum + row.qty, 0) < line.qty;
  }).map((row) => String(row.product));
}

export async function recommendations(ids, recent = false) {
  if (!ids.length) return [];
  const [items, orders] = await Promise.all([
    catalog(),
    Order.find({ isPaid: true, cancelledAt: null, 'orderItems.product': { $in: ids } })
      .select('orderItems._id orderItems.product orderItems.qty requests.item requests.qty requests.status requests.kind')
      .sort({ paidAt: -1 }).limit(500).lean(),
  ]);
  const pairs = new Map();
  for (const order of orders) {
    const kept = new Set(retained(order));
    if (ids.some((id) => kept.has(id))) {
      for (const other of kept) pairs.set(other, (pairs.get(other) || 0) + 1);
    }
  }
  // Require repeated co-purchases before using aggregate buying behavior.
  for (const [id, n] of pairs) if (n < 2) pairs.delete(id);
  const picks = rank(items, ids, ids, pairs);
  return recent ? picks.slice(0, 6) : picks;
}

export async function afterPurchase(user) {
  const orders = await Order.find({ user, isPaid: true, cancelledAt: null })
    .select('orderItems._id orderItems.product orderItems.qty requests.item requests.qty requests.status requests.kind')
    .sort({ paidAt: -1, createdAt: -1 }).limit(12).lean();
  const ids = [...new Set(orders.flatMap(retained))].slice(0, 24);
  return recommendations(ids, true);
}
