import db from '../config/db.js';
import { env } from '../config/env.js';
import { generateInviteToken, generateRoomCode } from '../utils/helpers.js';
import {
  addSystemMessage,
  getActiveMemberCount,
  getFullRoomPayload,
  getPendingRejoinRequests,
  getRoomById,
  getRoomMember,
  getRoomMembersWithStatus,
} from '../services/roomService.js';
import { areBuddies, expireRoomInvites } from '../services/buddyService.js';
import { setRoomPlatformStream } from '../services/platformService.js';
import { parseAndValidatePlatformUrl } from '../utils/platformValidator.js';
import { safeDeleteFile } from '../utils/helpers.js';
import {
  createNotification,
  createNotificationsForUsers,
} from '../services/notificationService.js';
import { destroyRoomCall } from '../socket/callSignaling.js';

const createUniqueRoomIdentifiers = async (conn) => {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const roomCode = generateRoomCode(8);
    const inviteToken = generateInviteToken();
    const [existing] = await conn.query(
      'SELECT id FROM rooms WHERE room_code = ? OR invite_token = ? LIMIT 1',
      [roomCode, inviteToken]
    );
    if (existing.length === 0) {
      return { roomCode, inviteToken };
    }
  }
  throw new Error('Could not generate unique room identifiers.');
};

export const createRoom = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { title, maxMembers, platformId = null, platformUrl = '', platformTitle = '' } = req.body || {};
    const cleanTitle = title && String(title).trim() ? String(title).trim() : `${req.user.name}'s Watch Party`;
    const parsedMax = Math.min(5, Math.max(1, Number(maxMembers) || 5));

    let platformInit = null;
    if (platformUrl && String(platformUrl).trim()) {
      const validation = parseAndValidatePlatformUrl(platformUrl, platformId);
      if (!validation.valid) {
        return res.status(400).json({ success: false, message: validation.error });
      }
      platformInit = validation;
    }

    await conn.beginTransaction();

    const { roomCode, inviteToken } = await createUniqueRoomIdentifiers(conn);

    const [roomRes] = await conn.query(
      `INSERT INTO rooms (room_code, invite_token, title, creator_id, max_members, status)
       VALUES (?, ?, ?, ?, ?, 'active')`,
      [roomCode, inviteToken, cleanTitle.slice(0, 150), req.user.id, parsedMax]
    );
    const roomId = roomRes.insertId;

    await conn.query(
      `INSERT INTO room_members (room_id, user_id, role, status)
       VALUES (?, ?, 'host', 'active')`,
      [roomId, req.user.id]
    );

    if (platformInit) {
      const cleanExtTitle = String(platformTitle || '').trim().slice(0, 255) || null;
      await conn.query(
        `INSERT INTO playback_states (
           room_id, video_id, source_type, platform_id, platform_name,
           external_url, external_video_id, external_title, embed_supported,
           is_playing, position_seconds, updated_by, version
         )
         VALUES (?, NULL, 'external', ?, ?, ?, ?, ?, ?, FALSE, 0, ?, 1)`,
        [
          roomId,
          platformInit.platform.id,
          platformInit.platform.name,
          platformInit.normalizedUrl,
          platformInit.externalVideoId,
          cleanExtTitle,
          Boolean(platformInit.platform.embedSupported),
          req.user.id,
        ]
      );
    } else {
      await conn.query(
        `INSERT INTO playback_states (room_id, video_id, is_playing, position_seconds, updated_by, version)
         VALUES (?, NULL, FALSE, 0, ?, 1)`,
        [roomId, req.user.id]
      );
    }

    await addSystemMessage(roomId, `${req.user.name} created the room.`, conn);
    if (platformInit) {
      await addSystemMessage(
        roomId,
        `${req.user.name} shared ${platformInit.platform.name} link.`,
        conn
      );
    }

    await conn.commit();

    const payload = await getFullRoomPayload(roomId, req.user.id);
    return res.status(201).json({
      success: true,
      message: 'Room created successfully.',
      ...payload,
    });
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error('[Rooms] Create room error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create room.' });
  } finally {
    conn.release();
  }
};

