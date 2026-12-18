import express from 'express';
import http from 'http';
import path from 'path';
import cors from 'cors';
import { Server } from 'socket.io';
import db, { connectDB } from './config/db.js';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import buddyRoutes from './routes/buddyRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import callRoutes from './routes/callRoutes.js';
import { registerSocketHandlers } from './socket/socketHandler.js';
import { startRetentionScheduler } from './services/retentionService.js';
import { ensureBuddySchema } from './services/buddyService.js';
import { ensurePlatformSchema } from './services/platformService.js';
import { ensureUpgradeSchema } from './services/schemaService.js';
import { startPresenceSweep } from './services/presenceService.js';

const app = express();
const server = http.createServer(app);

const normalizeOrigin = (url) => url.trim().replace(/\/+$/, '');

const configuredOrigins = String(env.clientUrl || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const allowAllOrigins = configuredOrigins.includes('*');
const allowedOrigins = new Set([
  ...configuredOrigins,
  'https://cinova-eight.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
const vercelPreviewPattern = /^https:\/\/cinova(-[a-z0-9-]+)?\.vercel\.app$/i;

const isLocalOrLanOrigin = (origin) => {
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '[::1]' ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
    );
  } catch {
    return false;
  }
};

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  return (
    allowedOrigins.has(normalized) ||
    vercelPreviewPattern.test(normalized) ||
    isLocalOrLanOrigin(normalized)
  );
};

// Middleware
app.use(
  cors({
    origin: allowAllOrigins
      ? true
      : (origin, callback) => callback(null, isAllowedOrigin(origin)),
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Socket.IO configuration
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  },
});

app.set('io', io);
registerSocketHandlers(io);

// Basic API route
app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Welcome to CineCrew API',
  });
});

// Health check route
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    message: 'CineCrew backend is running',
    timestamp: new Date().toISOString(),
  });
});

// Static uploads (avatars)
const avatarsDir = path.resolve(path.dirname(env.uploadDir), 'avatars');
app.use('/uploads/avatars', express.static(avatarsDir));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api', videoRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/buddies', buddyRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/calls', callRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

const startServer = async () => {
  try {
    await connectDB();
    await ensureBuddySchema();
    await ensurePlatformSchema();
    await ensureUpgradeSchema();
    // Mark leftover socket connections from previous server runs as disconnected
    await db
      .query(
        `UPDATE room_member_connections
         SET connection_status = 'disconnected', disconnected_at = NOW()
         WHERE connection_status = 'connected'`
      )
      .catch(() => {});
    startRetentionScheduler();
    startPresenceSweep(io);

    server.listen(env.port, () => {
      console.log(`CineCrew server running on port ${env.port}`);
    });
  } catch (error) {
    console.error('Failed to start CineCrew server:', error.message);
    process.exit(1);
  }
};

startServer();
