import Product from '../models/productModel.js';
import { check } from '../checkout/pricing.js';
import { pricing } from '../productOptions.js';
import { updateListing } from '../orderOptions.js';
import { trackPrices } from './alerts.js';

export function applySale(product, now = new Date(), stop = false) {
  const sale = product.flash;
  if (!sale) return;
  const expired = stop || sale.end <= now;
  const active = !expired && sale.start <= now;
  const discount = active ? sale.percent : sale.normal;
  const base = product.basePrice ?? product.originalPrice ?? product.price;
  product.basePrice = base;
  product.discount = discount;
  const offers = product.variants.length ? product.variants : [product];
  for (const row of offers) {
    Object.assign(row, pricing(row.regularPrice ?? base, discount));
  }
  updateListing(product);
  if (expired) product.flash = undefined;
  else {
    sale.active = active;
    sale.changeAt = active ? sale.end : sale.start;
  }
}

export async function schedule(user, productId, input) {
  const filter = user.isAdmin ? {} : { seller: user._id };
  const product = await Product.findOne({ ...filter, _id: productId });
  check(product, 'Product not found.', 404);
  if (input.stop === true) {
    check(product.flash, 'This sale has already ended.', 409);
    applySale(product, new Date(), true);
  } else {
    check(!product.flash, 'End the current sale before scheduling a new one.', 409);
    check(!product.sellerPaused && (!product.publication || product.publication === 'Published'),
      'Publish this product before scheduling a sale.');
    const start = input.start ? new Date(input.start) : new Date();
    const end = new Date(input.end);
    const percent = input.percent;
    check(start < end && end > new Date(), 'Choose an end time after the start and in the future.');
    check(Number.isInteger(percent) && percent > product.discount && percent <= 100,
      'Enter a whole percentage above the regular discount and up to 100.');
    product.flash = { start, end, percent, normal: product.discount };
    applySale(product);
  }
  await product.save();
  await trackPrices(product);
}

// An indexed, request-driven transition also catches up after a server restart.
// Optimistic writes keep simultaneous stock edits from overwriting sale changes.
async function transition() {
  const due = await Product.find({ 'flash.changeAt': { $lte: new Date() } });
  for (const product of due) {
    applySale(product);
    try {
      await product.save();
      await trackPrices(product);
    } catch (error) {
      if (error.name !== 'VersionError') throw error;
      const latest = await Product.findById(product._id);
      if (latest?.flash?.changeAt <= new Date()) {
        applySale(latest);
        await latest.save();
        await trackPrices(latest);
      }
    }
  }
}

let updating;
export async function settleSales(req, res, next) {
  if (Product.db.readyState !== 1) return next();
  try {
    updating ||= transition().finally(() => { updating = undefined; });
    await updating;
    next();
  } catch (error) {
    next(error);
  }
}
