const dimensions = ['size', 'color', 'storage'];

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function price(value) {
  const amount = Number(value);
  check(value !== '' && Number.isFinite(amount) && amount >= 0, 'Enter a valid price.');
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function pricing(regular, discount) {
  const cents = Math.round(regular * 100);
  return {
    price: Math.round(cents * (100 - discount) / 100) / 100,
    originalPrice: discount ? regular : undefined,
  };
}

function specifications(rows) {
  const names = new Set();
  return rows.map((row) => {
    const name = text(row.name);
    const value = text(row.value);
    check(name && value, 'Each specification needs a name and a value.');
    check(!names.has(name.toLowerCase()), 'Specification names must be unique.');
    names.add(name.toLowerCase());
    return { name, value };
  });
}

export function productOptions(product, input) {
  const images = [...new Set((input.images ?? product.images).map(text))]
    .filter((url) => url && url !== input.image);
  const discount = Number(input.discount ?? product.discount ?? 0);
  check(Number.isInteger(discount) && discount >= 0 && discount <= 100,
    'Use a whole discount percentage from 0 to 100.');
  const basePrice = price(input.basePrice ?? input.price);
  const rows = input.variants ?? product.variants;
  const fields = dimensions.filter((key) => rows.some((row) => text(row[key])));
  const combinations = new Set();
  const ids = new Set();
  const variants = rows.map((row) => {
    const values = fields.map((key) => text(row[key]));
    check(fields.length && values.every(Boolean),
      'Fill the same options for each variant, such as size and color.');
    const key = JSON.stringify(values).toLowerCase();
    check(!combinations.has(key), 'Each variant combination must be unique.');
    combinations.add(key);
    const countInStock = Number(row.countInStock);
    check(row.countInStock !== '' && Number.isSafeInteger(countInStock) && countInStock >= 0,
      'Each variant needs a non-negative stock quantity.');
    const regularPrice = row.regularPrice == null || row.regularPrice === ''
      ? undefined : price(row.regularPrice);
    const variant = {
      size: text(row.size), color: text(row.color), storage: text(row.storage),
      label: fields.map((field, i) => field[0].toUpperCase() + field.slice(1) + ' ' + values[i]).join(' · '),
      countInStock, regularPrice,
      ...pricing(regularPrice ?? basePrice, discount),
      image: images.includes(row.image) ? row.image : '',
    };
    if (row._id) {
      const previous = product.variants.id(row._id);
      check(previous && !ids.has(String(row._id)), 'Reload the product before editing its variants.');
      ids.add(String(row._id));
      // Changing an option must never silently substitute it in an existing cart.
      if (previous.label === variant.label) variant._id = previous._id;
    }
    return variant;
  });

  // Listing filters and sorting use the lowest purchasable price.
  const available = variants.filter((variant) => variant.countInStock);
  const candidates = available.length ? available : variants;
  const first = candidates.reduce((best, row) => !best || row.price < best.price ? row : best, null);
  const offer = first || pricing(basePrice, discount);
  return {
    images, discount, basePrice, variants,
    specifications: specifications(input.specifications ?? product.specifications),
    countInStock: variants.length
      ? variants.reduce((sum, row) => sum + row.countInStock, 0)
      : input.countInStock,
    price: offer.price,
    originalPrice: offer.originalPrice,
  };
}
