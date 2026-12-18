import db from '../config/db.js';

const formatNotificationRow = (row) => {
  let metadata = null;
  if (row.metadata_json) {
    try {
      metadata = JSON.parse(row.metadata_json);
    } catch {
      metadata = null;
    }
  }
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    type: row.type,
    title: row.title,
    message: row.message,
    link: row.link || null,
    room_id: row.room_id ? Number(row.room_id) : null,
    actor_id: row.actor_id ? Number(row.actor_id) : null,
    actor_name: row.actor_name || null,
    actor_avatar: row.actor_avatar || null,
    entity_id: row.entity_id ? Number(row.entity_id) : null,
    metadata,
    is_read: Boolean(row.is_read),
    read_at: row.read_at || null,
    created_at: row.created_at,
  };
};

export const createNotification = async (
  {
    userId,
    type,
    title,
    message,
    link = null,
    roomId = null,
    actorId = null,
    entityId = null,
    metadata = null,
  },
  { io = null, conn = db } = {}
) => {
  const uid = Number(userId);
  if (!uid || !type || !title || !message) return null;

  try {
    const metaStr = metadata ? JSON.stringify(metadata) : null;
    const [result] = await conn.query(
      `INSERT INTO notifications (
         user_id, type, title, message, link, room_id, actor_id, entity_id, metadata_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uid,
        String(type).slice(0, 50),
        String(title).slice(0, 150),
        String(message).slice(0, 500),
        link ? String(link).slice(0, 300) : null,
        roomId ? Number(roomId) : null,
        actorId ? Number(actorId) : null,
        entityId ? Number(entityId) : null,
        metaStr,
      ]
    );

    const [rows] = await conn.query(
      `SELECT n.*, u.name AS actor_name, u.avatar AS actor_avatar
       FROM notifications n
       LEFT JOIN users u ON u.id = n.actor_id
       WHERE n.id = ?
       LIMIT 1`,
      [result.insertId]
    );

    const notification = rows[0] ? formatNotificationRow(rows[0]) : null;
    if (notification && io) {
      io.to(`user:${uid}`).emit('notification:new', notification);
      const unreadCount = await getUnreadNotificationCount(uid, conn);
      io.to(`user:${uid}`).emit('notification:unread_count', { unreadCount });
    }

    return notification;
  } catch (err) {
    console.error('[Notifications] Create error:', err.message);
    return null;
  }
};

export const createNotificationsForUsers = async (userIds, payload, options = {}) => {
  const uniqueIds = [...new Set((userIds || []).map((id) => Number(id)).filter((id) => id > 0))];
  const results = [];
  for (const uid of uniqueIds) {
    const created = await createNotification({ ...payload, userId: uid }, options);
    if (created) results.push(created);
  }
  return results;
};

export const getUnreadNotificationCount = async (userId, conn = db) => {
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = FALSE`,
    [Number(userId)]
  );
  return Number(rows[0]?.count || 0);
};

export const getNotificationsForUser = async (userId, { limit = 50, unreadOnly = false } = {}, conn = db) => {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const sql = `
    SELECT n.*, u.name AS actor_name, u.avatar AS actor_avatar
    FROM notifications n
    LEFT JOIN users u ON u.id = n.actor_id
    WHERE n.user_id = ?
    ${unreadOnly ? 'AND n.is_read = FALSE' : ''}
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT ?
  `;
  const [rows] = await conn.query(sql, [Number(userId), safeLimit]);
  const unreadCount = await getUnreadNotificationCount(userId, conn);
  return {
    notifications: rows.map(formatNotificationRow),
    unreadCount,
  };
};

export const markNotificationRead = async (userId, notificationId, io = null, conn = db) => {
  await conn.query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE id = ? AND user_id = ?`,
    [Number(notificationId), Number(userId)]
  );
  const unreadCount = await getUnreadNotificationCount(userId, conn);
  if (io) {
    io.to(`user:${Number(userId)}`).emit('notification:unread_count', { unreadCount });
  }
  return unreadCount;
};

export const markAllNotificationsRead = async (userId, io = null, conn = db) => {
  await conn.query(
    `UPDATE notifications
     SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
     WHERE user_id = ? AND is_read = FALSE`,
    [Number(userId)]
  );
  if (io) {
    io.to(`user:${Number(userId)}`).emit('notification:unread_count', { unreadCount: 0 });
  }
  return 0;
};

export const deleteNotificationById = async (userId, notificationId, io = null, conn = db) => {
  const [res] = await conn.query(
    `DELETE FROM notifications WHERE id = ? AND user_id = ?`,
    [Number(notificationId), Number(userId)]
  );
  const unreadCount = await getUnreadNotificationCount(userId, conn);
  if (io) {
    io.to(`user:${Number(userId)}`).emit('notification:unread_count', { unreadCount });
  }
  return { deleted: res.affectedRows > 0, unreadCount };
};

export const clearReadNotifications = async (userId, io = null, conn = db) => {
  await conn.query(`DELETE FROM notifications WHERE user_id = ? AND is_read = TRUE`, [
    Number(userId),
  ]);
  const unreadCount = await getUnreadNotificationCount(userId, conn);
  if (io) {
    io.to(`user:${Number(userId)}`).emit('notification:unread_count', { unreadCount });
  }
  return unreadCount;
};
