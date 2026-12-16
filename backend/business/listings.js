import { check, cents, money } from '../checkout/pricing.js';
import { productOptions } from '../productOptions.js';
import Product from '../models/productModel.js';

export function field(value, length = 100) {
  check(typeof value === 'string' && value.trim() && value.trim().length <= length,
    'Enter a value of up to ' + length + ' characters.');
  return value.trim();
}

function cost(value) {
  if (value === '' || value == null) return undefined;
  check(['number', 'string'].includes(typeof value) && Number.isSafeInteger(cents(value)) && Number(value) >= 0, 'Enter a valid unit cost.');
  return money(cents(value));
}

export function setPublication(product, input, admin) {
  if (input.unitCost !== undefined) product.unitCost = cost(input.unitCost);
  const placeholder = /^sample name \d+$/.test(product.name);
  // Keep legacy products live on ordinary saves. New submissions require a decision.
  const changed = ['name', 'image', 'images', 'category', 'brand', 'description', 'specifications']
    .some((key) => product.isModified(key));
  if (input.intent === 'draft') {
    product.publication = 'Draft';
  } else if (input.intent === 'submit' || (product.publication === 'Published' && changed && !admin)) {
    check(!placeholder && product.category !== 'sample category' && product.brand !== 'sample brand' &&
      product.description !== 'sample description', 'Replace the sample product details before submitting.');
    product.publication = admin ? 'Published' : 'Pending';
  } else if (!product.publication && placeholder) {
    product.publication = 'Draft';
  }
  if (product.publication !== 'Declined') product.decision = undefined;
}

export async function upload(rows, seller) {
  check(Array.isArray(rows) && rows.length && rows.length <= 100, 'Upload 1 to 100 products.');
  const names = new Set();
  const products = rows.map((row, index) => {
    try {
      const name = field(row.name, 200);
      check(!names.has(name.toLowerCase()), 'Repeated product name.');
      names.add(name.toLowerCase());
      const countInStock = Number(row.stock);
      check(['number', 'string'].includes(typeof row.stock) && String(row.stock).trim() &&
        Number.isSafeInteger(countInStock) && countInStock >= 0,
        'Stock must be a non-negative whole number.');
      check(['number', 'string'].includes(typeof row.price) && String(row.price).trim() &&
        Number.isSafeInteger(cents(row.price)), 'Enter a valid price.');
      const image = field(row.image, 2048);
      check(/^(https?:\/\/|\/(?!\/))/.test(image), 'Use an image URL or local path.');
      const product = new Product({ seller, name, image, category: field(row.category),
        brand: field(row.brand), description: field(row.description, 5000),
        publication: 'Draft', unitCost: cost(row.cost), rating: 0, numReviews: 0 });
      product.set(productOptions(product, { price: row.price, countInStock, discount: row.discount }));
      return product;
    } catch (error) {
      check(false, 'Row ' + (index + 2) + ': ' + error.message);
    }
  });
  const duplicate = await Product.findOne({ name: { $in: products.map((product) => product.name) } });
  check(!duplicate, 'A product with that name already exists: ' + duplicate?.name, 409);
  try {
    await Product.insertMany(products);
  } catch (error) {
    // A concurrent upload may have claimed one of the names.
    if (error.code === 11000) await Product.deleteMany({ _id: { $in: products.map((p) => p._id) } });
    throw error;
  }
  return products.length;
}
