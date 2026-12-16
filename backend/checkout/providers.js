import { createHmac, timingSafeEqual } from 'node:crypto';
import { cents, check } from './pricing.js';

export const cash = 'Cash on Delivery';

export function methods() {
  const { STRIPE_SECRET_KEY, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET } = process.env;
  return {
    PayPal: Boolean(PAYPAL_CLIENT_ID && PAYPAL_CLIENT_SECRET),
    Stripe: Boolean(STRIPE_SECRET_KEY),
    [cash]: true,
  };
}

export async function request(url, options) {
  try {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
    if (response.ok) return await response.json();
  } catch {
    // Never include tokens or payment provider response details in the client error.
  }
  check(false, 'Could not confirm the payment with the provider. Please retry.', 502);
}

function stripe(path, body, key) {
  return request('https://api.stripe.com/v1/checkout/sessions' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + process.env.STRIPE_SECRET_KEY,
      ...(key && { 'Idempotency-Key': key }),
    },
    body,
  });
}

export async function closeStripeSession(order) {
  const path = '/' + order.paymentSession;
  let session = await stripe(path);
  if (session.status === 'open') {
    session = await stripe(path + '/expire', new URLSearchParams(), order.id + '-expire-' + session.id);
  }
  check(session.status === 'expired', 'Payment is being confirmed. Refresh the order before cancelling.', 409);
}

export async function startStripe(order) {
  if (order.paymentSession) {
    const session = await stripe('/' + order.paymentSession);
    if (session.status !== 'expired') return session;
  }
  const origin = new URL(process.env.STOREFRONT_URL || 'http://localhost:3000').origin;
  const back = origin + '/order/' + order.id;
  return stripe('', new URLSearchParams({
    mode: 'payment', client_reference_id: order.id,
    'payment_method_types[0]': 'card',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][product_data][name]': 'Amazona order ' + order.id,
    'line_items[0][price_data][unit_amount]': cents(order.totalPrice),
    'line_items[0][quantity]': 1,
    success_url: back + '?stripe=success', cancel_url: back + '?stripe=cancel',
  }), order.id + '-' + (order.paymentSession || 'new'));
}

export function verifyStripe(order, session) {
  check(session.id === order.paymentSession && session.client_reference_id === order.id
    && session.currency === 'usd' && session.amount_total === cents(order.totalPrice)
    && session.payment_status === 'paid', 'Stripe payment has not been confirmed.', 409);
  return session.payment_intent || session.id;
}

export async function confirmStripe(order) {
  return verifyStripe(order, await stripe('/' + order.paymentSession));
}

export function stripeEvent(raw, signature = '') {
  const key = process.env.STRIPE_WEBHOOK_SECRET;
  check(key && Buffer.isBuffer(raw), 'Stripe webhook is not configured.', 503);
  const fields = signature.split(',');
  const time = fields.find((field) => field.startsWith('t='))?.slice(2);
  check(Math.abs(Date.now() / 1000 - Number(time)) <= 300, 'Invalid timestamp.');
  const digest = createHmac('sha256', key).update(time + '.').update(raw).digest();
  check(fields.some((field) => /^v1=[a-f0-9]{64}$/.test(field)
    && timingSafeEqual(Buffer.from(field.slice(3), 'hex'), digest)), 'Invalid signature.');
  return JSON.parse(raw);
}

export async function paypal(resource = '/v2/checkout/orders') {
  const { PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_MODE } = process.env;
  const domain = PAYPAL_MODE === 'live' ? 'api-m.paypal.com' : 'api-m.sandbox.paypal.com';
  const api = 'https://' + domain;
  const credentials = Buffer.from(PAYPAL_CLIENT_ID + ':' + PAYPAL_CLIENT_SECRET).toString('base64');
  const token = await request(api + '/v1/oauth2/token', {
    method: 'POST', headers: { Authorization: 'Basic ' + credentials },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });
  return (path, data, requestId) => request(api + resource + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + token.access_token,
      'Content-Type': 'application/json', Prefer: 'return=representation',
      ...(requestId && { 'PayPal-Request-Id': requestId }),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
}

export async function startPayPal(order) {
  const call = await paypal();
  return call('', {
    intent: 'CAPTURE',
    purchase_units: [{
      custom_id: order.id,
      amount: { currency_code: 'USD', value: order.totalPrice.toFixed(2) },
    }],
  }, order.id + '-create-' + Math.floor(Date.now() / 3600000));
}

export function verifyPayPal(order, result) {
  const unit = result.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  check(result.id === order.paymentSession && result.status === 'COMPLETED'
    && unit?.custom_id === order.id && capture?.status === 'COMPLETED'
    && capture.amount?.currency_code === 'USD' && capture.amount.value === order.totalPrice.toFixed(2)
    && capture.id, 'PayPal payment has not been confirmed.', 409);
  return capture.id;
}

export async function confirmPayPal(order) {
  const call = await paypal();
  const path = '/' + order.paymentSession;
  let result = await call(path);
  if (result.status === 'APPROVED') {
    result = await call(path + '/capture', {}, order.id + '-capture');
  }
  return verifyPayPal(order, result);
}
