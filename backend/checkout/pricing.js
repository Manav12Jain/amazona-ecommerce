export const cents = (amount) => Math.round(amount * 100);
export const money = (amount) => amount / 100;

export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status, expose: true });
}

export function totals(items, { delivery = 'Standard', giftWrap = false }, coupon) {
  check(['Standard', 'Express'].includes(delivery) && typeof giftWrap === 'boolean',
    'Choose a valid delivery option.');
  const subtotal = items.reduce((sum, line) => sum + cents(line.price) * line.qty, 0);
  check(Number.isSafeInteger(subtotal) && subtotal >= 0, 'Invalid order amount.');
  let discount = 0;
  if (coupon) {
    check(coupon.active && (!coupon.expiresAt || coupon.expiresAt > new Date()),
      'This coupon is inactive or expired.');
    check(subtotal >= cents(coupon.minimum), 'Minimum order for this coupon is $' + coupon.minimum.toFixed(2));
    discount = coupon.type === 'percent'
      ? Math.round(subtotal * coupon.value / 100) : Math.min(subtotal, cents(coupon.value));
  }
  const shipping = (subtotal > 10000 ? 0 : 1000) + (delivery === 'Express' ? 1000 : 0);
  const wrap = giftWrap ? 500 : 0;
  const tax = Math.round((subtotal - discount) * 15 / 100);
  return {
    itemsPrice: money(subtotal), shippingPrice: money(shipping), delivery, giftWrap,
    giftPrice: money(wrap), taxPrice: money(tax), couponCode: coupon?.code,
    discountPrice: money(discount), totalPrice: money(subtotal - discount + shipping + wrap + tax),
  };
}

// Split each charge by merchandise value. Cumulative rounding keeps every cent accounted for.
export function sellerView(order, seller) {
  const rows = order.orderItems.filter((item) => String(item.seller || order.seller) === seller);
  if (!rows.length) return null;
  const groups = new Map();
  for (const item of order.orderItems) {
    const key = String(item.seller || order.seller);
    groups.set(key, (groups.get(key) || 0) + cents(item.price) * item.qty);
  }
  const subtotal = cents(order.itemsPrice);
  let prior = 0;
  for (const [id, value] of groups) {
    if (id === seller) break;
    prior += subtotal ? value : 1;
  }
  const amount = groups.get(seller);
  const share = (field) => {
    const total = cents(order[field] || 0);
    const part = (n) => Math.round(total * n / (subtotal || groups.size));
    return part(prior + (subtotal ? amount : 1)) - part(prior);
  };
  const tax = share('taxPrice');
  const shipping = share('shippingPrice');
  const wrap = share('giftPrice');
  const discount = share('discountPrice');
  const { paymentResult, refund, requests = [], ...view } = order;
  const ownRequests = requests.filter((request) => rows.some((line) => String(line._id) === String(request.item)));
  const visible = ownRequests.map(({ kind, status, item, qty, _id }) => ({ kind, status, item, qty, _id }));
  const refunded = refund?.status === 'Refunded' ? amount + tax + shipping + wrap - discount
    : ownRequests.reduce((sum, row) => sum + (row.status === 'Refunded' ? cents(row.amount) : 0), 0);
  return {
    ...view, seller, sellerView: true, orderItems: rows, requests: visible,
    ...(order.pointsUsed && { pointsUsed: discount }),
    refundedPrice: money(refunded),
    ...(refund && { refund: { status: refund.status } }),
    itemsPrice: money(amount), shippingPrice: money(shipping), giftPrice: money(wrap),
    taxPrice: money(tax), discountPrice: money(discount),
    totalPrice: money(amount + tax + shipping + wrap - discount),
  };
}
