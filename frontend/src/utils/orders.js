export const stages = ['Order Placed', 'Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];

export function orderStatus(order) {
  if (order.cancelledAt) return 'Cancelled';
  if (order.isDelivered) return 'Delivered';
  const log = order.progress || [];
  return log.length ? log[log.length - 1].stage : stages[0];
}

export function orderMessage(order) {
  const messages = {
    'Order Placed': 'Your order has been successfully placed.',
    Confirmed: 'The store has confirmed your order.',
    Packed: 'Your items are packed and ready for shipment.',
    Shipped: 'Your package has shipped.',
    'Out for Delivery': 'Your package is on its way to your delivery address.',
    Delivered: 'Your order has been delivered.',
    Cancelled: 'This order has been cancelled.',
  };
  return messages[orderStatus(order)];
}

export function requestTitle(row) {
  return row.status.startsWith('Replacement ') ? row.status : row.kind + ' · ' + row.status;
}

export function paymentStatus(order) {
  if (order.refund?.status) return order.refund.status;
  if (order.refundedPrice > 0) return order.refundedPrice >= order.totalPrice ? 'Refunded' : 'Partial refund';
  if (order.cancelledAt) return 'No charge';
  return order.isPaid ? 'Paid' : 'Unpaid';
}

export function availableQty(order, item) {
  return item.qty - (order.requests || []).reduce((qty, request) =>
    request.item === item._id && request.status !== 'Declined' ? qty + request.qty : qty, 0);
}

export function matchesOrder(order, { query, stage, days, payment }) {
  const needle = query.trim().replace(/^#/, '').toLowerCase();
  const related = (order.requests || []).some((row) =>
    stage === 'Needs review' ? ['Requested', 'Received', 'Approved', 'Replacement shipped'].includes(row.status)
      : stage === row.kind);
  if (stage && stage !== orderStatus(order) && !related
      && !(stage === 'Needs review' && order.refund && order.refund.status !== 'Refunded')) return false;
  if (days && Date.now() - new Date(order.createdAt).getTime() > Number(days) * 86400000) return false;
  if (payment === 'Refunds') {
    if (!order.refund && !order.requests?.some((row) => row.refund || row.status === 'Refunded')) return false;
  } else if (payment && payment !== paymentStatus(order)) return false;
  const terms = [order._id, order.user?.name, order.paymentMethod, order.couponCode];
  for (const row of order.orderItems) terms.push(row.name, row.variantLabel, row.sellerName);
  return !needle || terms.some((term) => term?.toLowerCase().includes(needle));
}
