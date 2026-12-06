import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { checkDatabaseConnection } from './config/db.js';
import authRoutes from './routes/auth.routes.js';
import categoriesRoutes from './routes/categories.routes.js';
import productsRoutes from './routes/products.routes.js';
import cartRoutes from './routes/cart.routes.js';
import addressesRoutes from './routes/addresses.routes.js';
import ordersRoutes from './routes/orders.routes.js';
import paymentsRoutes from './routes/payments.routes.js';
import adminRoutes from './routes/admin.routes.js';
import aiRoutes from './routes/ai.routes.js';
import { createRateLimiter } from './middleware/rateLimit.js';
import { errorHandler, HttpError, notFoundHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new HttpError(403, 'CORS origin is not allowed.'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  const authRateLimiter = createRateLimiter({
    name: 'auth',
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  });

  const trackRateLimiter = createRateLimiter({
    name: 'track',
    windowMs: 5 * 60 * 1000,
    max: 30,
    message: 'Too many order lookup requests. Please wait a moment.',
  });

  // Serve product photos and admin uploads
  app.use('/images', express.static(path.resolve(__dirname, '../public/images')));

  app.get('/api/health', async (_req, res) => {
    try {
      await checkDatabaseConnection();
      res.json({ ok: true, database: 'connected', service: 'maati-ka-api' });
    } catch (error) {
      res.status(503).json({ ok: false, database: 'disconnected', error: error.message });
    }
  });

  app.use('/api/auth/login', authRateLimiter);
  app.use('/api/auth/admin-login', authRateLimiter);
  app.use('/api/auth/signup', authRateLimiter);
  app.use('/api/orders/track', trackRateLimiter);

  app.use('/api/auth', authRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/products', productsRoutes);
  app.use('/api/cart', cartRoutes);
  app.use('/api/addresses', addressesRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/ai', aiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
