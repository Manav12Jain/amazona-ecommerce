import { cents, check } from '../checkout/pricing.js';
import { cash, methods, paypal, request } from '../checkout/providers.js';

async function stripeRefund(order, refund) {
  const intent = order.paymentResult?.id;
  check(/^pi_[A-Za-z0-9_]+$/.test(intent), 'Check the original Stripe payment reference.', 409);
  const { providerId } = refund;
  const url = 'https://api.stripe.com/v1/refunds' + (providerId ? '/' + providerId : '');
  const result = await request(url, {
    method: providerId ? 'GET' : 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
      ...(!providerId && { 'Idempotency-Key': refund.id }),
    },
    body: providerId ? undefined : new URLSearchParams({
      payment_intent: intent, amount: cents(refund.amount), 'metadata[order]': order.id,
    }),
  });
  check(result.payment_intent === intent && result.amount === cents(refund.amount)
    && result.currency === 'usd', 'Stripe refund details did not match.', 409);
  return result;
}

async function paypalRefund(order, refund) {
  const capture = order.paymentResult?.id;
  check(/^[a-zA-Z0-9_-]+$/.test(capture || ''), 'Check the original PayPal capture.', 409);
  const call = await paypal('/v2/payments');
  const result = refund.providerId
    ? await call('/refunds/' + refund.providerId)
    : await call('/captures/' + capture + '/refund', {
      amount: { currency_code: 'USD', value: refund.amount.toFixed(2) },
    }, refund.id);
  check(result.amount?.currency_code === 'USD' && result.amount.value === refund.amount.toFixed(2),
    'PayPal refund details did not match.', 409);
  return result;
}

export async function issueRefund(order, refund, cashReturned) {
  check(order.isPaid && refund?.amount > 0 && refund.status !== 'Refunded', 'No refund is due.', 409);
  check(cents(order.refundedPrice || 0) + cents(refund.amount) <= cents(order.totalPrice),
    'Refund exceeds the amount paid.', 409);
  if (order.paymentMethod === cash) {
    check(cashReturned === true, 'Confirm cash was returned to the customer.');
  } else {
    check(methods()[order.paymentMethod] === true, 'Configure the payment provider to refund this order.', 409);
    const result = order.paymentMethod === 'Stripe'
      ? await stripeRefund(order, refund) : await paypalRefund(order, refund);
    check(result.id && (!refund.providerId || refund.providerId === result.id),
      'The refund reference changed.', 409);
    refund.providerId = result.id;
    if (!['succeeded', 'COMPLETED'].includes(result.status)) {
      refund.status = ['failed', 'canceled', 'FAILED', 'CANCELLED'].includes(result.status)
        ? 'Failed' : 'Processing';
      return;
    }
  }
  refund.status = 'Refunded';
  refund.completedAt = new Date();
}
