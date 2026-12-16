export function itemKey(item) {
  const id = item.product || item._id;
  return item.variantId ? id + '.' + item.variantId : id;
}

export function productLink(item) {
  const path = '/product/' + (item.product || item._id);
  return item.variantId ? path + '?variant=' + item.variantId : path;
}

export function cartLink(item, qty) {
  const path = '/cart/' + item.product + '?qty=' + qty;
  return item.variantId ? path + '&variant=' + item.variantId : path;
}

export function offerFor(product, variant) {
  if (!variant) return product;
  return {
    ...product,
    variantId: variant._id,
    variantLabel: variant.label,
    image: variant.image || product.image,
    price: variant.price,
    originalPrice: variant.originalPrice,
    countInStock: variant.countInStock,
  };
}

export function cartItem(product, qty, variantId) {
  const variant = product.variants?.find((entry) => entry._id === variantId);
  if (!variant && (variantId || product.variants?.length)) {
    throw new Error('Choose an available option on the product page.');
  }
  const offer = offerFor(product, variant);
  if (!Number.isSafeInteger(qty) || qty < 1 || qty > offer.countInStock) {
    throw new Error('This quantity is no longer available.');
  }
  return {
    name: product.name,
    image: offer.image,
    price: offer.price,
    countInStock: offer.countInStock,
    product: product._id,
    seller: product.seller,
    ...(variant && { variantId, variantLabel: variant.label }),
    ...(product.discount && { discount: product.discount, originalPrice: offer.originalPrice }),
    qty,
  };
}