export const listMyRooms = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
         r.*,
         u.name AS creator_name,
         rm.role AS my_role,
         rm.status AS my_membership_status,
         (
           SELECT rr.status
           FROM room_member_rejoin_requests rr
           WHERE rr.room_id = r.id AND rr.user_id = ?
           ORDER BY rr.created_at DESC, rr.id DESC
           LIMIT 1
         ) AS my_rejoin_status,
         (
           SELECT COUNT(*)
           FROM room_members rm2
           WHERE rm2.room_id = r.id AND rm2.status = 'active'
         ) AS active_member_count,
         (
           SELECT COUNT(*)
           FROM videos v
           WHERE v.room_id = r.id AND v.status = 'available'
         ) AS available_video_count
       FROM rooms r
       JOIN room_members rm ON rm.room_id = r.id AND rm.user_id = ?
       JOIN users u ON u.id = r.creator_id
       WHERE rm.status IN ('active', 'left', 'removed')
       ORDER BY (r.status = 'active') DESC, (rm.status = 'active') DESC, r.updated_at DESC
       LIMIT 40`,
      [req.user.id, req.user.id]
    );

    return res.json({ success: true, rooms: rows });
  } catch (error) {
    console.error('[Rooms] List rooms error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load rooms.' });
  }
};

export const getRoomByInvite = async (req, res) => {
  try {
    const { inviteToken } = req.params;
    const [rows] = await db.query(
      `SELECT
         r.id, r.room_code, r.invite_token, r.title, r.creator_id, r.max_members, r.status, r.created_at,
         u.name AS creator_name,
         (
           SELECT COUNT(*)
           FROM room_members rm
           WHERE rm.room_id = r.id AND rm.status = 'active'
         ) AS active_member_count
       FROM rooms r
       JOIN users u ON u.id = r.creator_id
       WHERE r.invite_token = ? OR UPPER(r.room_code) = UPPER(?)
       LIMIT 1`,
      [inviteToken, inviteToken]
    );

    const room = rows[0];
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    let myStatus = null;
    if (req.user) {
      const member = await getRoomMember(room.id, req.user.id);
      myStatus = member?.status || null;
    }

    return res.json({
      success: true,
      room: {
        ...room,
        my_membership_status: myStatus,
      },
    });
  } catch (error) {
    console.error('[Rooms] Invite lookup error:', error);
    return res.status(500).json({ success: false, message: 'Failed to inspect room invite.' });
  }
};

export const joinRoom = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { roomCode, inviteToken } = req.body || {};
    const identifier = (roomCode || inviteToken || '').trim();

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a room code or invitation link token.',
      });
    }

    await conn.beginTransaction();

    // Lock room row so concurrent joins strictly enforce the 5-member capacity
    const [roomRows] = await conn.query(
      `SELECT * FROM rooms
       WHERE UPPER(room_code) = UPPER(?) OR invite_token = ?
       LIMIT 1
       FOR UPDATE`,
      [identifier, identifier]
    );

    const room = roomRows[0];
    if (!room) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        message: 'Room not found. Check your room code or invite link.',
      });
    }

    if (room.status !== 'active') {
      await conn.rollback();
      return res.status(410).json({
        success: false,
        message: `This room has been ${room.status} and can no longer be joined.`,
      });
    }

    const existingMember = await getRoomMember(room.id, req.user.id, conn);

    if (existingMember?.status === 'removed') {
      // Check if creator has approved a rejoin request
      const [approvedReqs] = await conn.query(
        `SELECT id FROM room_member_rejoin_requests
         WHERE room_id = ? AND user_id = ? AND status = 'approved'
         ORDER BY reviewed_at DESC LIMIT 1`,
        [room.id, req.user.id]
      );

      if (approvedReqs.length === 0) {
        const [pendingReqs] = await conn.query(
          `SELECT id FROM room_member_rejoin_requests
           WHERE room_id = ? AND user_id = ? AND status = 'pending'
           LIMIT 1`,
          [room.id, req.user.id]
        );
        await conn.rollback();
        return res.status(403).json({
          success: false,
          code: 'REMOVED_REQUIRES_APPROVAL',
          roomId: room.id,
          hasPendingRequest: pendingReqs.length > 0,
          message:
            'You were removed from this room by the host. Request host approval to rejoin.',
        });
      }
    }

    let joinedFreshly = false;

    if (!existingMember || existingMember.status !== 'active') {
      const currentCount = await getActiveMemberCount(room.id, conn);
      const effectiveMax = Math.min(5, Number(room.max_members || 5));

      if (currentCount >= effectiveMax) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          code: 'ROOM_FULL',
          message: `Room is full (maximum ${effectiveMax} members allowed).`,
        });
      }

      if (!existingMember) {
        const role = Number(room.creator_id) === Number(req.user.id) ? 'host' : 'member';
        await conn.query(
          `INSERT INTO room_members (room_id, user_id, role, status)
           VALUES (?, ?, ?, 'active')`,
          [room.id, req.user.id, role]
        );
      } else {
        await conn.query(
          `UPDATE room_members
           SET status = 'active', left_at = NULL, rejoined_at = NOW()
           WHERE id = ?`,
          [existingMember.id]
        );
      }

      joinedFreshly = true;
    }

    // Clear empty room countdown because an active member is present
    await conn.query(
      `UPDATE rooms SET empty_since = NULL, empty_expires_at = NULL WHERE id = ?`,
      [room.id]
    );

    let systemMsg = null;
    if (joinedFreshly) {
      systemMsg = await addSystemMessage(room.id, `${req.user.name} joined the room.`, conn);
    }

    await conn.commit();

    const io = req.app.get('io');
    if (io && joinedFreshly) {
      const members = await getRoomMembersWithStatus(room.id);
      io.to(`room:${room.id}`).emit('room:members_updated', { roomId: room.id, members });
      if (systemMsg) {
        io.to(`room:${room.id}`).emit('chat:message', systemMsg);
      }
    }

    const payload = await getFullRoomPayload(room.id, req.user.id);
    return res.json({
      success: true,
      message: 'Joined room successfully.',
      ...payload,
    });
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error('[Rooms] Join room error:', error);
    return res.status(500).json({ success: false, message: 'Failed to join room.' });
  } finally {
    conn.release();
  }
};

export const getRoomDetails = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    if (!roomId) {
      return res.status(400).json({ success: false, message: 'Invalid room ID.' });
    }

    const room = await getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    const member = await getRoomMember(roomId, req.user.id);
    if (!member || member.status !== 'active') {
      return res.status(403).json({
        success: false,
        code: member?.status === 'removed' ? 'REMOVED_FROM_ROOM' : 'NOT_A_MEMBER',
        message: 'Access denied. Only active room members can access this room.',
      });
    }

    if (room.status !== 'active') {
      return res.status(410).json({
        success: false,
        code: 'ROOM_CLOSED',
        roomStatus: room.status,
        retentionExpiresAt: room.retention_expires_at,
        message: `This room is ${room.status}. Available videos remain replayable in Watch History for 7 days.`,
      });
    }

    const payload = await getFullRoomPayload(roomId, req.user.id);
    return res.json({ success: true, ...payload });
  } catch (error) {
    console.error('[Rooms] Get room error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load room details.' });
  }
};

export const leaveRoom = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const room = await getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    const member = await getRoomMember(roomId, req.user.id);
    if (!member || member.status !== 'active') {
      return res.status(400).json({ success: false, message: 'You are not an active member of this room.' });
    }

    await db.query(
      `UPDATE room_members SET status = 'left', left_at = NOW() WHERE id = ?`,
      [member.id]
    );
    await db.query(
      `UPDATE room_member_connections
       SET connection_status = 'disconnected', disconnected_at = NOW()
       WHERE room_member_id = ? AND connection_status = 'connected'`,
      [member.id]
    );
    await db.query(`DELETE FROM playback_readiness WHERE room_member_id = ?`, [member.id]);

    const systemMsg = await addSystemMessage(roomId, `${req.user.name} left the room.`);

    const remainingActive = await getActiveMemberCount(roomId);
    if (remainingActive === 0 && room.status === 'active') {
      await db.query(
        `UPDATE rooms
         SET empty_since = NOW(),
             empty_expires_at = DATE_ADD(NOW(), INTERVAL ? HOUR)
         WHERE id = ?`,
        [env.emptyRoomExpiryHours, roomId]
      );
    }

    const io = req.app.get('io');
    await expireRoomInvites(roomId, io);
    if (io) {
      const members = await getRoomMembersWithStatus(roomId);
      io.to(`room:${roomId}`).emit('room:members_updated', { roomId, members });
      io.to(`room:${roomId}`).emit('chat:message', systemMsg);
      io.to(`user:${req.user.id}`).emit('room:left_confirmed', { roomId });
    }

    return res.json({ success: true, message: 'You have left the room.' });
  } catch (error) {
    console.error('[Rooms] Leave room error:', error);
    return res.status(500).json({ success: false, message: 'Failed to leave room.' });
  }
};

export const closeRoom = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const room = await getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    if (Number(room.creator_id) !== Number(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the room creator can close this room.',
      });
    }

    if (room.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: `Room is already ${room.status}.`,
      });
    }

    await db.query(
      `UPDATE rooms
       SET status = 'closed',
           closed_at = NOW(),
           closed_by = ?,
           retention_expires_at = DATE_ADD(NOW(), INTERVAL ? DAY)
       WHERE id = ?`,
      [req.user.id, env.retentionDays, roomId]
    );

    await db.query(
      `UPDATE playback_states SET is_playing = FALSE, version = version + 1 WHERE room_id = ?`,
      [roomId]
    );

    await db.query(
      `UPDATE room_member_connections rmc
       JOIN room_members rm ON rm.id = rmc.room_member_id
       SET rmc.connection_status = 'disconnected', rmc.disconnected_at = NOW()
       WHERE rm.room_id = ? AND rmc.connection_status = 'connected'`,
      [roomId]
    );

    const updatedRoom = await getRoomById(roomId);
    const systemMsg = await addSystemMessage(
      roomId,
      `${req.user.name} closed the room. Uploaded videos remain available in Watch History for ${env.retentionDays} days.`
    );

    const io = req.app.get('io');
    await expireRoomInvites(roomId, io);

    const [activeMembersForClose] = await db.query(
      `SELECT user_id FROM room_members WHERE room_id = ? AND user_id != ? AND status = 'active'`,
      [roomId, req.user.id]
    );
    await createNotificationsForUsers(
      activeMembersForClose.map((m) => m.user_id),
      {
        type: 'room_closed',
        title: 'Room Closed',
        message: `${req.user.name} closed "${room.title}". Uploaded videos stay available in Watch History for ${env.retentionDays} days.`,
        link: '/history',
        roomId,
        actorId: req.user.id,
      },
      { io }
    );

    if (io) {
      destroyRoomCall(io, roomId, 'room_closed');
      io.to(`room:${roomId}`).emit('chat:message', systemMsg);
      io.to(`room:${roomId}`).emit('room:closed', {
        roomId,
        closedBy: req.user.name,
        retentionExpiresAt: updatedRoom.retention_expires_at,
        message: 'The host has closed this room. Videos remain replayable in Watch History for 7 days.',
      });
      // Force all sockets to leave room channel
      io.in(`room:${roomId}`).socketsLeave(`room:${roomId}`);
    }

    return res.json({
      success: true,
      message: 'Room closed. 7-day video retention period has started.',
      room: updatedRoom,
    });
  } catch (error) {
    console.error('[Rooms] Close room error:', error);
    return res.status(500).json({ success: false, message: 'Failed to close room.' });
  }
};

export const removeMember = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const targetUserId = Number(req.params.userId);

    const room = await getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    // Strictly validate creator permission on backend
    if (Number(room.creator_id) !== Number(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the room creator can remove members.',
      });
    }

    if (targetUserId === Number(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: 'The room creator cannot remove themselves.',
      });
    }

    const targetMember = await getRoomMember(roomId, targetUserId);
    if (!targetMember || targetMember.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Target user is not an active member of this room.',
      });
    }

    const [targetUserRows] = await db.query('SELECT id, name FROM users WHERE id = ?', [
      targetUserId,
    ]);
    const targetName = targetUserRows[0]?.name || 'Member';

    await db.query(
      `UPDATE room_members
       SET status = 'removed', removed_at = NOW(), removed_by = ?
       WHERE id = ?`,
      [req.user.id, targetMember.id]
    );

    // Expire any previously approved rejoin requests so they require fresh approval
    await db.query(
      `UPDATE room_member_rejoin_requests
       SET status = 'cancelled'
       WHERE room_id = ? AND user_id = ? AND status = 'approved'`,
      [roomId, targetUserId]
    );

    await db.query(
      `UPDATE room_member_connections
       SET connection_status = 'disconnected', disconnected_at = NOW()
       WHERE room_member_id = ? AND connection_status = 'connected'`,
      [targetMember.id]
    );

    await db.query(`DELETE FROM playback_readiness WHERE room_member_id = ?`, [
      targetMember.id,
    ]);

    const systemMsg = await addSystemMessage(
      roomId,
      `${targetName} was removed from the room by the host.`
    );

    const members = await getRoomMembersWithStatus(roomId);
    const io = req.app.get('io');
    await expireRoomInvites(roomId, io);

    await createNotification(
      {
        userId: targetUserId,
        type: 'room_removed',
        title: 'Removed From Room',
        message: `${req.user.name} removed you from "${room.title}". You can request approval to rejoin.`,
        link: '/dashboard',
        roomId,
        actorId: req.user.id,
      },
      { io }
    );

    if (io) {
      // Notify the removed user & force-leave their sockets from this room immediately
      io.to(`user:${targetUserId}`).emit('room:member_removed', {
        roomId,
        roomTitle: room.title,
        message: 'You have been removed from this room by the host.',
      });
      const userSockets = await io.in(`user:${targetUserId}`).fetchSockets();
      for (const s of userSockets) {
        s.leave(`room:${roomId}`);
      }

      // Update remaining members
      io.to(`room:${roomId}`).emit('room:members_updated', { roomId, members });
      io.to(`room:${roomId}`).emit('chat:message', systemMsg);
    }

    return res.json({
      success: true,
      message: `${targetName} has been removed from the room.`,
      members,
    });
  } catch (error) {
    console.error('[Rooms] Remove member error:', error);
    return res.status(500).json({ success: false, message: 'Failed to remove member.' });
  }
};

export const requestRejoin = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const room = await getRoomById(roomId);
    if (!room || room.status !== 'active') {
      return res.status(404).json({ success: false, message: 'Active room not found.' });
    }

    const member = await getRoomMember(roomId, req.user.id);
    if (!member || member.status !== 'removed') {
      return res.status(400).json({
        success: false,
        message: 'Rejoin requests are only needed for removed members.',
      });
    }

    const [existing] = await db.query(
      `SELECT id FROM room_member_rejoin_requests
       WHERE room_id = ? AND user_id = ? AND status = 'pending' LIMIT 1`,
      [roomId, req.user.id]
    );
    if (existing.length > 0) {
      return res.json({
        success: true,
        message: 'Your rejoin request is already pending host approval.',
      });
    }

    const [insertRes] = await db.query(
      `INSERT INTO room_member_rejoin_requests (room_id, user_id, status)
       VALUES (?, ?, 'pending')`,
      [roomId, req.user.id]
    );

    const io = req.app.get('io');
    await createNotification(
      {
        userId: room.creator_id,
        type: 'rejoin_request',
        title: 'Rejoin Request',
        message: `${req.user.name} wants to rejoin "${room.title}".`,
        link: `/room/${roomId}?tab=members`,
        roomId,
        actorId: req.user.id,
        entityId: insertRes.insertId,
        metadata: { roomId, requestId: insertRes.insertId, requesterName: req.user.name },
      },
      { io }
    );

    if (io) {
      const requests = await getPendingRejoinRequests(roomId);
      io.to(`user:${room.creator_id}`).emit('room:rejoin_requests_updated', {
        roomId,
        rejoinRequests: requests,
      });
    }

    return res.status(201).json({
      success: true,
      requestId: insertRes.insertId,
      message: 'Rejoin request sent to the room host.',
    });
  } catch (error) {
    console.error('[Rooms] Rejoin request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send rejoin request.' });
  }
};

export const reviewRejoinRequest = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const requestId = Number(req.params.requestId);
    const { decision } = req.body || {};

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be either "approved" or "rejected".',
      });
    }

    const room = await getRoomById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    if (Number(room.creator_id) !== Number(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the room creator can review rejoin requests.',
      });
    }

    const [reqRows] = await db.query(
      `SELECT * FROM room_member_rejoin_requests
       WHERE id = ? AND room_id = ? AND status = 'pending' LIMIT 1`,
      [requestId, roomId]
    );
    const rejoinReq = reqRows[0];
    if (!rejoinReq) {
      return res.status(404).json({ success: false, message: 'Pending request not found.' });
    }

    if (decision === 'approved') {
      const currentCount = await getActiveMemberCount(roomId);
      if (currentCount >= Math.min(5, Number(room.max_members || 5))) {
        return res.status(409).json({
          success: false,
          message: 'Room is currently full (5 members max). Cannot approve rejoin.',
        });
      }
    }

    await db.query(
      `UPDATE room_member_rejoin_requests
       SET status = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [decision, req.user.id, requestId]
    );

    const io = req.app.get('io');
    const requests = await getPendingRejoinRequests(roomId);

    await createNotification(
      {
        userId: rejoinReq.user_id,
        type: decision === 'approved' ? 'rejoin_approved' : 'rejoin_rejected',
        title: decision === 'approved' ? 'Rejoin Request Approved' : 'Rejoin Request Rejected',
        message:
          decision === 'approved'
            ? `${req.user.name} approved your request to rejoin "${room.title}". You can enter now!`
            : `${req.user.name} rejected your request to rejoin "${room.title}".`,
        link: decision === 'approved' ? `/join/${room.invite_token}` : '/dashboard',
        roomId,
        actorId: req.user.id,
        entityId: requestId,
        metadata: { roomId, roomCode: room.room_code, inviteToken: room.invite_token, decision },
      },
      { io }
    );

    if (io) {
      io.to(`user:${room.creator_id}`).emit('room:rejoin_requests_updated', {
        roomId,
        rejoinRequests: requests,
      });
      io.to(`user:${rejoinReq.user_id}`).emit('room:rejoin_reviewed', {
        roomId,
        roomTitle: room.title,
        decision,
        roomCode: room.room_code,
        inviteToken: room.invite_token,
      });
    }

    return res.json({
      success: true,
      message: `Rejoin request ${decision}.`,
      rejoinRequests: requests,
    });
  } catch (error) {
    console.error('[Rooms] Review rejoin error:', error);
    return res.status(500).json({ success: false, message: 'Failed to review rejoin request.' });
  }
};

