import db from '../config/db.js';

export const getRoomById = async (roomId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT r.*, u.name AS creator_name, u.avatar AS creator_avatar
     FROM rooms r
     JOIN users u ON u.id = r.creator_id
     WHERE r.id = ?
     LIMIT 1`,
    [roomId]
  );
  return rows[0] || null;
};

export const getRoomMember = async (roomId, userId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT * FROM room_members WHERE room_id = ? AND user_id = ? LIMIT 1`,
    [roomId, userId]
  );
  return rows[0] || null;
};

export const getActiveMemberCount = async (roomId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS count FROM room_members WHERE room_id = ? AND status = 'active'`,
    [roomId]
  );
  return Number(rows[0]?.count || 0);
};

export const getRoomMembersWithStatus = async (roomId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT
       rm.id AS room_member_id,
       rm.room_id,
       rm.user_id,
       rm.role,
       rm.status,
       rm.joined_at,
       u.name,
       u.email,
       u.avatar,
       CASE
         WHEN EXISTS (
           SELECT 1
           FROM room_member_connections rmc
           WHERE rmc.room_member_id = rm.id
             AND rmc.connection_status = 'connected'
         ) THEN 1
         ELSE 0
       END AS is_connected
     FROM room_members rm
     JOIN users u ON u.id = rm.user_id
     WHERE rm.room_id = ? AND rm.status = 'active'
     ORDER BY (rm.role = 'host') DESC, rm.joined_at ASC`,
    [roomId]
  );

  return rows.map((r) => ({
    ...r,
    is_connected: Boolean(r.is_connected),
  }));
};

export const getPendingRejoinRequests = async (roomId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT
       rr.id,
       rr.room_id,
       rr.user_id,
       rr.status,
       rr.requested_at,
       u.name,
       u.email,
       u.avatar
     FROM room_member_rejoin_requests rr
     JOIN users u ON u.id = rr.user_id
     WHERE rr.room_id = ? AND rr.status = 'pending'
     ORDER BY rr.requested_at ASC`,
    [roomId]
  );
  return rows;
};

export const addSystemMessage = async (roomId, message, conn = db) => {
  const [result] = await conn.query(
    `INSERT INTO chat_messages (room_id, sender_id, message, message_type)
     VALUES (?, NULL, ?, 'system')`,
    [roomId, message]
  );
  const [rows] = await conn.query(
    `SELECT id, room_id, sender_id, message, message_type, created_at
     FROM chat_messages WHERE id = ?`,
    [result.insertId]
  );
  return rows[0];
};

export const getChatMessages = async (roomId, limit = 100, conn = db) => {
  const [rows] = await conn.query(
    `SELECT
       cm.id,
       cm.room_id,
       cm.sender_id,
       cm.message,
       cm.message_type,
       cm.created_at,
       u.name AS sender_name,
       u.avatar AS sender_avatar
     FROM chat_messages cm
     LEFT JOIN users u ON u.id = cm.sender_id
     WHERE cm.room_id = ?
     ORDER BY cm.created_at DESC, cm.id DESC
     LIMIT ?`,
    [roomId, limit]
  );
  return rows.reverse();
};

export const getRoomVideos = async (roomId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT
       v.id,
       v.room_id,
       v.uploaded_by,
       v.title,
       v.original_filename,
       v.mime_type,
       v.extension,
       v.file_size,
       v.duration_seconds,
       v.status,
       v.uploaded_at,
       u.name AS uploader_name
     FROM videos v
     JOIN users u ON u.id = v.uploaded_by
     WHERE v.room_id = ? AND v.status = 'available'
     ORDER BY v.uploaded_at DESC`,
    [roomId]
  );
  return rows;
};

export const getPlaybackState = async (roomId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT
       ps.*,
       UNIX_TIMESTAMP(ps.updated_at) * 1000 AS updated_at_ms
     FROM playback_states ps
     WHERE ps.room_id = ?
     LIMIT 1`,
    [roomId]
  );

  const state = rows[0];
  if (!state) return null;

  const basePos = Number(state.position_seconds || 0);
  const isPlaying = Boolean(state.is_playing);
  const updatedAtMs = Number(state.updated_at_ms || Date.now());
  const nowMs = Date.now();
  const elapsedSec = isPlaying ? Math.max(0, (nowMs - updatedAtMs) / 1000) : 0;

  return {
    room_id: state.room_id,
    video_id: state.video_id,
    source_type: state.source_type || 'uploaded',
    platform_id: state.platform_id || null,
    platform_name: state.platform_name || null,
    external_url: state.external_url || null,
    external_video_id: state.external_video_id || null,
    external_title: state.external_title || null,
    embed_supported: Boolean(state.embed_supported),
    is_playing: isPlaying,
    position_seconds: basePos,
    computed_position_seconds: Number((basePos + elapsedSec).toFixed(2)),
    updated_by: state.updated_by,
    version: Number(state.version),
    updated_at: state.updated_at,
    server_timestamp: nowMs,
  };
};

export const getPlaybackReadiness = async (roomId, videoId, conn = db) => {
  if (!videoId) return [];
  const [rows] = await conn.query(
    `SELECT
       rm.id AS room_member_id,
       rm.user_id,
       rm.role,
       u.name,
       u.avatar,
       COALESCE(pr.is_ready, FALSE) AS is_ready,
       pr.ready_at
     FROM room_members rm
     JOIN users u ON u.id = rm.user_id
     LEFT JOIN playback_readiness pr
       ON pr.room_member_id = rm.id AND pr.video_id = ?
     WHERE rm.room_id = ? AND rm.status = 'active'
     ORDER BY (rm.role = 'host') DESC, rm.joined_at ASC`,
    [videoId, roomId]
  );
  return rows.map((r) => ({
    ...r,
    is_ready: Boolean(r.is_ready),
  }));
};

export const getFullRoomPayload = async (roomId, userId, conn = db) => {
  const room = await getRoomById(roomId, conn);
  if (!room) return null;

  const [members, videos, playbackState, chatMessages] = await Promise.all([
    getRoomMembersWithStatus(roomId, conn),
    getRoomVideos(roomId, conn),
    getPlaybackState(roomId, conn),
    getChatMessages(roomId, 100, conn),
  ]);

  const readiness = playbackState?.video_id
    ? await getPlaybackReadiness(roomId, playbackState.video_id, conn)
    : [];

  const isCreator = Number(room.creator_id) === Number(userId);
  const rejoinRequests = isCreator ? await getPendingRejoinRequests(roomId, conn) : [];

  return {
    room,
    members,
    videos,
    playbackState,
    readiness,
    chatMessages,
    rejoinRequests,
    isCreator,
  };
};
