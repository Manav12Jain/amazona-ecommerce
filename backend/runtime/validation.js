import { check } from '../checkout/pricing.js';

export const isId = (value) => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);

export function validateInput(req, res, next) {
  // Only scalar query parameters and plain JSON fields are part of the store API.
  const pending = [[req.body, 0]];
  while (pending.length) {
    const [value, depth] = pending.pop();
    if (!value || typeof value !== 'object') continue;
    check(depth <= 12, 'Request is too deeply nested.');
    for (const [key, item] of Object.entries(value)) {
      check(!key.startsWith('$') && !key.includes('.') &&
        !['prototype', '__proto__', 'constructor'].includes(key), 'Invalid field name.');
      if (item && typeof item === 'object') pending.push([item, depth + 1]);
    }
  }
  check(!Array.isArray(req.body), 'Expected an object.');
  for (const [key, value] of Object.entries(req.query)) {
    check(/^[a-zA-Z0-9_-]+$/.test(key) && typeof value === 'string' && value.length <= 2048,
      'Invalid query parameter.');
  }
  if (req.query.seller) check(isId(req.query.seller), 'Invalid seller.');
  if (req.query.pageNumber) check(/^[1-9]\d{0,6}$/.test(req.query.pageNumber), 'Invalid page.');
  if (req.query.name) check(req.query.name.length <= 300, 'Search term is too long.');
  for (const key of ['min', 'max', 'rating']) {
    if (req.query[key]) check(Number.isFinite(Number(req.query[key])), 'Invalid search filter.');
  }
  next();
}

function required(value, max) {
  return typeof value === 'string' && value.trim() && value.length <= max;
}

export function validateAccount(mode) {
  return (req, res, next) => {
    const input = req.body;
    if (mode !== 'signin') {
      check(required(input.name, 150), 'Enter your name.');
      input.name = input.name.trim();
      for (const field of ['sellerName', 'sellerLogo', 'sellerDescription']) {
        if (input[field] != null) check(typeof input[field] === 'string' &&
          input[field].length <= 5000, 'Invalid seller details.');
      }
    }
    check(required(input.email, 254) && /^[^@\s]+@[^@\s]+$/.test(input.email.trim()), 'Enter a valid email address.');
    input.email = input.email.trim();
    if (mode === 'signin') {
      check(required(input.password, 4096), 'Enter your password.');
    } else if (mode === 'register' || input.password) {
      check(required(input.password, 72) && input.password.length >= 8 &&
        Buffer.byteLength(input.password) <= 72, 'Use at least 8 characters and at most 72 bytes for the password.');
    }
    if (mode === 'admin') check(typeof input.isSeller === 'boolean' && typeof input.isAdmin === 'boolean',
      'Choose valid roles.');
    next();
  };
}

export function validateListing(req, res, next) {
  const row = req.body;
  for (const [field, max] of Object.entries({ name: 300, brand: 150, category: 150, description: 30000 })) {
    check(required(row[field], max), 'Check the product ' + field + '.');
  }
  const image = (url) => required(url, 4096) && /^(https?:\/\/|\/(?!\/)|\.?\/?[\w-]+\/)/i.test(url.trim());
  check(image(row.image) && (!row.images || (Array.isArray(row.images) &&
    row.images.every((url) => url === '' || image(url)))), 'Enter a valid image URL or store path.');
  for (const key of ['variants', 'specifications']) {
    if (row[key] != null) check(Array.isArray(row[key]) && row[key].every((item) =>
      item && typeof item === 'object' && !Array.isArray(item)), 'Invalid ' + key + '.');
  }
  const amount = row.basePrice ?? row.price;
  check(['number', 'string'].includes(typeof amount) && String(amount).trim() &&
    Number.isSafeInteger(Math.round(Number(amount) * 100)), 'Enter a valid price.');
  check(['number', 'string'].includes(typeof row.countInStock) &&
    String(row.countInStock).trim(), 'Enter a stock quantity.');
  next();
}
