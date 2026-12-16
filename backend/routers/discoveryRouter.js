import { recommendations as personalized } from '../shopping/recommendations.js';
import { Banner } from '../business/models.js';
import express from 'express';
import expressAsyncHandler from 'express-async-handler';
import mongoose from 'mongoose';
import Product from '../models/productModel.js';
import Order from '../models/orderModel.js';
import { catalogFilter, searchFilter } from '../catalog.js';

const discovery = express.Router();
const available = { ...catalogFilter, countInStock: { $gt: 0 } };
const card = { name: 1, image: 1, price: 1, originalPrice: 1, discount: 1, flash: 1 };
const isId = (id) => /^[a-f0-9]{24}$/i.test(id);

discovery.get('/suggestions', expressAsyncHandler(async (req, res) => {
  const term = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!term) return res.send([]);
  const products = await Product.find({ ...catalogFilter, ...searchFilter(term) })
    .select(card).sort({ rating: -1, _id: -1 }).limit(6).lean();
  res.send(products);
}));

discovery.get('/facets', expressAsyncHandler(async (req, res) => {
  const [brands, sizes] = await Promise.all([
    Product.distinct('brand', catalogFilter),
    Product.distinct('variants.size', catalogFilter),
  ]);
  res.send({ brands: brands.filter(Boolean).sort(), sizes: sizes.filter(Boolean).sort() });
}));

// Count units for best sellers and distinct paid orders for repeated pairings.
// Only the product summaries leave the server.
async function purchases(productId) {
  const match = { isPaid: true, cancelledAt: null };
  if (productId) match['orderItems.product'] = productId;
  const grouping = productId ? [
    { $match: { 'orderItems.product': { $ne: productId } } },
    { $group: { _id: { order: '$_id', product: '$orderItems.product' } } },
    { $group: { _id: '$_id.product', score: { $sum: 1 } } },
    { $match: { score: { $gte: 2 } } },
  ] : [
    { $group: { _id: '$orderItems.product', score: { $sum: '$orderItems.qty' } } },
  ];
  return Order.aggregate([
    { $match: match },
    { $unwind: '$orderItems' },
    { $set: { 'orderItems.qty': { $subtract: ['$orderItems.qty', { $sum: {
      $map: {
        input: { $filter: {
          input: { $ifNull: ['$requests', []] }, as: 'r',
          cond: { $and: [{ $eq: ['$$r.item', '$orderItems._id'] }, { $eq: ['$$r.status', 'Refunded'] }] },
        } },
        as: 'r', in: '$$r.qty',
      },
    } }] } } },
    { $match: { 'orderItems.qty': { $gt: 0 } } },
    ...grouping,
    { $sort: { score: -1, _id: -1 } },
    { $lookup: { from: Product.collection.name, localField: '_id', foreignField: '_id', as: 'product' } },
    { $unwind: '$product' },
    { $replaceRoot: { newRoot: '$product' } },
    { $match: available },
    { $limit: productId ? 4 : 8 },
    { $project: card },
  ]);
}

discovery.get('/discover', expressAsyncHandler(async (req, res) => {
  const [categories, arrivals, deals, best, banners, flashSales, next] = await Promise.all([
    Product.aggregate([
      { $match: catalogFilter },
      { $sort: { countInStock: -1, _id: -1 } },
      { $group: { _id: '$category', image: { $first: '$image' } } },
      { $sort: { _id: 1 } },
    ]),
    Product.find(available).select(card).sort({ createdAt: -1, _id: -1 }).limit(8).lean(),
    Product.find({ ...available, discount: { $gt: 0 }, $expr: { $gt: ['$originalPrice', '$price'] } })
      .select(card).sort({ discount: -1, _id: -1 }).limit(8).lean(),
    purchases(),
    Banner.find({ active: true }).sort({ _id: -1 }).lean(),
    Product.find({ ...available, 'flash.active': true }).select(card).sort({ 'flash.end': 1 }).lean(),
    Product.findOne({ ...available, 'flash.active': false }).sort({ 'flash.changeAt': 1 }).select('flash.changeAt').lean(),
  ]);
  res.send({ categories, arrivals, deals, best, banners, flashSales, nextSale: next?.flash.changeAt });
}));

async function recommendations(ids) {
  if (!ids.length) return [];
  const seen = await Product.find({ ...catalogFilter, _id: { $in: ids } })
    .select('category brand').lean();
  if (!seen.length) return [];
  const categories = seen.map((p) => p.category);
  const brands = seen.map((p) => p.brand);
  // A category match carries more weight than a brand match.
  return Product.aggregate([
    { $match: {
      ...available,
      _id: { $nin: seen.map((p) => p._id) },
      $or: [{ category: { $in: categories } }, { brand: { $in: brands } }],
    } },
    { $addFields: { score: { $add: [
      { $cond: [{ $in: ['$category', { $literal: categories }] }, 2, 0] },
      { $cond: [{ $in: ['$brand', { $literal: brands }] }, 1, 0] },
    ] } } },
    { $sort: { score: -1, rating: -1, _id: -1 } },
    { $limit: 8 },
    { $project: card },
  ]);
}

discovery.get('/recommendations', expressAsyncHandler(async (req, res) => {
  const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',') : [];
  res.send(await personalized(ids.filter(isId).slice(0, 24)));
}));

discovery.get('/:id/related', expressAsyncHandler(async (req, res) => {
  if (!isId(req.params.id)) return res.status(400).send({ message: 'Invalid product' });
  const id = new mongoose.Types.ObjectId(req.params.id);
  const [similar, together] = await Promise.all([recommendations([id]), purchases(id)]);
  const paired = new Set(together.map((p) => String(p._id)));
  res.send({ together, similar: similar.filter((p) => !paired.has(String(p._id))) });
}));

export default discovery;
