import express from 'express';
import asyncHandler from 'express-async-handler';
import { isAuth } from '../utils.js';
import Order from '../models/orderModel.js';
import { check } from '../checkout/pricing.js';
import { closeStripeSession } from '../checkout/providers.js';
import { withOrder } from './lock.js';
import { advance, status, requestItem, refundTotal } from './policy.js';
import { saveWithStock } from './stock.js';
import { issueRefund } from './refunds.js';
import { notify } from './notifications.js';

const actions = express.Router();
const queued = (amount) => ({ amount, status: 'Refund due' });
const text = (value) => typeof value === 'string' ? value.trim().slice(0, 500) : '';

const beforeShipment = (order) => ['Order Placed', 'Confirmed', 'Packed'].includes(status(order));

async function cancel(order, changes) {
  check(beforeShipment(order),
    'Cancellation is available only before shipment.', 409);
  if (!order.isPaid && order.paymentMethod === 'Stripe' && order.paymentSession) {
    await closeStripeSession(order);
  }
  order.cancelledAt = new Date();
  if (order.isPaid && order.totalPrice > 0) order.refund = queued(order.totalPrice);
  // Orders predating inventory deduction did not have a delivery option.
  if (order.delivery) {
    for (const item of order.orderItems) changes.push({ item, delta: item.qty });
  }
}

export function deleteOrder(id) {
  return withOrder(id, {}, async (order) => {
    const open = beforeShipment(order);
    const needsRefund = (open && order.isPaid && order.totalPrice > 0) ||
      (order.refund && order.refund.status !== 'Refunded');
    check(!needsRefund, 'Cancel the order and complete the refund before deleting it.', 409);
    if (open) {
      const changes = [];
      await cancel(order, changes);
      // Persist cancellation with the stock change. A retried delete cannot restock twice.
      await saveWithStock(order, changes);
    }
    return Order.findOneAndDelete({ _id: order._id });
  });
}

function review(order, row, input, changes) {
  const item = order.orderItems.id(row.item);
  check(item, 'Order item missing.', 409);
  const { operation } = input;
  if (operation === 'approve' || operation === 'decline') {
    check(row.status === 'Requested', 'Request already reviewed.', 409);
    row.note = text(input.note);
    if (operation === 'decline') check(row.note, 'Enter the reason for declining.');
    row.status = operation === 'approve' ? 'Approved' : 'Declined';
  } else if (operation === 'receive') {
    check(row.status === 'Approved', 'Approve the request before receiving items.', 409);
    row.restocked = input.restock === true;
    if (row.restocked) changes.push({ item, delta: row.qty });
    row.status = 'Received';
    if (row.kind === 'Return') {
      if (row.amount > 0) row.refund = queued(row.amount);
      else row.status = 'Completed';
    }
  } else if (operation === 'dispatch') {
    check(row.kind === 'Replacement' && row.status === 'Received', 'Receive the original item first.', 409);
    changes.push({ item, delta: -row.qty });
    row.tracking = text(input.tracking);
    row.status = 'Replacement shipped';
  } else if (operation === 'complete') {
    check(row.status === 'Replacement shipped', 'Ship the replacement first.', 409);
    row.status = 'Replacement delivered';
  } else {
    check(false, 'Unknown order action.');
  }
}

async function update(req, res, direct = false) {
  const { operation, requestId } = req.body;
  const admin = req.user.isAdmin;
  const sellerAction = !direct && req.user.isSeller &&
    ['approve', 'decline', 'receive', 'dispatch', 'complete'].includes(operation);
  const filter = admin ? {} : sellerAction
    ? { $or: [{ seller: req.user._id }, { 'orderItems.seller': req.user._id }] }
    : { user: req.user._id };
  const result = await withOrder(req.params.id, filter, async (order) => {
    const changes = [];
    let event;
    let detail;
    if (!direct && operation === 'cancel') {
      await cancel(order, changes);
      event = 'Order cancelled';
      if (order.refund) detail = 'Your refund is awaiting processing.';
    } else if (!direct && operation === 'request') {
      check(String(order.user) === req.user._id, 'Only the buyer can submit a request.', 403);
      requestItem(order, req.body);
      event = req.body.kind + ' requested';
      detail = order.orderItems.id(req.body.itemId).name;
    } else {
      check(admin || sellerAction, 'Administrator access required.', 403);
      if (direct || operation === 'advance') {
        advance(order, direct ? 'Delivered' : req.body.stage, direct);
        event = status(order);
      } else {
        const row = requestId ? order.requests.id(requestId) : null;
        check(!requestId || row, 'Request not found.', 404);
        if (operation === 'refund') {
          const refund = row ? row.refund : order.refund;
          check(refund, 'No refund is due.', 409);
          if (refund.status === 'Failed') {
            check(req.body.retry === true, 'Confirm a new refund attempt.');
            const target = row || order;
            target.refund = queued(refund.amount);
            await order.save();
          }
          const current = (row || order).refund;
          const previous = current.status;
          await issueRefund(order, current, req.body.cashReturned);
          order.refundedPrice = refundTotal(order);
          if (row && current.status === 'Refunded') row.status = 'Refunded';
          if (current.status !== previous) event = current.status;
          detail = 'Refund amount $' + current.amount.toFixed(2);
        } else {
          check(row, 'Choose a request.');
          if (!admin) {
            const line = order.orderItems.id(row.item);
            check(line && String(line.seller || order.seller) === req.user._id &&
              String(order.user) !== req.user._id, 'Only the selling store can manage this request.', 403);
          }
          review(order, row, req.body, changes);
          event = row.kind + ' update';
          detail = [order.orderItems.id(row.item).name, row.status, row.note, row.tracking].filter(Boolean).join(' · ');
        }
      }
    }
    await saveWithStock(order, changes);
    if (event) void notify(order, event, detail);
    if (direct) {
      const { paymentSession, actionUntil, ...updated } = order.toObject();
      return { message: 'Order Delivered', order: updated };
    }
    return { message: 'Order updated' };
  });
  res.send(result);
}

actions.put('/:id/actions', isAuth, asyncHandler((req, res) => update(req, res)));
actions.put('/:id/deliver', isAuth, asyncHandler((req, res) => update(req, res, true)));

export default actions;
