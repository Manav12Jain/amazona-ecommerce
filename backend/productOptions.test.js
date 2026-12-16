import test from 'node:test';
import assert from 'node:assert/strict';
import Product from './models/productModel.js';
import { productOptions } from './productOptions.js';

test('the lowest available sale price determines the listing price', () => {
  const edited = productOptions(new Product(), {
    price: 120, discount: 20, image: '/main.jpg',
    images: ['/main.jpg', '/side.jpg', '/side.jpg'],
    variants: [
      { storage: '64 GB', countInStock: 0, regularPrice: 70 },
      { storage: '128 GB', countInStock: 3 },
      { storage: '256 GB', countInStock: 2, regularPrice: 139.99 },
    ],
  });
  assert.equal(edited.price, 96);
  assert.equal(edited.countInStock, 5);
  assert.equal(edited.variants[2].price, 111.99);
  assert.deepEqual(edited.images, ['/side.jpg']);
  const product = new Product(edited);
  const again = productOptions(product, product.toObject());
  assert.equal(again.price, 96);
  assert.equal(String(again.variants[1]._id), String(product.variants[1]._id));
});

test('invalid discounts, duplicate variants and incomplete specifications are rejected', () => {
  const apply = (input) => productOptions(new Product(), { price: 100, ...input });
  assert.throws(() => apply({ discount: 110 }), /percentage/);
  assert.throws(() => apply({ specifications: [{ name: 'Material' }] }), /value/);
  assert.throws(() => apply({ variants: [
    { size: 'L', countInStock: 1 }, { size: 'l', countInStock: 1 },
  ] }), /unique/);
});
