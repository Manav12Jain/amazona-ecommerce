import { paymentStatus, orderStatus } from './orders';

const width = 595;
const height = 842;
const navy = '#142f4a';
const gray = '#526981';
const gold = '#ffb81c';
const price = (n) => '$' + n.toFixed(2);

// Use the browser's font fallback for international names and addresses.
// Each A4 page is a high-resolution JPEG, embedded as a single PDF image.
function invoicePages(order) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2.5;
  canvas.height = height * 2.5;
  const ctx = canvas.getContext('2d');
  ctx.scale(2.5, 2.5);
  const pages = [];
  let y;

  function box(x, top, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, top, w, h);
  }
  function text(value, x, top, size = 10, bold = false, color = navy, align = 'left') {
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(value, x, top);
  }
  function lines(value, max, size, bold = false) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
    const rows = [];
    let line = '';
    for (const word of value.split(/\s+/)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= max) {
        line = next;
        continue;
      }
      if (line) rows.push(line);
      line = '';
      for (const char of word) {
        if (ctx.measureText(line + char).width > max) {
          rows.push(line);
          line = '';
        }
        line += char;
      }
    }
    if (line) rows.push(line);
    return rows;
  }
  function start() {
    box(0, 0, width, height, 'white');
    box(0, 0, width, 78, navy);
    box(0, 78, width, 4, gold);
    text('amazona', 38, 47, 26, true, 'white');
    text('INVOICE', 556, 35, 15, true, 'white', 'right');
    text('#' + order._id, 556, 54, 10, false, 'white', 'right');
    y = 108;
  }
  function finish() {
    box(38, 787, 519, 1, '#dae3ed');
    text('Amazona   /   All amounts in USD', 38, 809, 9, false, gray);
    text('Page ' + (pages.length + 1), 556, 809, 9, false, gray, 'right');
    const data = atob(canvas.toDataURL('image/jpeg', 0.95).split(',')[1]);
    pages.push(Uint8Array.from(data, (byte) => byte.charCodeAt(0)));
  }
  function heading() {
    box(38, y, 519, 27, '#eef3f8');
    for (const [title, x] of [['ITEM', 48], ['QTY', 367], ['UNIT PRICE', 453], ['AMOUNT', 546]]) {
      text(title, x, y + 17, 9, true, gray, x === 48 ? 'left' : 'right');
    }
    y += 27;
  }
  function space(required, table = false) {
    if (y + required <= 770) return;
    finish();
    start();
    if (table) heading();
  }

  start();
  const address = order.shippingAddress;
  text('DELIVER TO', 38, y, 9, true, gray);
  text('ORDER DETAILS', 363, y, 9, true, gray);
  const date = new Date(order.createdAt).toLocaleDateString('en-US', { dateStyle: 'long' });
  [date, orderStatus(order), order.paymentMethod + ' · ' + paymentStatus(order)].forEach((line, i) =>
    text(line, 363, y + 20 + i * 16, 10, i === 0));
  y += 20;
  const addressLines = [address.fullName, address.address, address.city + ' ' + address.postalCode, address.country];
  addressLines.forEach((part, i) => {
    for (const line of lines(part, 290, 11, i === 0)) {
      space(16);
      text(line, 38, y, 11, i === 0);
      y += 16;
    }
  });
  y += 15;
  space(80);
  heading();
  for (const row of order.orderItems) {
    const names = lines(row.name, 265, 11, true);
    const extra = lines([row.variantLabel, row.sellerName].filter(Boolean).join(' · '), 265, 10);
    space(Math.min(620, (names.length + extra.length) * 15 + 24), true);
    y += 20;
    text(row.qty, 367, y, 10, false, navy, 'right');
    text(price(row.price), 453, y, 10, false, navy, 'right');
    text(price(row.price * row.qty), 546, y, 10, true, navy, 'right');
    for (const [i, line] of [...names, ...extra].entries()) {
      if (y + 15 > 770) {
        finish();
        start();
        heading();
        y += 20;
      }
      const title = i < names.length;
      text(line, 48, y, title ? 11 : 10, title, title ? navy : gray);
      y += 15;
    }
    y += 5;
    box(38, y, 519, 1, '#dae3ed');
  }
  const totals = [['Items', order.itemsPrice]];
  if (order.discountPrice) totals.push([order.pointsUsed ? 'Rewards · ' + order.pointsUsed + ' points' : 'Coupon · ' + order.couponCode, -order.discountPrice]);
  if (order.giftPrice) totals.push(['Gift wrapping', order.giftPrice]);
  totals.push([order.delivery === 'Express' ? 'Express shipping' : 'Shipping', order.shippingPrice], ['Tax', order.taxPrice]);
  if (order.refundedPrice) totals.push(['Order total', order.totalPrice], ['Refunded', -order.refundedPrice]);
  space(80 + 20 * totals.length);
  y += 28;
  for (const [label, amount] of totals) {
    text(label, 276, y, label.length > 28 ? 8 : 10, false, gray);
    text((amount < 0 ? '-' : '') + price(Math.abs(amount)), 546, y, 10, true, navy, 'right');
    y += 20;
  }
  box(265, y - 6, 292, 36, navy);
  text(order.refundedPrice ? 'Net paid' : 'Order total', 276, y + 17, 12, true, 'white');
  text(price(order.totalPrice - (order.refundedPrice || 0)), 546, y + 17, 14, true, 'white', 'right');
  finish();
  return { pages, pixels: [canvas.width, canvas.height] };
}

export function downloadInvoice(order) {
  const { pages, pixels } = invoicePages(order);
  const chunks = [];
  const offsets = [0];
  let length = 0;
  const add = (chunk) => {
    chunks.push(chunk);
    length += chunk.length;
  };
  const object = (data) => {
    offsets.push(length);
    add((offsets.length - 1) + ' 0 obj\n' + data + '\n');
  };
  add('%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  const refs = pages.map((_, i) => (3 + 3 * i) + ' 0 R').join(' ');
  object('<< /Type /Pages /Kids [' + refs + '] /Count ' + pages.length + ' >>\nendobj');
  for (const [index, image] of pages.entries()) {
    const id = 3 + index * 3;
    object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage '
      + (id + 1) + ' 0 R >> >> /Contents ' + (id + 2) + ' 0 R >>\nendobj');
    object('<< /Type /XObject /Subtype /Image /Width ' + pixels[0] + ' /Height ' + pixels[1]
      + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + image.length + ' >>\nstream');
    add(image);
    add('\nendstream\nendobj\n');
    const draw = 'q 595 0 0 842 0 0 cm /PageImage Do Q\n';
    object('<< /Length ' + draw.length + ' >>\nstream\n' + draw + 'endstream\nendobj');
  }
  const start = length;
  add('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) add(String(offset).padStart(10, '0') + ' 00000 n \n');
  add('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(chunks, { type: 'application/pdf' }));
  a.download = 'Amazona-invoice-' + order._id + '.pdf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
