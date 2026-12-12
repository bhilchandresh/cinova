import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import roomRoutes from './routes/roomRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import { registerSocketHandlers } from './socket/socketHandler.js';
import { startRetentionScheduler } from './services/retentionService.js';

const app = express();
const server = http.createServer(app);

// Middleware
app.use(
  cors({
    origin: env.clientUrl ? [env.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'] : '*',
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

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api', videoRoutes);
app.use('/api/history', historyRoutes);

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
    startRetentionScheduler();

    server.listen(env.port, () => {
      console.log(`CineCrew server running on port ${env.port}`);
    });
  } catch (error) {
    console.error('Failed to start CineCrew server:', error.message);
    process.exit(1);
  }
};

startServer();
