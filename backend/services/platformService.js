import db from '../config/db.js';
import { addSystemMessage, getPlaybackState } from './roomService.js';

const PLAYBACK_PLATFORM_COLUMNS = [
  {
    name: 'source_type',
    ddl: `ALTER TABLE playback_states ADD COLUMN source_type ENUM('uploaded', 'external') NOT NULL DEFAULT 'uploaded' AFTER video_id`,
  },
  {
    name: 'platform_id',
    ddl: `ALTER TABLE playback_states ADD COLUMN platform_id VARCHAR(32) DEFAULT NULL AFTER source_type`,
  },
  {
    name: 'platform_name',
    ddl: `ALTER TABLE playback_states ADD COLUMN platform_name VARCHAR(64) DEFAULT NULL AFTER platform_id`,
  },
  {
    name: 'external_url',
    ddl: `ALTER TABLE playback_states ADD COLUMN external_url VARCHAR(1000) DEFAULT NULL AFTER platform_name`,
  },
  {
    name: 'external_video_id',
    ddl: `ALTER TABLE playback_states ADD COLUMN external_video_id VARCHAR(120) DEFAULT NULL AFTER external_url`,
  },
  {
    name: 'external_title',
    ddl: `ALTER TABLE playback_states ADD COLUMN external_title VARCHAR(255) DEFAULT NULL AFTER external_video_id`,
  },
  {
    name: 'embed_supported',
    ddl: `ALTER TABLE playback_states ADD COLUMN embed_supported BOOLEAN NOT NULL DEFAULT FALSE AFTER external_title`,
  },
];

export const ensurePlatformSchema = async () => {
  const [cols] = await db.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'playback_states'`
  );
  const existing = new Set(cols.map((c) => c.COLUMN_NAME));

  for (const col of PLAYBACK_PLATFORM_COLUMNS) {
    if (!existing.has(col.name)) {
      await db.query(col.ddl);
    }
  }
};

export const setRoomPlatformStream = async ({
  roomId,
  userId,
  userName,
  platform,
  normalizedUrl,
  externalVideoId = null,
  title = '',
}) => {
  const cleanTitle = String(title || '').trim().slice(0, 255) || null;

  await db.query(
    `UPDATE playback_states
     SET video_id = NULL,
         source_type = 'external',
         platform_id = ?,
         platform_name = ?,
         external_url = ?,
         external_video_id = ?,
         external_title = ?,
         embed_supported = ?,
         is_playing = FALSE,
         position_seconds = 0,
         updated_by = ?,
         version = version + 1
     WHERE room_id = ?`,
    [
      platform.id,
      platform.name,
      normalizedUrl,
      externalVideoId,
      cleanTitle,
      Boolean(platform.embedSupported),
      userId,
      roomId,
    ]
  );

  const label = cleanTitle ? `"${cleanTitle}" on ${platform.name}` : `${platform.name} link`;
  const [playbackState, systemMsg] = await Promise.all([
    getPlaybackState(roomId),
    addSystemMessage(roomId, `${userName} shared ${label}.`),
  ]);

  return { playbackState, systemMsg };
};
