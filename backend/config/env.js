import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(backendRoot, '.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'cinecrew_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  uploadDir: path.resolve(backendRoot, process.env.UPLOAD_DIR || 'uploads/videos'),
  maxVideoSizeBytes: (Number(process.env.MAX_VIDEO_SIZE_MB) || 2048) * 1024 * 1024,
  retentionDays: Number(process.env.RETENTION_DAYS) || 7,
  emptyRoomExpiryHours: Number(process.env.EMPTY_ROOM_EXPIRY_HOURS) || 24,
};

export const ALLOWED_VIDEO_EXTENSIONS = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.mkv',
  '.m4v',
  '.ogv',
  '.ogg',
]);

export const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/x-m4v',
  'video/ogg',
  'application/octet-stream', // fallback when browser sends generic mime for .mkv/.mov
]);
