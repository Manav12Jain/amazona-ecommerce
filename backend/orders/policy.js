import { cents, check, money } from '../checkout/pricing.js';
import { cash } from '../checkout/providers.js';

export const stages = ['Order Placed', 'Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];

export function status(order) {
  if (order.cancelledAt) return 'Cancelled';
  if (order.isDelivered) return 'Delivered';
  return order.progress?.at(-1)?.stage || stages[0];
}

export function advance(order, stage, direct = false) {
  const current = stages.indexOf(status(order));
  check(current >= 0 && current < 5, 'This order is already closed.', 409);
  check(stage === stages[current + 1] || (direct && stage === 'Delivered'),
    'Order status changed. Refresh and try again.', 409);
  check(order.isPaid || order.paymentMethod === cash, 'Waiting for payment.', 409);
  const at = new Date();
  order.progress.push({ stage, at });
  if (stage === 'Delivered') {
    order.isDelivered = true;
    order.deliveredAt = at;
    if (!order.isPaid) {
      order.isPaid = true;
      order.paidAt = at;
      order.paymentResult = { status: 'COLLECTED' };
    }
  }
}

export function remaining(order, item) {
  return item.qty - order.requests.reduce((used, request) =>
    String(request.item) === String(item._id) && request.status !== 'Declined'
      ? used + request.qty : used, 0);
}

// Cumulative rounding splits discounted merchandise and tax down to the unit.
// Shipping and gift wrapping are only refunded on a full cancellation.
export function returnAmount(order, item, qty) {
  const subtotal = cents(order.itemsPrice);
  if (!subtotal) return 0;
  const eligible = subtotal - cents(order.discountPrice || 0) + cents(order.taxPrice);
  const start = order.orderItems.slice(0, order.orderItems.indexOf(item))
    .reduce((sum, row) => sum + cents(row.price) * row.qty, 0);
  const allocated = (amount) => Math.round(eligible * amount / subtotal);
  const line = allocated(start + cents(item.price) * item.qty) - allocated(start);
  const unit = Math.floor(line / item.qty);
  // Assign any extra cents once, even when a previous request is declined and resubmitted.
  const assigned = order.requests.filter((row) => String(row.item) === String(item._id)
    && row.kind === 'Return' && row.status !== 'Declined')
    .reduce((sum, row) => sum + cents(row.amount) - unit * row.qty, 0);
  return money(unit * qty + Math.min(qty, line % item.qty - assigned));
}

export function requestItem(order, { itemId, kind, qty, reason }) {
  check(status(order) === 'Delivered', 'This order has not been delivered.', 409);
  const item = order.orderItems.find((line) => String(line._id) === itemId);
  check(item && ['Return', 'Replacement'].includes(kind), 'Choose an item and a request type.');
  check(Number.isSafeInteger(qty) && qty > 0 && qty <= remaining(order, item),
    'The requested quantity is unavailable.', 409);
  check(typeof reason === 'string' && reason.trim() && reason.length <= 500, 'Enter a reason (up to 500 characters).');
  order.requests.push({
    item: item._id, kind, qty, reason: reason.trim(), status: 'Requested',
    amount: kind === 'Return' ? returnAmount(order, item, qty) : 0,
  });
}

export function refundTotal(order) {
  return money([order.refund, ...order.requests.map((row) => row.refund)]
    .reduce((total, refund) => total + (refund?.status === 'Refunded' ? cents(refund.amount) : 0), 0));
}
