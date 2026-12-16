import { cents, money } from '../checkout/pricing.js';

// Allocate the coupon once in cents, before filtering out other stores.
export function salesReport(orders, seller) {
  const daily = new Map();
  const rows = [];
  let delivered = 0;
  let sold = 0;
  let returned = 0;
  let total = 0;
  let costs = 0;
  let missing = 0;
  for (const order of orders) {
    if (!order.isPaid || order.cancelledAt) continue;
    const subtotal = cents(order.itemsPrice);
    const discount = cents(order.discountPrice || 0);
    const coupon = (value) => subtotal ? Math.round(value * discount / subtotal) : 0;
    let previous = 0;
    let units = 0;
    let refunds = 0;
    let revenue = 0;
    let cost = 0;
    let unknown = 0;
    order.orderItems.forEach((item, index) => {
      const gross = cents(item.price) * item.qty;
      const net = gross - coupon(previous + gross) + coupon(previous);
      previous += gross;
      if (seller && String(item.seller || order.seller) !== seller) return;
      const qty = (order.requests || []).reduce((sum, request) => {
        const refunded = request.status === 'Refunded' || request.status === 'Completed';
        return request.kind === 'Return' && refunded && String(request.item) === String(item._id)
          ? sum + request.qty : sum;
      }, 0);
      const kept = item.qty - qty;
      units += item.qty;
      refunds += qty;
      revenue += net - Math.round(net * qty / item.qty);
      const unitCost = order.costs?.[index];
      if (unitCost == null) unknown += kept;
      else cost += cents(unitCost) * kept;
    });
    if (!units) continue;
    const day = new Date(order.paidAt || order.createdAt).toISOString().slice(0, 10);
    daily.set(day, (daily.get(day) || 0) + revenue);
    if (order.isDelivered) delivered++;
    sold += units;
    returned += refunds;
    total += revenue;
    costs += cost;
    missing += unknown;
    rows.push({ day, id: String(order._id), units, returned: refunds, revenue: money(revenue),
      profit: unknown ? null : money(revenue - cost) });
  }
  return {
    orders: rows.length, sold, returned, delivered, missing,
    revenue: money(total), profit: missing ? null : money(total - costs),
    average: rows.length ? money(Math.round(total / rows.length)) : 0,
    daily: [...daily].sort(([a], [b]) => a.localeCompare(b))
      .map(([day, value]) => ({ day, revenue: money(value) })),
    rows,
  };
}

export function salesCsv(rows) {
  return ['Date (UTC),Order ID,Units,Returned,Revenue USD,Gross profit USD',
    ...rows.map(({ day, id, units, returned, revenue, profit }) =>
      [day, id, units, returned, revenue.toFixed(2), profit?.toFixed(2) ?? 'N/A'].join(',')),
  ].join('\r\n');
}
