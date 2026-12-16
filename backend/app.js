import path from 'node:path';
import express from 'express';
import mongoose from 'mongoose';
import { protect, errors } from './runtime/http.js';
import { validateInput } from './runtime/validation.js';
import listRouter from './routers/listRouter.js';
import productRouter from './routers/productRouter.js';
import userRouter from './routers/userRouter.js';
import orderRouter from './routers/orderRouter.js';
import { webhook } from './checkout/payments.js';
import shopping from './shopping/router.js';
import { settleSales } from './shopping/sales.js';
import uploadRouter from './routers/uploadRouter.js';

export function createApp(build = path.resolve('frontend/build')) {
  const app = express();
  protect(app);
  app.get('/healthz', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).send({ ready });
  });
  // Stripe verifies the original bytes. Parse JSON only after the webhook.
  app.post('/api/orders/stripe/webhook', express.raw({ type: 'application/json' }), webhook);
  app.use('/api', express.json({ limit: '512kb' }), express.urlencoded({ extended: false }), validateInput);
  app.use(['/api/products', '/api/lists', '/api/shopping'], settleSales);
  app.post(['/api/orders', '/api/orders/quote'], settleSales);
  app.use('/api/shopping', shopping);
  app.use('/api/uploads', uploadRouter);
  app.use('/api/users', userRouter);
  app.use('/api/products', productRouter);
  app.use('/api/lists', listRouter);
  app.use('/api/orders', orderRouter);
  app.get('/api/config/paypal', (req, res) => res.send(process.env.PAYPAL_CLIENT_ID || 'sb'));
  app.get('/api/config/google', (req, res) => res.send(process.env.GOOGLE_API_KEY || ''));
  app.use('/api', (req, res) => res.status(404).send({ message: 'Route not found.' }));
  app.use('/uploads', express.static(path.resolve('uploads'), {
    immutable: true, maxAge: '1y', fallthrough: false, index: false,
    setHeaders(res) { res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox"); },
  }));
  app.use(express.static(build, {
    setHeaders(res, file) {
      if (/[/\\](assets|static)[/\\]/.test(file)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else res.setHeader('Cache-Control', 'no-cache');
    },
  }));
  app.get('*', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(build, 'index.html'));
  });
  app.use(errors);
  return app;
}
