import test from 'node:test';
import assert from 'node:assert/strict';
import { searchFilter, extraFilters } from './catalog.js';

test('search matches names, brands and categories as literal text', () => {
  const { $or } = searchFilter(' C++ (Blue) ');
  assert.deepEqual($or.map((entry) => Object.keys(entry)[0]), ['name', 'brand', 'category']);
  for (const entry of $or) {
    const { $regex, $options } = Object.values(entry)[0];
    const pattern = new RegExp($regex, $options);
    assert.ok(pattern.test('New C++ (blue) shirt'));
    assert.equal(pattern.test('CC Blue'), false);
  }
  assert.deepEqual(searchFilter('  '), {});
});

test('stock and size must match the same variant', () => {
  assert.deepEqual(extraFilters({ size: 'M', availability: 'out' }), {
    variants: { $elemMatch: { size: 'M', countInStock: 0 } },
  });
  assert.deepEqual(extraFilters({ size: 'S', availability: 'in' }), {
    variants: { $elemMatch: { size: 'S', countInStock: { $gt: 0 } } },
  });
});

test('stock without a size uses product totals and combines with discount and brand', () => {
  assert.deepEqual(extraFilters({ availability: 'in', brand: 'Puma', discount: '20' }), {
    countInStock: { $gt: 0 }, brand: 'Puma', discount: { $gte: 20 },
  });
  assert.deepEqual(extraFilters({}), {});
});
