import User from '../models/userModel.js';
import { sendMail, payOrderEmailTemplate } from '../orderEmail.js';

export async function notify(order, event, detail = '') {
  const domain = process.env.MAILGUN_DOMAIN || process.env.MAILGUN_DOMIAN;
  if (!domain || !process.env.MAILGUN_API_KEY) return;
  try {
    const customer = order.user?.email ? order.user : await User.findById(order.user).select('name email');
    if (!customer?.email) return;
    const origin = new URL(process.env.STOREFRONT_URL || 'http://localhost:3000').origin;
    const link = origin + '/order/' + order.id;
    const text = [
      'Hi ' + customer.name + ',', event + ' for order #' + order.id + '.', detail,
      'Order total $' + order.totalPrice.toFixed(2), 'View order ' + link,
    ].filter(Boolean).join('\n\n');
    const receipt = event === 'Payment received'
      ? { html: payOrderEmailTemplate({ ...order.toObject(), user: customer }) } : {};
    await sendMail(domain, {
      from: process.env.MAILGUN_FROM || 'Amazona <orders@' + domain + '>',
      to: customer.email, subject: 'Amazona · ' + event + ' · ' + order.id.slice(-8),
      text, ...receipt,
    });
  } catch {
    console.error(JSON.stringify({ level: 'error', event: 'notification_failed', at: new Date() }));
  }
}
