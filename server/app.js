import express from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import { authRoutes, httpError } from './auth.js';
import { operationsRoutes } from './operations.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

export function createApp(config, logger = console) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet({
    strictTransportSecurity: config.production,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.production ? [] : null,
      },
    },
  }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'Available', mode: 'DEMO' }));
  app.use('/api', (req, _res, next) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (req.get('origin') !== config.origin) throw httpError(403, 'The request origin is not allowed.');
      if (!req.is('application/json')) throw httpError(415, 'Use application/json.');
    }
    next();
  });
  app.use('/api', express.json({ limit: '8kb' }), authRoutes(config), operationsRoutes(config.telemetry));
  app.use('/api', (_req, _res, next) => next(httpError(404, 'API route not found.')));
  app.use(express.static(dist, { index: false, dotfiles: 'ignore' }));
  app.get('/{*page}', (req, res, next) => {
    if (!req.accepts('html') || path.extname(req.path)) return next();
    res.sendFile(path.join(dist, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } });
  });
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof z.ZodError) {
      return res.status(422).json({ error: 'One or more fields are invalid.', fields: error.issues.map(({ path }) => path.join('.')) });
    }
    if (error.status >= 400 && error.status < 500) {
      const message = error.type === 'entity.parse.failed' ? 'Malformed JSON.' : error.message;
      return res.status(error.status).json({ error: message });
    }
    if (error.status === 503) return res.status(503).json({ error: error.message });
    logger.error('Request failed', error.name);
    res.status(500).json({ error: 'The server could not complete the request.' });
  });
  return app;
}
