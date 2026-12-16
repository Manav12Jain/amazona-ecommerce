import { trackPrices } from '../shopping/alerts.js';
import express from 'express';
import wrap from 'express-async-handler';
import { isAuth, isAdmin, isSellerOrAdmin } from '../utils.js';
import { catalogFilter } from '../catalog.js';
import { check } from '../checkout/pricing.js';
import Order from '../models/orderModel.js';
import Product from '../models/productModel.js';
import User from '../models/userModel.js';
import { salesCsv, salesReport } from './report.js';
import { field, upload } from './listings.js';
import { Category, Banner } from './models.js';

const router = express.Router();
router.use(isAuth);
router.get('/application', wrap(async (req, res) => {
  const user = await User.findById(req.user._id).select('+application');
  res.send(user.application || {});
}));

router.post('/application', wrap(async (req, res) => {
  const application = { name: field(req.body.name), description: field(req.body.description, 500),
    status: 'Pending' };
  const result = await User.updateOne({ _id: req.user._id, isSeller: false,
    'application.status': { $ne: 'Pending' } }, { $set: { application } });
  check(result.matchedCount, 'An application already exists.', 409);
  res.send(application);
}));

router.use(isSellerOrAdmin);
function store(req) {
  if (req.query.scope === 'seller') {
    check(req.user.isSeller, 'Seller access required.', 403);
    return req.user._id;
  }
  check(req.user.isAdmin, 'Administrator access required.', 403);
  return null;
}
const ordersFor = (seller) => seller ? { $or: [{ seller }, { 'orderItems.seller': seller }] } : {};

router.get('/analytics', wrap(async (req, res) => {
  const seller = store(req);
  const days = Number(req.query.days || 0);
  check([0, 30, 90, 365].includes(days), 'Invalid date range.');
  const filter = { ...ordersFor(seller), isPaid: true, cancelledAt: null };
  if (days) {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - days + 1);
    filter.$and = [{ $or: [{ paidAt: { $gte: start } }, { paidAt: null, createdAt: { $gte: start } }] }];
  }
  const orders = await Order.find(filter)
    .select('orderItems seller itemsPrice discountPrice requests isPaid paidAt isDelivered createdAt +costs')
    .sort({ paidAt: -1 }).lean();
  const { rows, ...metrics } = salesReport(orders, seller);
  if (req.query.csv === '1') {
    return res.attachment('sales.csv').type('text/csv').send(salesCsv(rows));
  }
  const inventory = await Product.find(seller ? { seller } : {})
    .select('name countInStock variants discount price publication flash sellerPaused +decision')
    .sort({ updatedAt: -1 }).lean();
  res.send({ metrics, inventory });
}));

router.get('/requests', wrap(async (req, res) => {
  const seller = store(req);
  const orders = await Order.find({ $and: [ordersFor(seller),
    { $or: [{ 'requests.0': { $exists: true } }, { 'refund.status': { $exists: true } }] }] })
    .select('orderItems seller refund requests').sort({ updatedAt: -1 }).lean();
  const queue = [];
  for (const order of orders) {
    if (!seller && order.refund?.status) {
      queue.push({ id: order._id, kind: 'Cancellation', status: order.refund.status, amount: order.refund.amount });
    }
    for (const row of order.requests || []) {
      const item = order.orderItems.find((line) => String(line._id) === String(row.item));
      if (!item || (seller && String(item.seller || order.seller) !== seller)) continue;
      queue.push({ id: order._id, kind: row.kind, name: item.name, qty: row.qty,
        status: row.refund?.status || row.status, amount: seller ? undefined : row.refund?.amount });
    }
  }
  res.send(queue);
}));

router.post('/upload', wrap(async (req, res) => {
  res.send({ count: await upload(req.body.rows, req.user._id) });
}));

async function categories(filter = {}) {
  const [names, saved] = await Promise.all([Product.distinct('category', filter), Category.distinct('name')]);
  return [...new Set([...saved, ...names])].sort();
}
router.get('/categories', wrap(async (req, res) => {
  const filter = req.user.isAdmin ? {} : { $or: [catalogFilter, { seller: req.user._id }] };
  res.send(await categories(filter));
}));

router.use(isAdmin);
router.get('/approvals', wrap(async (req, res) => {
  const [sellers, products] = await Promise.all([
    User.find({ 'application.status': 'Pending', isSeller: false })
      .select('name email suspended +application').lean(),
    Product.find({ publication: 'Pending' }).populate('seller', 'name seller.name').lean(),
  ]);
  res.send({ sellers, products });
}));

