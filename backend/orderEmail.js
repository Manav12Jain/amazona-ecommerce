export async function sendMail(domain, message) {
  const form = new FormData();
  for (const [key, value] of Object.entries(message)) form.set(key, value);
  const auth = Buffer.from('api:' + process.env.MAILGUN_API_KEY).toString('base64');
  const response = await fetch('https://api.mailgun.net/v3/' + encodeURIComponent(domain) + '/messages', {
    method: 'POST', body: form, headers: { Authorization: 'Basic ' + auth },
    signal: AbortSignal.timeout(15000), redirect: 'error',
  });
  if (!response.ok) throw Error('Mail delivery failed.');
}

function escape(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const payOrderEmailTemplate = (order) => {
  return `<h1>Thanks for shopping with us</h1>
  <p>
  Hi ${escape(order.user.name)},</p>
  <p>We have finished processing your order.</p>
  <h2>[Order ${order._id}] (${order.createdAt.toString().substring(0, 10)})</h2>
  <table>
  <thead>
  <tr>
  <td><strong>Product</strong></td>
  <td><strong>Quantity</strong></td>
  <td><strong align="right">Price</strong></td>
  </thead>
  <tbody>
  ${order.orderItems
    .map(
      (item) => `
    <tr>
    <td>${escape(item.name)}${item.variantLabel ? ' — ' + item.variantLabel.replace(/&/g, '&amp;').replace(/</g, '&lt;') : ''}</td>
    <td align="center">${item.qty}</td>
    <td align="right"> $${item.price.toFixed(2)}</td>
    </tr>
  `
    )
    .join('\n')}
  </tbody>
  <tfoot>
  <tr>
  <td colspan="2">Items Price:</td>
  <td align="right"> $${order.itemsPrice.toFixed(2)}</td>
  </tr>
  <tr>
  ${order.discountPrice ? '<td colspan="2">Coupon ' + order.couponCode + '</td><td align="right">-$' + order.discountPrice.toFixed(2) + '</td></tr><tr>' : ''}
  ${order.giftPrice ? '<td colspan="2">Gift wrapping</td><td align="right">$' + order.giftPrice.toFixed(2) + '</td></tr><tr>' : ''}
  <td colspan="2">Tax Price:</td>
  <td align="right"> $${order.taxPrice.toFixed(2)}</td>
  </tr>
  <tr>
  <td colspan="2">Shipping Price:</td>
  <td align="right"> $${order.shippingPrice.toFixed(2)}</td>
  </tr>
  <tr>
  <td colspan="2"><strong>Total Price:</strong></td>
  <td align="right"><strong> $${order.totalPrice.toFixed(2)}</strong></td>
  </tr>
  <tr>
  <td colspan="2">Payment Method:</td>
  <td align="right">${escape(order.paymentMethod)}</td>
  </tr>
  </table>
  <h2>Shipping address</h2>
  <p>
  ${escape(order.shippingAddress.fullName)},<br/>
  ${escape(order.shippingAddress.address)},<br/>
  ${escape(order.shippingAddress.city)},<br/>
  ${escape(order.shippingAddress.country)},<br/>
  ${escape(order.shippingAddress.postalCode)}<br/>
  </p>
  <hr/>
  <p>
  Thanks for shopping with us.
  </p>
  `;
};
