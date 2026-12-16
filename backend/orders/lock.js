import Order from '../models/orderModel.js';
import { check } from '../checkout/pricing.js';

// Payment capture, cancellation and fulfillment share one per-order lease.
// Keep the lease longer than all provider timeouts and release it even on errors.
export async function withOrder(id, filter, work) {
  check(/^[a-f0-9]{24}$/i.test(id), 'Order Not Found', 404);
  const match = { _id: id, ...filter };
  const until = new Date(Date.now() + 120000);
  const order = await Order.findOneAndUpdate({
    $and: [match, { $or: [{ actionUntil: null }, { actionUntil: { $lt: new Date() } }] }],
  }, { $set: { actionUntil: until } }, { returnDocument: 'after', timestamps: false })
    .select('+paymentSession');
  if (!order) {
    check(await Order.exists(match), 'Order Not Found', 404);
    check(false, 'An order update is in progress. Try again in a moment.', 409);
  }
  try {
    return await work(order);
  } finally {
    await Order.updateOne({ _id: id, actionUntil: until }, { $unset: { actionUntil: 1 } }, { timestamps: false });
  }
}
