import mongoose from 'mongoose';
import Product from '../models/productModel.js';
import { updateListing } from '../orderOptions.js';
import { check } from '../checkout/pricing.js';

async function change(productId, lines, session) {
  // Different orders can reserve the same product concurrently. On a standalone
  // server reload the latest quantities and validate them again before retrying.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await updateProduct(productId, lines, session);
      return;
    } catch (error) {
      if (session || error.name !== 'VersionError' || attempt === 4) throw error;
    }
  }
}

async function updateProduct(productId, lines, session) {
  const product = await Product.findById(productId).session(session);
  check(product, 'A product was removed. Inventory needs administrator review.', 409);
  for (const { item, delta } of lines) {
    const variant = item.variantId && product.variants.id(item.variantId);
    check(variant || (!item.variantId && !product.variants.length),
      'The original product option no longer exists. Review inventory first.', 409);
    const offer = variant || product;
    check(offer.countInStock + delta >= 0, 'Not enough stock for this replacement.', 409);
    offer.countInStock += delta;
  }
  updateListing(product);
  await product.save({ session });
}

export async function saveWithStock(order, changes) {
  if (!changes.length) return order.save();
  const groups = new Map();
  for (const line of changes) {
    const key = String(line.item.product);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(line);
  }
  const db = mongoose.connection;
  const info = await db.db.admin().command({ hello: 1 });
  const apply = async (session) => {
    const done = [];
    try {
      for (const [id, lines] of groups) {
        await change(id, lines, session);
        done.push([id, lines]);
      }
      return await order.save({ session });
    } catch (error) {
      if (!session) {
        for (const [id, lines] of done) {
          const reversed = lines.map(({ item, delta }) => ({ item, delta: -delta }));
          await change(id, reversed, null);
        }
      }
      throw error;
    }
  };
  return info.setName || info.msg === 'isdbgrid' ? db.transaction(apply) : apply(null);
}
