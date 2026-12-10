import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { database } from './config/database.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import analyticsRoutes from './routes/analytics.js';
import applicationRoutes from './routes/applications.js';
import authRoutes from './routes/auth.js';
import documentRoutes from './routes/documents.js';
import programRoutes from './routes/programs.js';
import reviewRoutes from './routes/review.js';
import { AppError } from './utils/app-error.js';
import { asyncHandler } from './utils/async-handler.js';

const app = express();
const configuredOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
const developmentOrigins = env.NODE_ENV === 'development'
  ? ['http://localhost:5173', 'http://127.0.0.1:5173']
  : [];
const allowedOrigins = [...new Set([...configuredOrigins, ...developmentOrigins])];

function isSameOrigin(origin: string, requestHost: string | undefined): boolean {
  if (!requestHost) return false;
  try {
    return new URL(origin).host === requestHost;
  } catch {
    return false;
  }
}

app.disable('x-powered-by');
app.use(helmet());
app.use((request, response, next) => cors({
  origin: (origin, callback) => {
    if (
      !origin ||
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin) ||
      isSameOrigin(origin, request.get('host'))
    ) {
      callback(null, true);
      return;
    }
    callback(new AppError(403, 'This origin is not allowed by CORS.', 'CORS_ORIGIN_DENIED'));
  },
  credentials: true
})(request, response, next));
app.use(express.json({ limit: '1mb' }));

app.get('/health', asyncHandler(async (_request, response) => {
  await database.query('SELECT 1');
  response.json({ status: 'ok' });
}));

app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false
}), authRoutes);
app.use('/api/programs', programRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/review', reviewRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