export const inviteBuddyToRoom = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const buddyId = Number(req.body?.buddyId);

    if (!roomId || !buddyId || buddyId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid room ID and buddy ID are required.',
      });
    }

    if (buddyId === Number(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot invite yourself.',
      });
    }

    const room = await getRoomById(roomId);
    if (!room || room.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Active room not found.',
      });
    }

    const myMembership = await getRoomMember(roomId, req.user.id);
    if (!myMembership || myMembership.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Only active room members can invite buddies.',
      });
    }

    const buddyCheck = await areBuddies(req.user.id, buddyId);
    if (!buddyCheck) {
      return res.status(403).json({
        success: false,
        message: 'You can only send direct invites to accepted buddies.',
      });
    }

    const [buddyRows] = await db.query(
      'SELECT id, name, avatar, is_active FROM users WHERE id = ? LIMIT 1',
      [buddyId]
    );
    const buddyUser = buddyRows[0];
    if (!buddyUser || !buddyUser.is_active) {
      return res.status(404).json({ success: false, message: 'Buddy account not found.' });
    }

    const activeCount = await getActiveMemberCount(roomId);
    const effectiveMax = Math.min(5, Number(room.max_members || 5));
    if (activeCount >= effectiveMax) {
      return res.status(409).json({
        success: false,
        code: 'ROOM_FULL',
        message: `Room is full (${effectiveMax}/${effectiveMax} members).`,
      });
    }

    const existingMember = await getRoomMember(roomId, buddyId);
    if (existingMember?.status === 'active') {
      return res.status(409).json({
        success: false,
        message: `${buddyUser.name} is already in this room.`,
      });
    }

    if (existingMember?.status === 'removed') {
      const [approvedReqs] = await db.query(
        `SELECT id FROM room_member_rejoin_requests
         WHERE room_id = ? AND user_id = ? AND status = 'approved'
         LIMIT 1`,
        [roomId, buddyId]
      );
      if (approvedReqs.length === 0) {
        return res.status(403).json({
          success: false,
          message: `${buddyUser.name} was removed by the host and requires host approval to rejoin.`,
        });
      }
    }

    const [existingInvites] = await db.query(
      `SELECT id FROM room_invites
       WHERE room_id = ? AND receiver_id = ? AND status = 'pending'
       ORDER BY created_at DESC LIMIT 1`,
      [roomId, buddyId]
    );

    let inviteId;
    if (existingInvites.length > 0) {
      inviteId = existingInvites[0].id;
      await db.query(
        `UPDATE room_invites SET sender_id = ?, created_at = NOW() WHERE id = ?`,
        [req.user.id, inviteId]
      );
    } else {
      const [insertRes] = await db.query(
        `INSERT INTO room_invites (room_id, sender_id, receiver_id, status)
         VALUES (?, ?, ?, 'pending')`,
        [roomId, req.user.id, buddyId]
      );
      inviteId = insertRes.insertId;
    }

    const invitePayload = {
      id: inviteId,
      room_id: room.id,
      sender_id: req.user.id,
      receiver_id: buddyId,
      status: 'pending',
      created_at: new Date().toISOString(),
      room_title: room.title,
      room_code: room.room_code,
      max_members: room.max_members,
      room_status: room.status,
      active_member_count: activeCount,
      sender_name: req.user.name,
      sender_avatar: req.user.avatar || null,
    };

    const io = req.app.get('io');
    await createNotification(
      {
        userId: buddyId,
        type: 'room_invite',
        title: 'Room Invitation',
        message: `${req.user.name} invited you to join "${room.title}".`,
        link: `/join/${room.invite_token}`,
        roomId: room.id,
        actorId: req.user.id,
        entityId: inviteId,
        metadata: { inviteId, roomId: room.id, roomCode: room.room_code, roomTitle: room.title },
      },
      { io }
    );
    if (io) {
      io.to(`user:${buddyId}`).emit('room:buddy_invite', invitePayload);
      io.to(`user:${buddyId}`).emit('buddy:updated');
    }

    return res.status(201).json({
      success: true,
      inviteId,
      message: `Direct invite sent to ${buddyUser.name}!`,
    });
  } catch (error) {
    console.error('[Rooms] Invite buddy error:', error);
    return res.status(500).json({ success: false, message: 'Failed to send direct room invite.' });
  }
};