router.put('/approve/:kind/:id', wrap(async (req, res) => {
  const { kind, id } = req.params;
  const { approve } = req.body;
  check(typeof approve === 'boolean', 'Choose a decision.');
  const note = approve ? '' : field(req.body.note, 500);
  if (kind === 'seller') {
    const user = await User.findById(id).select('+application');
    check(user?.application?.status === 'Pending' && !user.isSeller, 'Application unavailable.', 409);
    const { name, description } = user.application;
    const result = await User.updateOne({ _id: id, isSeller: false, 'application.status': 'Pending',
      suspended: { $ne: true } }, { $set: {
      'application.status': approve ? 'Approved' : 'Declined', 'application.note': note,
      ...(approve && { isSeller: true, 'seller.name': name, 'seller.description': description }),
    } });
    check(result.matchedCount, 'Application changed or account suspended.', 409);
  } else {
    check(kind === 'product', 'Invalid decision.');
    check(Number.isSafeInteger(req.body.version), 'Reload before reviewing this listing.');
    const result = await Product.updateOne({ _id: id, publication: 'Pending', __v: req.body.version,
      sellerPaused: { $ne: true } }, { $set: { publication: approve ? 'Published' : 'Declined', decision: note },
      $inc: { __v: 1 } });
    check(result.matchedCount, 'Product changed or seller suspended. Reload before reviewing.', 409);
    if (approve) await trackPrices(await Product.findById(id));
  }
  res.send({ ok: true });
}));

router.put('/account/:id', wrap(async (req, res) => {
  const { suspended } = req.body;
  check(typeof suspended === 'boolean', 'Choose account status.');
  const user = await User.findOneAndUpdate({ _id: req.params.id, isAdmin: false },
    { $set: { suspended } });
  check(user, 'Only non-administrator accounts can be suspended.', 403);
  if (suspended) req.app.get('io')?.in('account:' + user.id).disconnectSockets(true);
  await Product.updateMany({ seller: user._id }, { $set: { sellerPaused: suspended }, $inc: { __v: 1 } });
  res.send({ suspended });
}));

router.post('/categories', wrap(async (req, res) => {
  const { previous, remove } = req.body;
  const names = await categories();
  if (remove) check(typeof previous === 'string' && previous.length, 'Choose a category.');
  if (previous) check(names.includes(previous), 'Category no longer exists.', 409);
  if (remove) {
    check(previous && !(await Product.exists({ category: previous })), 'Reassign all products first.', 409);
  } else {
    const name = field(req.body.name);
    check(!names.some((entry) => entry !== previous && entry.toLowerCase() === name.toLowerCase()),
      'Category already exists.', 409);
    check(name !== previous, 'Choose a different name.');
    await Category.create({ name });
    if (previous) await Product.updateMany({ category: previous },
      { $set: { category: name }, $inc: { __v: 1 } });
  }
  if (previous) await Category.deleteOne({ name: previous });
  res.send(await categories());
}));

router.get('/banners', wrap(async (req, res) => res.send(await Banner.find().sort({ _id: -1 }))));
router.post('/banners', wrap(async (req, res) => {
  const input = req.body;
  const banner = { active: input.active === true };
  const limits = { label: 30, title: 26, accent: 26, action: 24, text: 100, target: 500 };
  for (const [key, limit] of Object.entries(limits)) banner[key] = field(input[key], limit);
  check(/^\/(?!\/)[^\\\s]*$/.test(banner.target) || /^#[a-z0-9-]+$/i.test(banner.target),
    'Use an internal store path or a section link.');
  if (input._id) {
    check(await Banner.findByIdAndUpdate(input._id, banner), 'Promotion not found.', 404);
  } else {
    check(await Banner.countDocuments() < 6, 'Remove a promotion before adding another.');
    await Banner.create(banner);
  }
  res.send({ ok: true });
}));
router.delete('/banners/:id', wrap(async (req, res) => {
  await Banner.findByIdAndDelete(req.params.id);
  res.send({ ok: true });
}));

router.get('/reviews', wrap(async (req, res) => {
  const products = await Product.find({ 'reviews.0': { $exists: true } }).select('name reviews');
  const reviews = products.flatMap((product) => product.reviews.map((review) => ({
    ...review.toJSON(), product: product._id, title: product.name,
  })));
  res.send(reviews.sort((a, b) => b.createdAt - a.createdAt));
}));
router.put('/reviews/:product/:id', wrap(async (req, res) => {
  const product = await Product.findById(req.params.product);
  const row = product?.reviews.id(req.params.id);
  check(row && typeof req.body.hidden === 'boolean', 'Review unavailable.', 404);
  row.hidden = req.body.hidden;
  product.refreshRating();
  await product.save();
  res.send({ ok: true });
}));

router.use((error, req, res, next) => {
  if (error.status) return res.status(error.status).send({ message: error.message });
  if (error.code === 11000) return res.status(409).send({ message: 'Name already in use.' });
  next(error);
});

export default router;
