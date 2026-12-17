import db from '../config/db.js';
import { env } from '../config/env.js';
import { safeDeleteFile } from '../utils/helpers.js';

/**
 * Runs lifecycle maintenance:
 * 1. Expires active rooms that have remained empty past empty_expires_at,
 *    starting their 7-day video retention period.
 * 2. Deletes physical video files whose room retention_expires_at has passed,
 *    marking videos.status = 'deleted' while preserving watch_history records.
 */
export const runRetentionSweep = async () => {
  const summary = {
    expiredRooms: 0,
    deletedVideos: 0,
    errors: [],
  };

  try {
    // 1. Expire empty active rooms whose empty_expires_at has passed
    const [expireResult] = await db.query(
      `UPDATE rooms
       SET status = 'expired',
           closed_at = COALESCE(closed_at, NOW()),
           retention_expires_at = COALESCE(
             retention_expires_at,
             DATE_ADD(NOW(), INTERVAL ? DAY)
           )
       WHERE status = 'active'
         AND empty_expires_at IS NOT NULL
         AND empty_expires_at <= NOW()`,
      [env.retentionDays]
    );
    summary.expiredRooms = expireResult.affectedRows || 0;

    if (summary.expiredRooms > 0) {
      await db.query(
        `UPDATE room_invites ri
         JOIN rooms r ON r.id = ri.room_id
         SET ri.status = 'expired', ri.responded_at = NOW()
         WHERE ri.status = 'pending' AND r.status != 'active'`
      );
    }

    // 2. Find videos in closed/expired rooms whose 7-day retention period has expired
    const [expiredVideos] = await db.query(
      `SELECT v.id, v.file_path, v.stored_filename
       FROM videos v
       JOIN rooms r ON r.id = v.room_id
       WHERE v.status = 'available'
         AND r.status IN ('closed', 'expired')
         AND r.retention_expires_at IS NOT NULL
         AND r.retention_expires_at <= NOW()`
    );

    for (const video of expiredVideos) {
      try {
        await safeDeleteFile(video.file_path);

        // Update video status to 'deleted'; watch_history records stay intact!
        await db.query(
          `UPDATE videos
           SET status = 'deleted',
               deleted_at = NOW(),
               file_path = NULL
           WHERE id = ?`,
          [video.id]
        );

        // Remove from Continue Watching (watch_progress) since file is no longer available
        // while preserving watch_history records per PRD 6.9
        await db.query(
          `DELETE FROM watch_progress WHERE video_id = ?`,
          [video.id]
        );

        summary.deletedVideos += 1;
      } catch (err) {
        summary.errors.push(`Video ${video.id}: ${err.message}`);
      }
    }
  } catch (err) {
    summary.errors.push(err.message);
    console.error('[Retention] Sweep error:', err.message);
  }

  if (summary.expiredRooms > 0 || summary.deletedVideos > 0) {
    console.log(
      `[Retention] Sweep complete: ${summary.expiredRooms} rooms expired, ${summary.deletedVideos} videos deleted.`
    );
  }

  return summary;
};

let intervalHandle = null;

export const startRetentionScheduler = (intervalMs = 5 * 60 * 1000) => {
  // Run immediately at startup
  runRetentionSweep().catch(() => {});

  if (intervalHandle) {
    clearInterval(intervalHandle);
  }
  intervalHandle = setInterval(() => {
    runRetentionSweep().catch(() => {});
  }, intervalMs);

  return intervalHandle;
};