export const setRoomPlatformLink = async (req, res) => {
  try {
    const roomId = Number(req.params.roomId);
    const { platformId = null, url, title = '' } = req.body || {};

    const room = await getRoomById(roomId);
    if (!room || room.status !== 'active') {
      return res.status(404).json({ success: false, message: 'Active room not found.' });
    }

    const member = await getRoomMember(roomId, req.user.id);
    if (!member || member.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'You are not an active member of this room.',
      });
    }

    const isHost = member.role === 'host' || Number(room.creator_id) === Number(req.user.id);
    if (!isHost) {
      return res.status(403).json({
        success: false,
        message: 'Only the room host can share or change the streaming platform link.',
      });
    }

    const validation = parseAndValidatePlatformUrl(url, platformId);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const { playbackState, systemMsg } = await setRoomPlatformStream({
      roomId,
      userId: req.user.id,
      userName: req.user.name,
      platform: validation.platform,
      normalizedUrl: validation.normalizedUrl,
      externalVideoId: validation.externalVideoId,
      title,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`room:${roomId}`).emit('playback:sync', {
        ...playbackState,
        action: 'select_platform',
        actorId: req.user.id,
        actorName: req.user.name,
      });
      io.to(`room:${roomId}`).emit('chat:message', systemMsg);
    }

    return res.json({
      success: true,
      platform: validation.platform,
      playbackState,
    });
  } catch (error) {
    console.error('[Rooms] Set platform link error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update room streaming platform link.',
    });
  }
};

