import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import sharp from 'sharp';
import { createApp } from '../app.js';
import { configure } from './config.js';
import { optimizeImage, storeImage } from './images.js';
import { errors, limit } from './http.js';

async function listen(t, app) {
  const server = await new Promise((resolve) => {
    const handle = app.listen(0, '127.0.0.1', () => resolve(handle));
  });
  t.after(() => server.close());
  return 'http://127.0.0.1:' + server.address().port;
}

test('production requires a signing key, database and storefront origin', () => {
  const env = { NODE_ENV: 'production' };
  assert.throws(() => configure(env), /JWT_SECRET/);
  env.JWT_SECRET = randomBytes(40).toString('base64');
  assert.throws(() => configure(env), /MONGODB_URL/);
  env.MONGODB_URL = 'mongodb://127.0.0.1/store';
  assert.throws(() => configure(env), /STOREFRONT_URL/);
  env.STOREFRONT_URL = 'https://store.example';
  configure(env);
  env.CLOUDINARY_API_KEY = 'incomplete';
  assert.throws(() => configure(env), /Cloudinary/);
});

test('API validates requests before database access and sends private no-store responses', async (t) => {
  const base = await listen(t, createApp());
  const post = (path, data) => fetch(base + '/api/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const response = await post('users/signin', { email: {}, password: 'example' });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(response.headers.get('x-request-id'));
  assert.equal(response.headers.has('x-powered-by'), false);
  assert.equal((await post('users/register', { name: 'Test', email: 'user@example.test', password: 'short' })).status, 400);
  assert.equal((await post('orders', {})).status, 401);
  assert.equal((await fetch(base + '/api/products?pageNumber=-5')).status, 400);
  assert.equal((await fetch(base + '/api/unknown')).status, 404);
  assert.equal((await fetch(base + '/healthz')).status, 503);
});

test('rate limit returns 429 with retry guidance', async (t) => {
  const app = express();
  app.get('/', limit(2), (req, res) => res.sendStatus(200));
  const base = await listen(t, app);
  for (let i = 0; i < 2; i++) assert.equal((await fetch(base)).status, 200);
  const blocked = await fetch(base);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
});

test('internal failures do not expose exceptions', async (t) => {
  const app = express();
  app.get('/', () => { throw Error('private details'); });
  app.use(errors);
  const response = await fetch(await listen(t, app));
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /private details/);
});

test('uploads decode real pixels, scale large images and remove metadata', async () => {
  const input = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: 'red' } })
    .withMetadata().png().toBuffer();
  const output = await optimizeImage(input);
  const info = await sharp(output).metadata();
  assert.deepEqual([info.width, info.height, info.format], [2400, 1200, 'webp']);
  assert.equal(info.exif, undefined);
  await assert.rejects(optimizeImage(Buffer.from('not an image')), /valid image/);
});

test('cloud storage sends the optimized buffer and returns only the HTTPS image address', async () => {
  const bytes = Buffer.from('optimized');
  const uploader = {
    upload_stream(options, done) {
      assert.match(options.public_id, /^amazona\//);
      return { on() {}, end(data) {
        assert.deepEqual(data, bytes);
        done(null, { secure_url: 'https://images.example/item.webp' });
      } };
    },
  };
  const env = { CLOUDINARY_CLOUD_NAME: 'mock' };
  assert.equal(await storeImage(bytes, env, uploader), 'https://images.example/item.webp');
  await assert.rejects(storeImage(bytes, env, { upload_stream() { throw Error('private'); } }), /storage is unavailable/);
});
