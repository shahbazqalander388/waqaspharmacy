import 'dotenv/config';
import dns from 'node:dns';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import reviewsRouter from './routes/reviews.js';
import adminRouter from './routes/admin.js';

const app = express();

const PORT = process.env.PORT || 5000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/waqas_pharmacy';

let connectionPromise = null;

function configureDnsForAtlasSrv(uri) {
  if (!uri.startsWith('mongodb+srv://')) return;
  const currentServers = dns.getServers();
  const onlyLoopback =
    currentServers.length === 0 ||
    currentServers.every((addr) => addr === '127.0.0.1' || addr === '::1');
  if (onlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

function resolveDatabaseName(uri) {
  try {
    const pathname = new URL(uri).pathname;
    return pathname && pathname !== '/' ? undefined : 'waqas_pharmacy';
  } catch {
    return undefined;
  }
}

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (process.env.VERCEL === '1' && !process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not configured.');
  }

  if (!connectionPromise) {
    configureDnsForAtlasSrv(MONGODB_URI);
    const fallbackDbName = resolveDatabaseName(MONGODB_URI);
    connectionPromise = mongoose
      .connect(MONGODB_URI, {
        ...(fallbackDbName ? { dbName: fallbackDbName } : {}),
        serverSelectionTimeoutMS: 10000,
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
}

function buildCorsOptions() {
  const configuredOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (configuredOrigins.length === 0 || configuredOrigins.includes('*')) {
    return { origin: true };
  }

  const allowedSet = new Set(configuredOrigins);
  if (process.env.NODE_ENV !== 'production') {
    allowedSet.add('http://localhost:5173');
    allowedSet.add('http://127.0.0.1:5173');
    allowedSet.add('http://localhost:4173');
  }

  return {
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedSet.has(normalized)) {
        return callback(null, true);
      }
      const corsError = new Error('Origin not allowed by CORS policy.');
      corsError.status = 403;
      return callback(corsError);
    },
  };
}

app.use(helmet());
app.use(cors(buildCorsOptions()));
app.use((req, _res, next) => {
  if (req.body && typeof req.body === 'object' && !req._body) {
    req._body = true;
  }
  next();
});
app.use(express.json({ limit: '16kb' }));

async function ensureDatabaseMiddleware(_req, res, next) {
  try {
    await connectDatabase();
    return next();
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    return res.status(503).json({
      message: 'Reviews service is temporarily unavailable. Please try again shortly.',
    });
  }
}

app.get('/api/health', async (_req, res) => {
  try {
    await connectDatabase();
    return res.status(200).json({
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    });
  } catch (error) {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected',
      message: error.message,
    });
  }
});

app.use('/api/reviews', ensureDatabaseMiddleware, reviewsRouter);
app.use('/api/admin/reviews', ensureDatabaseMiddleware);
app.use('/api/admin', adminRouter);

app.use((_req, res) => {
  res.status(404).json({ message: 'API route not found.' });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON request body.' });
  }

  const statusCode = err?.status || 500;
  if (statusCode >= 500) {
    console.error('Server error:', err);
  }

  return res.status(statusCode).json({
    message:
      statusCode >= 500 && process.env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : err?.message || 'An unexpected server error occurred.',
  });
});

if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`Waqas Pharmacy reviews server running on port ${PORT}`);
  });

  connectDatabase()
    .then(() => {
      console.log('Connected to MongoDB');
    })
    .catch((error) => {
      console.error('Failed to connect to MongoDB on startup:', error.message);
    });
}

export default app;
