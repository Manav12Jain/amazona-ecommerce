import mongoose from 'mongoose';
import Product from '../models/productModel.js';
import { catalogFilter } from '../catalog.js';
import { check } from '../checkout/pricing.js';
import { isId } from '../runtime/validation.js';

const id = mongoose.Schema.Types.ObjectId;
const watch = new mongoose.Schema({
  user: { type: id, required: true },
  product: { type: id, ref: 'Product', required: true },
  variant: { type: id, default: null },
  lastPrice: Number, previous: Number, droppedTo: Number, droppedAt: Date, unread: Boolean,
}, { timestamps: true });
watch.index({ user: 1, product: 1, variant: 1 }, { unique: true });
watch.index({ product: 1, variant: 1 });
export const Watch = mongoose.model('PriceWatch', watch);

export async function follow(user, input) {
  const { product, variant = null } = input;
  check(isId(product) && (variant === null || isId(variant)), 'Choose a valid item.');
  const item = await Product.findOne({ ...catalogFilter, _id: product });
  const offer = variant ? item?.variants.id(variant) : item;
  check(offer && (variant || !item.variants.length), 'Choose an available product option.', 404);
  await Watch.updateOne({ user, product, variant },
    { $setOnInsert: { lastPrice: offer.price, unread: false } }, { upsert: true });
}

// Persist the latest drop even if the customer was offline during a short sale.
export async function trackPrices(product) {
  if (!product || product.sellerPaused || (product.publication && product.publication !== 'Published')) return;
  const offers = product.variants.length ? product.variants : [product];
  const changes = offers.map((offer) => ({
    updateMany: {
      filter: { product: product._id, variant: offer === product ? null : offer._id,
        lastPrice: { $ne: offer.price } },
      update: [{ $set: {
        previous: { $cond: [{ $gt: ['$lastPrice', offer.price] }, '$lastPrice', '$previous'] },
        droppedTo: { $cond: [{ $gt: ['$lastPrice', offer.price] }, offer.price, '$droppedTo'] },
        droppedAt: { $cond: [{ $gt: ['$lastPrice', offer.price] }, '$$NOW', '$droppedAt'] },
        unread: { $cond: [{ $gt: ['$lastPrice', offer.price] }, true, '$unread'] },
        lastPrice: offer.price, updatedAt: '$$NOW',
      } }],
    },
  }));
  await Watch.collection.bulkWrite(changes);
}

export async function alerts(user) {
  const rows = await Watch.find({ user }).sort({ droppedAt: -1, _id: -1 })
    .populate({ path: 'product', match: catalogFilter, select: 'name image price variants' }).lean();
  return rows.map(({ _id, product, variant, previous, droppedTo, droppedAt, unread }) => {
    const offer = variant ? product?.variants.find((v) => v._id.equals(variant)) : product;
    if (!offer) return { _id, unavailable: true };
    return {
      _id, product: product._id, variant, name: product.name, label: offer.label,
      image: offer.image || product.image, price: offer.price, previous, droppedTo, droppedAt, unread,
    };
  });
}