export const deleteRoom = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const roomId = Number(req.params.roomId);
    if (!roomId) {
      return res.status(400).json({ success: false, message: 'Invalid room ID.' });
    }

    await conn.beginTransaction();

    const [roomRows] = await conn.query('SELECT * FROM rooms WHERE id = ? LIMIT 1 FOR UPDATE', [
      roomId,
    ]);
    const room = roomRows[0];
    if (!room) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Room not found.' });
    }

    if (Number(room.creator_id) !== Number(req.user.id)) {
      await conn.rollback();
      return res.status(403).json({
        success: false,
        message: 'Only the room creator/host can delete this room.',
      });
    }

    // Gather participants & physical video paths before deleting records
    const [memberRows] = await conn.query(
      `SELECT DISTINCT user_id FROM room_members WHERE room_id = ?`,
      [roomId]
    );
    const [videoRows] = await conn.query(
      `SELECT id, file_path FROM videos WHERE room_id = ?`,
      [roomId]
    );
    const videoIds = videoRows.map((v) => Number(v.id));
    const filePaths = videoRows.map((v) => v.file_path).filter(Boolean);
    const participantIds = memberRows
      .map((m) => Number(m.user_id))
      .filter((uid) => uid > 0);
    const otherParticipants = participantIds.filter((uid) => uid !== Number(req.user.id));

    // Delete dependent rows safely in FK order
    await conn.query(
      `DELETE r FROM chat_message_reactions r
       JOIN chat_messages cm ON cm.id = r.message_id
       WHERE cm.room_id = ?`,
      [roomId]
    ).catch(() => {});

    await conn.query(`DELETE FROM chat_message_reads WHERE room_id = ?`, [roomId]).catch(() => {});
    await conn.query(`DELETE FROM chat_messages WHERE room_id = ?`, [roomId]);

    await conn.query(
      `DELETE pr FROM playback_readiness pr
       JOIN room_members rm ON rm.id = pr.room_member_id
       WHERE rm.room_id = ?`,
      [roomId]
    );
    if (videoIds.length > 0) {
      const ph = videoIds.map(() => '?').join(',');
      await conn.query(`DELETE FROM playback_readiness WHERE video_id IN (${ph})`, videoIds);
      await conn.query(`DELETE FROM watch_progress WHERE video_id IN (${ph})`, videoIds);
      await conn.query(`DELETE FROM watch_history WHERE video_id IN (${ph})`, videoIds);
    }

    await conn.query(`DELETE FROM playback_states WHERE room_id = ?`, [roomId]);
    await conn.query(`DELETE FROM watch_history WHERE last_room_id = ?`, [roomId]);
    await conn.query(`DELETE FROM videos WHERE room_id = ?`, [roomId]);
    await conn.query(`DELETE FROM room_invites WHERE room_id = ?`, [roomId]);
    await conn.query(`DELETE FROM room_member_rejoin_requests WHERE room_id = ?`, [roomId]);
    await conn.query(
      `DELETE rmc FROM room_member_connections rmc
       JOIN room_members rm ON rm.id = rmc.room_member_id
       WHERE rm.room_id = ?`,
      [roomId]
    );
    await conn.query(`DELETE FROM room_members WHERE room_id = ?`, [roomId]);
    await conn.query(`DELETE FROM rooms WHERE id = ?`, [roomId]);

    // Remove stale notifications pointing directly into this deleted room (except the new deleted alert)
    await conn.query(`DELETE FROM notifications WHERE room_id = ?`, [roomId]).catch(() => {});

    await conn.commit();

    // Remove physical files from disk outside transaction
    for (const fp of filePaths) {
      await safeDeleteFile(fp).catch(() => {});
    }

    const io = req.app.get('io');
    if (io) {
      destroyRoomCall(io, roomId, 'room_deleted');
      io.to(`room:${roomId}`).emit('room:deleted', {
        roomId,
        roomTitle: room.title,
        deletedBy: req.user.name,
        message: `"${room.title}" has been permanently deleted by the host.`,
      });
      for (const uid of participantIds) {
        io.to(`user:${uid}`).emit('room:deleted', {
          roomId,
          roomTitle: room.title,
          deletedBy: req.user.name,
          message: `"${room.title}" has been permanently deleted by the host.`,
        });
      }
      io.in(`room:${roomId}`).socketsLeave(`room:${roomId}`);
    }

    // Send persistent notification to other participants
    await createNotificationsForUsers(
      otherParticipants,
      {
        type: 'room_deleted',
        title: 'Room Deleted',
        message: `${req.user.name} permanently deleted "${room.title}".`,
        link: '/dashboard',
        actorId: req.user.id,
        metadata: { roomTitle: room.title },
      },
      { io }
    );

    return res.json({
      success: true,
      roomId,
      message: `"${room.title}" has been permanently deleted.`,
    });
  } catch (error) {
    await conn.rollback().catch(() => {});
    console.error('[Rooms] Delete room error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete room.' });
  } finally {
    conn.release();
  }
};
