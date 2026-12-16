import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export function configure(env = process.env) {
  const production = env.NODE_ENV === 'production';
  if (production) {
    if (!env.JWT_SECRET || env.JWT_SECRET.trim().length < 32) throw Error('Set JWT_SECRET (32+ characters).');
    if (!/^mongodb(\+srv)?:\/\//.test(env.MONGODB_URL || '')) throw Error('Set MONGODB_URL.');
    if (!/^https?:\/\/[^/?#@\s]+\/?$/.test(env.STOREFRONT_URL || '')) throw Error('Set STOREFRONT_URL to the public origin.');
  }
  const cloud = [env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET];
  if (cloud.some(Boolean) && !cloud.every(Boolean)) throw Error('Set all three Cloudinary variables together.');
  if (env.TRUST_PROXY_HOPS && !/^[0-9]$/.test(env.TRUST_PROXY_HOPS)) throw Error('Invalid TRUST_PROXY_HOPS.');
  if (!env.JWT_SECRET) {
    // Retain local sessions across development server restarts without a shared development key.
    const directory = path.resolve('.local');
    const file = path.join(directory, 'session.key');
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    try {
      writeFileSync(file, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    env.JWT_SECRET = readFileSync(file, 'utf8').trim();
    if (env.JWT_SECRET.length < 32) throw Error('Invalid local session key.');
  }
}

export function allowSeed(req, res, next) {
  if (process.env.NODE_ENV === 'production' ||
      (process.env.NODE_ENV !== 'test' && process.env.ALLOW_DEMO_SEED !== 'true')) {
    return res.status(404).send({ message: 'Route not found.' });
  }
  next();
}
