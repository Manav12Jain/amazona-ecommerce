import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import Product from '../models/productModel.js';
import { catalogFilter } from '../catalog.js';
import { check } from '../checkout/pricing.js';
import { card } from './matching.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cache = new Map();

// Compare spatial color and edges after normalizing orientation and aspect ratio.
export async function fingerprint(bytes) {
  const input = sharp(bytes, { limitInputPixels: 32000000, failOn: 'error' });
  const info = await input.metadata();
  check(['jpeg', 'png', 'webp', 'gif', 'heif', 'tiff'].includes(info.format), 'Unsupported photo.');
  return input.autoOrient().flatten({ background: 'white' }).resize(24, 24, {
    fit: 'contain', background: 'white',
  }).toColourspace('srgb').removeAlpha().raw().toBuffer();
}

export function distance(a, b) {
  let score = 0;
  for (let i = 0; i < a.length; i++) {
    const delta = a[i] - b[i];
    const edge = i >= 3 && i % 72 >= 3 ? delta - (a[i - 3] - b[i - 3]) : 0;
    score += delta ** 2 + 0.35 * edge ** 2;
  }
  return score;
}

async function readCatalogImage(url) {
  const local = /^\/(images|uploads)\/([\w-]+\.(?:jpg|jpeg|png|webp|gif|avif))$/i.exec(url);
  if (local) {
    if (local[1] === 'uploads') return readFile(path.resolve('uploads', local[2]));
    return readFile(path.join(root, 'frontend/public/images', local[2]))
      .catch(() => readFile(path.join(root, 'frontend/build/images', local[2])));
  }
  // Never fetch arbitrary seller-provided URLs from the server.
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (!cloud || !url.startsWith('https://res.cloudinary.com/' + cloud + '/image/upload/')) return null;
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(4000) });
  if (!response.ok) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function reference(url) {
  if (cache.has(url)) return cache.get(url);
  try {
    const bytes = await readCatalogImage(url);
    if (!bytes) return null;
    const vector = await fingerprint(bytes);
    if (cache.size >= 1500) cache.delete(cache.keys().next().value);
    cache.set(url, vector);
    return vector;
  } catch {
    return null;
  }
}

export async function visuallySimilar(file) {
  check(file?.buffer?.length, 'Select a picture.');
  let query;
  try {
    query = await fingerprint(file.buffer);
  } catch {
    check(false, 'Use a valid JPEG, PNG or WebP photo up to 32 megapixels.');
  }
  const products = await Product.find({ ...catalogFilter, countInStock: { $gt: 0 } })
    .select('name price image images originalPrice discount flash').lean();
  const scores = [];
  for (let i = 0; i < products.length; i += 6) {
    await Promise.all(products.slice(i, i + 6).map(async (item) => {
      let score = Infinity;
      for (const url of new Set([item.image, ...(item.images || [])])) {
        const vector = await reference(url);
        if (vector) score = Math.min(score, distance(query, vector));
      }
      if (Number.isFinite(score)) scores.push({ item, score });
    }));
  }
  return scores.sort((a, b) => a.score - b.score).slice(0, 8).map(({ item }) => card(item));
}
