import db from '../config/db.js';
import { getAcceptedBuddyIds } from './buddyService.js';

/**
 * Accurate multi-device presence tracker.
 * Maps userId -> Map<socketId, { lastHeartbeat: number, tokenExpMs: number | null }>
 */
const activeUserSockets = new Map();
const lastDbTouchByUser = new Map();

const HEARTBEAT_TTL_MS = 75 * 1000; // Consider socket stale if no heartbeat for 75s
const SWEEP_INTERVAL_MS = 20 * 1000;
const DB_TOUCH_THROTTLE_MS = 45 * 1000;

let sweepTimer = null;

const persistLastSeen = async (userId, { force = false } = {}) => {
  const uid = Number(userId);
  const now = Date.now();
  const prev = lastDbTouchByUser.get(uid) || 0;
  if (!force && now - prev < DB_TOUCH_THROTTLE_MS) return;
  lastDbTouchByUser.set(uid, now);
  try {
    await db.query(`UPDATE users SET last_seen_at = NOW() WHERE id = ?`, [uid]);
  } catch (err) {
    console.error('[Presence] Failed to update last_seen_at:', err.message);
  }
};

const emitPresenceToBuddies = async (io, userId, isOnline, lastSeenAt = null) => {
  if (!io) return;
  try {
    const buddyIds = await getAcceptedBuddyIds(userId);
    const payload = {
      userId: Number(userId),
      isOnline: Boolean(isOnline),
      lastSeenAt: lastSeenAt || new Date().toISOString(),
    };
    for (const buddyId of buddyIds) {
      io.to(`user:${buddyId}`).emit('buddy:presence_updated', payload);
    }
    // Also notify the user's own other tabs/devices
    io.to(`user:${Number(userId)}`).emit('presence:self', payload);
  } catch {
    // Non-blocking
  }
};

const pruneStaleForUser = (userId, now = Date.now()) => {
  const uid = Number(userId);
  const socketMap = activeUserSockets.get(uid);
  if (!socketMap) return 0;

  for (const [sid, meta] of socketMap.entries()) {
    const expiredToken = meta.tokenExpMs && now >= meta.tokenExpMs;
    const staleHeartbeat = now - meta.lastHeartbeat > HEARTBEAT_TTL_MS;
    if (expiredToken || staleHeartbeat) {
      socketMap.delete(sid);
    }
  }

  if (socketMap.size === 0) {
    activeUserSockets.delete(uid);
    return 0;
  }
  return socketMap.size;
};

export const isUserTrulyOnline = (io, userId) => {
  const uid = Number(userId);
  const count = pruneStaleForUser(uid);
  if (count > 0) return true;
  if (!io) return false;
  // Secondary check if socket exists in adapter and was not explicitly expired
  return false;
};

export const getUserSocketCount = (userId) => pruneStaleForUser(Number(userId));

export const registerUserSocket = async (io, userId, socketId, tokenExpMs = null) => {
  const uid = Number(userId);
  const now = Date.now();
  const prevCount = pruneStaleForUser(uid, now);

  let socketMap = activeUserSockets.get(uid);
  if (!socketMap) {
    socketMap = new Map();
    activeUserSockets.set(uid, socketMap);
  }
  socketMap.set(socketId, {
    lastHeartbeat: now,
    tokenExpMs: tokenExpMs ? Number(tokenExpMs) : null,
  });

  await persistLastSeen(uid, { force: prevCount === 0 });

  if (prevCount === 0) {
    await emitPresenceToBuddies(io, uid, true, new Date(now).toISOString());
  }
};

export const recordUserHeartbeat = async (io, userId, socketId, tokenExpMs = null) => {
  const uid = Number(userId);
  const now = Date.now();

  if (tokenExpMs && now >= Number(tokenExpMs)) {
    await unregisterUserSocket(io, uid, socketId);
    return { alive: false, expired: true };
  }

  const prevCount = pruneStaleForUser(uid, now);
  let socketMap = activeUserSockets.get(uid);
  if (!socketMap) {
    socketMap = new Map();
    activeUserSockets.set(uid, socketMap);
  }
  socketMap.set(socketId, {
    lastHeartbeat: now,
    tokenExpMs: tokenExpMs ? Number(tokenExpMs) : null,
  });

  await persistLastSeen(uid, { force: false });

  if (prevCount === 0) {
    await emitPresenceToBuddies(io, uid, true, new Date(now).toISOString());
  }
  return { alive: true, expired: false };
};

export const unregisterUserSocket = async (io, userId, socketId) => {
  const uid = Number(userId);
  const socketMap = activeUserSockets.get(uid);
  if (socketMap) {
    socketMap.delete(socketId);
    if (socketMap.size === 0) {
      activeUserSockets.delete(uid);
    }
  }

  const remaining = pruneStaleForUser(uid);
  if (remaining === 0) {
    const seenAt = new Date().toISOString();
    await persistLastSeen(uid, { force: true });
    await emitPresenceToBuddies(io, uid, false, seenAt);
    return { remaining: 0, wentOffline: true, lastSeenAt: seenAt };
  }
  return { remaining, wentOffline: false, lastSeenAt: null };
};

export const forceDisconnectUserPresence = async (io, userId) => {
  const uid = Number(userId);
  activeUserSockets.delete(uid);
  const seenAt = new Date().toISOString();
  await persistLastSeen(uid, { force: true });
  await emitPresenceToBuddies(io, uid, false, seenAt);
};

export const startPresenceSweep = (io) => {
  if (sweepTimer) {
    clearInterval(sweepTimer);
  }
  sweepTimer = setInterval(async () => {
    const now = Date.now();
    const userIds = Array.from(activeUserSockets.keys());
    for (const uid of userIds) {
      const socketMap = activeUserSockets.get(uid);
      if (!socketMap) continue;
      let hadStale = false;
      for (const [sid, meta] of socketMap.entries()) {
        const expiredToken = meta.tokenExpMs && now >= meta.tokenExpMs;
        const staleHeartbeat = now - meta.lastHeartbeat > HEARTBEAT_TTL_MS;
        if (expiredToken || staleHeartbeat) {
          socketMap.delete(sid);
          hadStale = true;
          if (expiredToken && io) {
            const sock = io.sockets.sockets.get(sid);
            if (sock) {
              sock.emit('auth:session_expired', { message: 'Your session has expired. Please log in again.' });
              sock.disconnect(true);
            }
          }
        }
      }
      if (hadStale && socketMap.size === 0) {
        activeUserSockets.delete(uid);
        const seenAt = new Date(now).toISOString();
        await persistLastSeen(uid, { force: true });
        await emitPresenceToBuddies(io, uid, false, seenAt);
      }
    }
  }, SWEEP_INTERVAL_MS);

  return sweepTimer;
};
