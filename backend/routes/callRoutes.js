import express from 'express';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

const buildIceServers = () => {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrl = process.env.TURN_URL || process.env.VITE_TURN_URL;
  if (turnUrl) {
    const urls = String(turnUrl)
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
    if (urls.length > 0) {
      servers.push({
        urls: urls.length === 1 ? urls[0] : urls,
        username: process.env.TURN_USERNAME || process.env.VITE_TURN_USERNAME || undefined,
        credential: process.env.TURN_CREDENTIAL || process.env.VITE_TURN_CREDENTIAL || undefined,
      });
    }
  }

  return servers;
};

router.get('/ice-servers', protect, (_req, res) => {
  res.json({
    success: true,
    iceServers: buildIceServers(),
    hasTurn: Boolean(process.env.TURN_URL || process.env.VITE_TURN_URL),
  });
});

export default router;
