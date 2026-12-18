import jwt from 'jsonwebtoken';
import db from '../config/db.js';
import { env } from '../config/env.js';

export const extractTokenFromRequest = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query?.token && typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  return null;
};

export const verifyUserFromToken = async (token) => {
  if (!token) return null;
  const decoded = jwt.verify(token, env.jwtSecret);
  const [rows] = await db.query(
    'SELECT id, name, username, email, avatar, bio, is_active, last_seen_at, created_at FROM users WHERE id = ? LIMIT 1',
    [decoded.id]
  );
  const user = rows[0];
  if (!user || !user.is_active) {
    return null;
  }
  return {
    ...user,
    tokenExpMs: decoded.exp ? decoded.exp * 1000 : null,
  };
};

export const protect = async (req, res, next) => {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const user = await verifyUserFromToken(token);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token.',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Authentication failed: ' + (error.message || 'Invalid token'),
    });
  }
};

export const optionalAuth = async (req, _res, next) => {
  try {
    const token = extractTokenFromRequest(req);
    if (token) {
      req.user = await verifyUserFromToken(token);
    }
  } catch {
    req.user = null;
  }
  return next();
};

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      return next(new Error('Authentication required'));
    }

    const user = await verifyUserFromToken(token);
    if (!user) {
      return next(new Error('Invalid or inactive user'));
    }

    socket.user = user;
    socket.data.tokenExpMs = user.tokenExpMs || null;
    return next();
  } catch (err) {
    return next(new Error('Authentication failed'));
  }
};
