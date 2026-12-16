import express from 'express';
import asyncHandler from 'express-async-handler';
import Order from '../models/orderModel.js';
import { isAuth } from '../utils.js';
import { withOrder } from '../orders/lock.js';
import { notify } from '../orders/notifications.js';
import { check } from './pricing.js';
import {
  cash, methods, startStripe, confirmStripe, stripeEvent, verifyStripe, startPayPal, confirmPayPal,
} from './providers.js';

async function record(order, paymentId) {
  const updated = await Order.findOneAndUpdate({
    _id: order._id, isPaid: false, cancelledAt: null, paymentSession: order.paymentSession,
  }, {
    isPaid: true, paidAt: new Date(),
    paymentResult: { id: paymentId, status: 'COMPLETED', update_time: new Date().toISOString() },
  }, { returnDocument: 'after' }).populate('user', 'name email');
  if (!updated) {
    check(await Order.exists({ _id: order._id, isPaid: true }), 'Payment session changed.', 409);
    return;
  }
  void notify(updated, 'Payment received');
}

export const webhook = asyncHandler(async (req, res) => {
  const event = stripeEvent(req.body, req.headers['stripe-signature']);
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const filter = { paymentMethod: 'Stripe', paymentSession: session.id };
    if (await Order.exists({ ...filter, _id: session.client_reference_id })) {
      await withOrder(session.client_reference_id, filter, async (order) => {
        if (!order.isPaid) await record(order, verifyStripe(order, session));
      });
    }
  }
  res.sendStatus(200);
});

const payments = express.Router();
payments.get('/methods', isAuth, (req, res) => res.send(methods()));
function owned(handler) {
  return asyncHandler(async (req, res) => {
    const result = await withOrder(req.params.id, { user: req.user._id }, async (order) => {
      check(!order.cancelledAt, 'This order has been cancelled.', 409);
      check(order.paymentMethod !== cash && methods()[order.paymentMethod] === true,
        'Online payment is unavailable for this order.', 409);
      return handler(order, req.body);
    });
    res.send(result);
  });
}

payments.post('/:id/payment-session', isAuth, owned(async (order) => {
  check(!order.isPaid, 'This order has already been paid.', 409);
  const stripe = order.paymentMethod === 'Stripe';
  const session = stripe ? await startStripe(order) : await startPayPal(order);
  if (stripe && session.payment_status === 'paid') {
    await record(order, verifyStripe(order, session));
    return { paid: true };
  }
  const result = await Order.updateOne({
    _id: order._id, isPaid: false, paymentSession: order.paymentSession || null,
  }, { paymentSession: session.id });
  check(result.matchedCount, 'Payment session changed. Reload your order.', 409);
  return { id: session.id, url: session.url };
}));

payments.put('/:id/pay', isAuth, owned(async (order, body) => {
  if (!order.isPaid) {
    check(order.paymentSession, 'Start a payment first.', 409);
    if (order.paymentMethod === 'PayPal') {
      check(body.orderID === order.paymentSession, 'This PayPal session has changed.', 409);
      await record(order, await confirmPayPal(order));
    } else {
      await record(order, await confirmStripe(order));
    }
  }
  return { message: 'Order Paid' };
}));
export default payments;
