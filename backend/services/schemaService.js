import db from '../config/db.js';

const getExistingColumns = async (tableName) => {
  const [cols] = await db.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName]
  );
  return new Set(cols.map((c) => c.COLUMN_NAME));
};

const getExistingIndexes = async (tableName) => {
  const [rows] = await db.query(
    `SELECT DISTINCT INDEX_NAME
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [tableName]
  );
  return new Set(rows.map((r) => r.INDEX_NAME));
};

export const ensureUpgradeSchema = async () => {
  // 1. Users table additions: username, bio, last_seen_at
  const userCols = await getExistingColumns('users');
  const userIndexes = await getExistingIndexes('users');

  if (!userCols.has('username')) {
    await db.query(
      `ALTER TABLE users ADD COLUMN username VARCHAR(50) DEFAULT NULL AFTER name`
    );
  }
  if (!userCols.has('bio')) {
    await db.query(
      `ALTER TABLE users ADD COLUMN bio VARCHAR(280) DEFAULT NULL AFTER avatar`
    );
  }
  if (!userCols.has('last_seen_at')) {
    await db.query(
      `ALTER TABLE users ADD COLUMN last_seen_at DATETIME DEFAULT NULL AFTER is_active`
    );
  }
  if (!userIndexes.has('uq_users_username')) {
    try {
      await db.query(`ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)`);
    } catch {
      // Ignore if index already exists or TiDB reports duplicate key metadata
    }
  }

  // 2. Chat messages reply_to_message_id addition
  const chatCols = await getExistingColumns('chat_messages');
  const chatIndexes = await getExistingIndexes('chat_messages');

  if (!chatCols.has('reply_to_message_id')) {
    await db.query(
      `ALTER TABLE chat_messages ADD COLUMN reply_to_message_id BIGINT UNSIGNED DEFAULT NULL AFTER sender_id`
    );
  }
  if (!chatIndexes.has('idx_chat_reply_to')) {
    try {
      await db.query(`ALTER TABLE chat_messages ADD INDEX idx_chat_reply_to (reply_to_message_id)`);
    } catch {
      // ignore if already present
    }
  }

  // 3. Chat message reactions table (one reaction per user per message, changeable/removable)
  await db.query(`
    CREATE TABLE IF NOT EXISTS chat_message_reactions (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      message_id BIGINT UNSIGNED NOT NULL,
      user_id INT UNSIGNED NOT NULL,
      emoji VARCHAR(16) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_reaction_message_user (message_id, user_id),
      INDEX idx_reaction_message (message_id),
      INDEX idx_reaction_user (user_id),
      CONSTRAINT fk_reaction_message FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE,
      CONSTRAINT fk_reaction_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `);

  // 4. Chat message reads table (per-room read receipt watermark per user)
  await db.query(`
    CREATE TABLE IF NOT EXISTS chat_message_reads (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      room_id INT UNSIGNED NOT NULL,
      user_id INT UNSIGNED NOT NULL,
      last_read_message_id BIGINT UNSIGNED NOT NULL DEFAULT 0,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_chat_read_room_user (room_id, user_id),
      INDEX idx_chat_read_room (room_id),
      CONSTRAINT fk_chat_read_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
      CONSTRAINT fk_chat_read_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `);

  // 5. Persistent notifications table
  await db.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id INT UNSIGNED NOT NULL,
      type VARCHAR(50) NOT NULL,
      title VARCHAR(150) NOT NULL,
      message VARCHAR(500) NOT NULL,
      link VARCHAR(300) DEFAULT NULL,
      room_id INT UNSIGNED DEFAULT NULL,
      actor_id INT UNSIGNED DEFAULT NULL,
      entity_id BIGINT UNSIGNED DEFAULT NULL,
      metadata_json TEXT DEFAULT NULL,
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      read_at DATETIME DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_notifications_user_created (user_id, created_at),
      INDEX idx_notifications_user_read (user_id, is_read),
      INDEX idx_notifications_room (room_id),
      CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_notifications_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
    ) ENGINE=InnoDB
  `);
};
