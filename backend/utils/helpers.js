import crypto from 'crypto';
import fs from 'fs/promises';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateRoomCode = (length = 8) => {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
};

export const generateInviteToken = () => crypto.randomBytes(16).toString('hex');

export const signAuthToken = (user) =>
  jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

export const safeDeleteFile = async (filePath) => {
  if (!filePath) return false;
  try {
    await fs.unlink(filePath);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return false;
    }
    throw err;
  }
};

export const fileExists = async (filePath) => {
  if (!filePath) return false;
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

export const formatUserPublic = (user) => ({
  id: user.id,
  name: user.name,
  username: user.username || null,
  email: user.email,
  avatar: user.avatar || null,
  bio: user.bio || null,
  is_active: user.is_active !== undefined ? Boolean(user.is_active) : true,
  last_seen_at: user.last_seen_at || null,
  created_at: user.created_at,
});
