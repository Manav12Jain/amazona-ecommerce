// Exclude only untouched editor placeholders, including older records.
export const draftFields = {
  image: '/images/p1.jpg',
  price: 0,
  category: 'sample category',
  brand: 'sample brand',
  countInStock: 0,
  description: 'sample description',
};
export const catalogFilter = {
  publication: { $in: [null, 'Published'] },
  sellerPaused: { $ne: true },
  $nor: [{ name: /^sample name \d+$/, ...draftFields }],
};

export function searchFilter(term) {
  if (typeof term !== 'string' || !term.trim()) return {};
  const literal = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = { $regex: literal, $options: 'i' };
  return { $or: [{ name: pattern }, { brand: pattern }, { category: pattern }] };
}

export function extraFilters({ brand, size, discount, availability }) {
  const filters = {};
  if (typeof brand === 'string' && brand) filters.brand = brand;
  if (Number(discount) > 0) filters.discount = { $gte: Number(discount) };
  const stock = availability === 'in' ? { $gt: 0 } : availability === 'out' ? 0 : undefined;
  if (typeof size === 'string' && size) {
    // Stock must match the requested size, even if other sizes are available.
    const variant = { size };
    if (stock !== undefined) variant.countInStock = stock;
    filters.variants = { $elemMatch: variant };
  } else if (stock !== undefined) {
    filters.countInStock = stock;
  }
  return filters;
}
