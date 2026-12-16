import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import compression from 'compression';

export function limit(max, windowMs = 60000, skipSuccessfulRequests = false) {
  return rateLimit({
    windowMs, limit: max, skipSuccessfulRequests,
    legacyHeaders: false, standardHeaders: 'draft-8',
    message: { message: 'Too many requests. Please wait and try again.' },
  });
}

export function protect(app) {
  app.disable('x-powered-by');
  app.set('query parser', 'simple');
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));
  app.use(helmet({
    // The existing checkout, Maps and Charts load third-party scripts and popups.
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://*.paypal.com', 'https://*.paypalobjects.com',
          'https://*.googleapis.com', 'https://*.gstatic.com', 'https://*.google.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https:'],
        imgSrc: ["'self'", 'https:', 'http:', 'data:', 'blob:'],
        fontSrc: ["'self'", 'https:', 'data:'],
        connectSrc: ["'self'", 'https:', 'wss:', 'ws:'],
        frameSrc: ["'self'", 'https://*.paypal.com', 'https://*.google.com', 'https://*.stripe.com'],
        workerSrc: ["'self'", 'blob:'],
        baseUri: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'self'"],
        formAction: ["'self'", 'https://*.paypal.com', 'https://*.stripe.com'],
      },
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    strictTransportSecurity: process.env.NODE_ENV === 'production' ? undefined : false,
  }));
  app.use(compression());
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    const start = Date.now();
    res.on('finish', () => {
      if (res.statusCode < 400) return;
      // No query strings, headers, account IDs, request bodies or exception messages.
      const event = {
        time: new Date(), level: res.statusCode >= 500 ? 'error' : 'warn',
        requestId: req.requestId, method: req.method, status: res.statusCode,
        resource: /^\/api\/(orders|products|users|uploads|lists|shopping|config)\b/.exec(req.originalUrl)?.[1] || 'other',
        type: res.locals.errorType || 'http', durationMs: Date.now() - start,
      };
      console.error(JSON.stringify(event));
    });
    next();
  });
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', limit(600));
  app.post('/api/users/signin', limit(15, 15 * 60000, true));
  app.post('/api/users/register', limit(12, 15 * 60000));
  app.post('/api/uploads', limit(30));
  app.post('/api/orders/:id/payment-session', limit(20));
}

export function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  res.locals.errorType = error.name;
  let status = 500;
  let message = 'Something went wrong. Please try again.';
  if (error.code === 11000) {
    status = 409;
    message = 'This record already exists.';
  } else if (error.name === 'VersionError') {
    status = 409;
    message = 'This record changed. Reload and try again.';
  } else if (error.name === 'CastError' || error.name === 'ValidationError') {
    status = 400;
    message = 'Check the submitted values.';
  } else if (error.name === 'MulterError') {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = 'Upload one image up to 8 MB.';
  } else if (error.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON.';
  } else if (error.status && error.status >= 400 && error.status <= 599) {
    status = error.status;
    if (error.expose && !error.type) message = error.message;
    else if (status === 413) message = 'Request too large.';
    else if (status === 404) message = 'File not found.';
  }
  res.status(status).send({ message, requestId: req.requestId });
}
