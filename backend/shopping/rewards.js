import Order from '../models/orderModel.js';
import User from '../models/userModel.js';
import { salesReport } from '../business/report.js';
import { cents, check } from '../checkout/pricing.js';

export function rewardSummary(orders) {
  let earned = 0;
  let spent = 0;
  const history = [];
  for (const order of orders) {
    if (order.cancelledAt) continue;
    // Use the same net merchandise and completed returns as the sales reports.
    const paid = order.isPaid && order.isDelivered;
    const report = paid ? salesReport([order]) : null;
    const net = report ? cents(report.revenue) : 0;
    const original = cents(order.itemsPrice) - cents(order.discountPrice || 0);
    const used = order.pointsUsed || 0;
    const kept = report && !original ? report.sold - report.returned : 0;
    const debit = !report ? used : original ? Math.round(used * net / original)
      : Math.round(used * kept / (report.sold || 1));
    const credit = Math.floor(net / 100);
    earned += credit;
    spent += debit;
    if (credit || debit || used) history.push({
      id: order._id, date: order.createdAt, earned: credit, spent: debit,
      restored: used - debit,
    });
  }
  return { earned, spent, balance: Math.max(0, earned - spent), history };
}

export async function rewards(user, session = null) {
  const orders = await Order.find({
    user, cancelledAt: null,
    $or: [{ isPaid: true, isDelivered: true }, { pointsUsed: { $gt: 0 } }],
  }).select('orderItems requests isDelivered isPaid createdAt paidAt itemsPrice discountPrice pointsUsed')
    .sort({ createdAt: -1 }).session(session).lean();
  return rewardSummary(orders);
}

export function redemption(points, balance, subtotal, code) {
  if (points === undefined || points === 0) return null;
  check(!code, 'Choose either points or a coupon.');
  check(Number.isSafeInteger(points) && points > 0 && points % 100 === 0,
    'Redeem points in multiples of 100.');
  check(points <= balance && points <= subtotal, 'Your available rewards changed. Refresh checkout.', 409);
  return { active: true, minimum: 0, type: 'fixed', value: points / 100 };
}

// Serialize redemptions per account even on standalone MongoDB. The order itself
// records the debit, so a failed checkout never needs a separate balance rollback.
export async function withRewards(user, work) {
  const until = new Date(Date.now() + 120000);
  const locked = await User.updateOne({
    _id: user, $or: [{ redeemUntil: null }, { redeemUntil: { $lt: new Date() } }],
  }, { $set: { redeemUntil: until } }, { timestamps: false });
  check(locked.matchedCount, 'Another reward checkout is in progress. Please retry.', 409);
  try {
    return await work();
  } finally {
    await User.updateOne({ _id: user, redeemUntil: until },
      { $unset: { redeemUntil: 1 } }, { timestamps: false });
  }
}
