import db from '../config/db.js';
import { env } from '../config/env.js';
import { socketAuthMiddleware } from '../middleware/authMiddleware.js';
import {
  addSystemMessage,
  getActiveMemberCount,
  getPlaybackReadiness,
  getPlaybackState,
  getRoomById,
  getRoomMember,
  getRoomMembersWithStatus,
} from '../services/roomService.js';
import { getAcceptedBuddyIds } from '../services/buddyService.js';
import { setRoomPlatformStream } from '../services/platformService.js';
import { parseAndValidatePlatformUrl } from '../utils/platformValidator.js';
import {
  cleanupUserCalls,
  getRoomActiveCallSummary,
  registerCallSignalingHandlers,
} from './callSignaling.js';

const verifyActiveRoomAccess = async (roomId, userId) => {
  const room = await getRoomById(roomId);
  if (!room || room.status !== 'active') {
    return { error: 'Room is not active.' };
  }
  const member = await getRoomMember(roomId, userId);
  if (!member || member.status !== 'active') {
    return { error: 'You are not an active member of this room.' };
  }
  return { room, member };
};

export const registerSocketHandlers = (io) => {
  io.use(socketAuthMiddleware);

  io.on('connection', (socket) => {
    const user = socket.user;
    socket.join(`user:${user.id}`);
    socket.data.joinedRooms = new Set();
    socket.data.recentClientMsgIds = new Map();

    const userSocketsCount = io.sockets.adapter.rooms.get(`user:${user.id}`)?.size || 0;
    if (userSocketsCount === 1) {
      getAcceptedBuddyIds(user.id)
        .then((buddyIds) => {
          for (const buddyId of buddyIds) {
            io.to(`user:${buddyId}`).emit('buddy:presence_updated', {
              userId: user.id,
              isOnline: true,
            });
          }
        })
        .catch(() => {});
    }

    socket.on('room:join', async ({ roomId }, ack) => {
      try {
        const parsedRoomId = Number(roomId);
        const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
        if (access.error) {
          if (typeof ack === 'function') ack({ success: false, message: access.error });
          return;
        }

        const { member } = access;
        socket.join(`room:${parsedRoomId}`);
        socket.data.joinedRooms.add(parsedRoomId);

        // Record connection in room_member_connections
        await db.query(
          `INSERT INTO room_member_connections (room_member_id, socket_id, connection_status, connected_at)
           VALUES (?, ?, 'connected', NOW())
           ON DUPLICATE KEY UPDATE
             connection_status = 'connected',
             connected_at = NOW(),
             disconnected_at = NULL`,
          [member.id, socket.id]
        );

        // Clear empty timer if set
        await db.query(
          `UPDATE rooms SET empty_since = NULL, empty_expires_at = NULL WHERE id = ?`,
          [parsedRoomId]
        );

        const [members, playbackState] = await Promise.all([
          getRoomMembersWithStatus(parsedRoomId),
          getPlaybackState(parsedRoomId),
        ]);
        const readiness = playbackState?.video_id
          ? await getPlaybackReadiness(parsedRoomId, playbackState.video_id)
          : [];

        io.to(`room:${parsedRoomId}`).emit('room:members_updated', {
          roomId: parsedRoomId,
          members,
        });

        socket.emit('playback:sync', playbackState);
        socket.emit('readiness:updated', {
          roomId: parsedRoomId,
          videoId: playbackState?.video_id || null,
          readiness,
        });

        const activeCall = getRoomActiveCallSummary(parsedRoomId);
        socket.emit('call:room_status', {
          roomId: parsedRoomId,
          activeCall,
        });

        if (typeof ack === 'function') {
          ack({ success: true, members, playbackState, readiness, activeCall });
        }
      } catch (error) {
        console.error('[Socket] room:join error:', error);
        if (typeof ack === 'function') {
          ack({ success: false, message: 'Failed to join room socket channel.' });
        }
      }
    });

    socket.on('room:leave', async ({ roomId }) => {
      try {
        const parsedRoomId = Number(roomId);
        socket.leave(`room:${parsedRoomId}`);
        socket.data.joinedRooms.delete(parsedRoomId);

        const member = await getRoomMember(parsedRoomId, user.id);
        if (member) {
          await db.query(
            `UPDATE room_member_connections
             SET connection_status = 'disconnected', disconnected_at = NOW()
             WHERE socket_id = ?`,
            [socket.id]
          );
        }

        const members = await getRoomMembersWithStatus(parsedRoomId);
        io.to(`room:${parsedRoomId}`).emit('room:members_updated', {
          roomId: parsedRoomId,
          members,
        });
      } catch (error) {
        console.error('[Socket] room:leave error:', error);
      }
    });

    socket.on('room:select_video', async ({ roomId, videoId }, ack) => {
      try {
        const parsedRoomId = Number(roomId);
        const parsedVideoId = Number(videoId);

        const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
        if (access.error) {
          if (typeof ack === 'function') ack({ success: false, message: access.error });
          return;
        }

        const [videoRows] = await db.query(
          `SELECT id, title FROM videos
           WHERE id = ? AND room_id = ? AND status = 'available' LIMIT 1`,
          [parsedVideoId, parsedRoomId]
        );
        const video = videoRows[0];
        if (!video) {
          if (typeof ack === 'function') {
            ack({ success: false, message: 'Selected video is not available in this room.' });
          }
          return;
        }

        await db.query(
          `UPDATE playback_states
           SET video_id = ?,
               source_type = 'uploaded',
               platform_id = NULL,
               platform_name = NULL,
               external_url = NULL,
               external_video_id = NULL,
               external_title = NULL,
               embed_supported = FALSE,
               is_playing = FALSE,
               position_seconds = 0,
               updated_by = ?,
               version = version + 1
           WHERE room_id = ?`,
          [parsedVideoId, user.id, parsedRoomId]
        );

        // Reset readiness for the newly selected video
        await db.query(
          `DELETE pr FROM playback_readiness pr
           JOIN room_members rm ON rm.id = pr.room_member_id
           WHERE rm.room_id = ? AND pr.video_id = ?`,
          [parsedRoomId, parsedVideoId]
        );

        const [playbackState, readiness, systemMsg] = await Promise.all([
          getPlaybackState(parsedRoomId),
          getPlaybackReadiness(parsedRoomId, parsedVideoId),
          addSystemMessage(parsedRoomId, `${user.name} selected "${video.title}" for playback.`),
        ]);

        io.to(`room:${parsedRoomId}`).emit('playback:sync', {
          ...playbackState,
          action: 'select_video',
          actorName: user.name,
        });
        io.to(`room:${parsedRoomId}`).emit('readiness:updated', {
          roomId: parsedRoomId,
          videoId: parsedVideoId,
          readiness,
        });
        io.to(`room:${parsedRoomId}`).emit('chat:message', systemMsg);

        if (typeof ack === 'function') {
          ack({ success: true, playbackState, readiness });
        }
      } catch (error) {
        console.error('[Socket] room:select_video error:', error);
        if (typeof ack === 'function') {
          ack({ success: false, message: 'Failed to select video.' });
        }
      }
    });

    socket.on('playback:ready', async ({ roomId, videoId, isReady = true }, ack) => {
      try {
        const parsedRoomId = Number(roomId);
        const parsedVideoId = Number(videoId);

        const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
        if (access.error) {
          if (typeof ack === 'function') ack({ success: false, message: access.error });
          return;
        }

        const { member } = access;
        if (!parsedVideoId) {
          if (typeof ack === 'function') ack({ success: false, message: 'No active video selected.' });
          return;
        }

        await db.query(
          `INSERT INTO playback_readiness (room_member_id, video_id, is_ready, ready_at)
           VALUES (?, ?, ?, IF(? = TRUE, NOW(), NULL))
           ON DUPLICATE KEY UPDATE
             is_ready = VALUES(is_ready),
             ready_at = IF(VALUES(is_ready) = TRUE, NOW(), NULL)`,
          [member.id, parsedVideoId, Boolean(isReady), Boolean(isReady)]
        );

        const readiness = await getPlaybackReadiness(parsedRoomId, parsedVideoId);
        io.to(`room:${parsedRoomId}`).emit('readiness:updated', {
          roomId: parsedRoomId,
          videoId: parsedVideoId,
          readiness,
        });

        if (typeof ack === 'function') ack({ success: true, readiness });
      } catch (error) {
        console.error('[Socket] playback:ready error:', error);
        if (typeof ack === 'function') ack({ success: false, message: 'Failed to update readiness.' });
      }
    });

    socket.on('playback:action', async ({ roomId, action, positionSeconds }, ack) => {
      try {
        const parsedRoomId = Number(roomId);
        if (!['play', 'pause', 'seek'].includes(action)) {
          if (typeof ack === 'function') ack({ success: false, message: 'Invalid playback action.' });
          return;
        }

        const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
        if (access.error) {
          if (typeof ack === 'function') ack({ success: false, message: access.error });
          return;
        }

        const current = await getPlaybackState(parsedRoomId);
        const hasUploadedVideo = Boolean(current?.video_id);
        const hasEmbedExternal =
          current?.source_type === 'external' && Boolean(current?.embed_supported);

        if (!current || (!hasUploadedVideo && !hasEmbedExternal)) {
          if (current?.source_type === 'external' && !current?.embed_supported) {
            if (typeof ack === 'function') {
              ack({
                success: false,
                message: `Embedded synchronized playback is not supported by ${
                  current.platform_name || 'this platform'
                }. Open the official link to watch.`,
              });
            }
            return;
          }
          if (typeof ack === 'function') {
            ack({ success: false, message: 'Select a video before controlling playback.' });
          }
          return;
        }

        const pos = Math.max(0, Number(positionSeconds) || 0);
        const nextIsPlaying =
          action === 'play' ? true : action === 'pause' ? false : current.is_playing;

        await db.query(
          `UPDATE playback_states
           SET is_playing = ?, position_seconds = ?, updated_by = ?, version = version + 1
           WHERE room_id = ?`,
          [nextIsPlaying, pos.toFixed(2), user.id, parsedRoomId]
        );

        const updatedState = await getPlaybackState(parsedRoomId);
        const payload = {
          ...updatedState,
          action,
          actorId: user.id,
          actorName: user.name,
        };

        io.to(`room:${parsedRoomId}`).emit('playback:sync', payload);
        if (typeof ack === 'function') ack({ success: true, playbackState: payload });
      } catch (error) {
        console.error('[Socket] playback:action error:', error);
        if (typeof ack === 'function') ack({ success: false, message: 'Playback action failed.' });
      }
    });

    socket.on(
      'room:set_platform_link',
      async ({ roomId, platformId = null, url, title = '' }, ack) => {
        try {
          const parsedRoomId = Number(roomId);
          const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
          if (access.error) {
            if (typeof ack === 'function') ack({ success: false, message: access.error });
            return;
          }

          const { room, member } = access;
          const isHost =
            member.role === 'host' || Number(room.creator_id) === Number(user.id);
          if (!isHost) {
            if (typeof ack === 'function') {
              ack({
                success: false,
                message: 'Only the room host can share or change the streaming platform link.',
              });
            }
            return;
          }

          const validation = parseAndValidatePlatformUrl(url, platformId);
          if (!validation.valid) {
            if (typeof ack === 'function') {
              ack({ success: false, message: validation.error });
            }
            return;
          }

          const { playbackState, systemMsg } = await setRoomPlatformStream({
            roomId: parsedRoomId,
            userId: user.id,
            userName: user.name,
            platform: validation.platform,
            normalizedUrl: validation.normalizedUrl,
            externalVideoId: validation.externalVideoId,
            title,
          });

          io.to(`room:${parsedRoomId}`).emit('playback:sync', {
            ...playbackState,
            action: 'select_platform',
            actorId: user.id,
            actorName: user.name,
          });
          io.to(`room:${parsedRoomId}`).emit('chat:message', systemMsg);

          if (typeof ack === 'function') {
            ack({ success: true, playbackState, platform: validation.platform });
          }
        } catch (error) {
          console.error('[Socket] room:set_platform_link error:', error);
          if (typeof ack === 'function') {
            ack({ success: false, message: 'Failed to update streaming platform link.' });
          }
        }
      }
    );

    socket.on('playback:sync_request', async ({ roomId }, ack) => {
      try {
        const parsedRoomId = Number(roomId);
        const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
        if (access.error) {
          if (typeof ack === 'function') ack({ success: false, message: access.error });
          return;
        }

        const playbackState = await getPlaybackState(parsedRoomId);
        socket.emit('playback:sync', { ...playbackState, action: 'sync' });
        if (typeof ack === 'function') ack({ success: true, playbackState });
      } catch (error) {
        console.error('[Socket] playback:sync_request error:', error);
      }
    });

    socket.on('chat:send', async ({ roomId, message, clientMessageId }, ack) => {
      try {
        const parsedRoomId = Number(roomId);
        const trimmed = String(message || '').trim();
        if (!trimmed) {
          if (typeof ack === 'function') ack({ success: false, message: 'Message cannot be empty.' });
          return;
        }

        const dedupeKey = clientMessageId ? `${parsedRoomId}:${String(clientMessageId)}` : null;
        if (dedupeKey && socket.data.recentClientMsgIds.has(dedupeKey)) {
          const cachedMsg = socket.data.recentClientMsgIds.get(dedupeKey);
          if (typeof ack === 'function') ack({ success: true, chatMessage: cachedMsg, duplicate: true });
          return;
        }

        const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
        if (access.error) {
          if (typeof ack === 'function') ack({ success: false, message: access.error });
          return;
        }

        const cleanMsg = trimmed.slice(0, 2000);
        const [result] = await db.query(
          `INSERT INTO chat_messages (room_id, sender_id, message, message_type)
           VALUES (?, ?, ?, 'text')`,
          [parsedRoomId, user.id, cleanMsg]
        );

        const [rows] = await db.query(
          `SELECT
             cm.id, cm.room_id, cm.sender_id, cm.message, cm.message_type, cm.created_at,
             u.name AS sender_name, u.avatar AS sender_avatar
           FROM chat_messages cm
           LEFT JOIN users u ON u.id = cm.sender_id
           WHERE cm.id = ?`,
          [result.insertId]
        );

        const chatMessage = rows[0];
        if (dedupeKey) {
          socket.data.recentClientMsgIds.set(dedupeKey, chatMessage);
          if (socket.data.recentClientMsgIds.size > 50) {
            const oldestKey = socket.data.recentClientMsgIds.keys().next().value;
            socket.data.recentClientMsgIds.delete(oldestKey);
          }
        }

        io.to(`room:${parsedRoomId}`).emit('chat:message', chatMessage);

        if (typeof ack === 'function') ack({ success: true, chatMessage });
      } catch (error) {
        console.error('[Socket] chat:send error:', error);
        if (typeof ack === 'function') ack({ success: false, message: 'Failed to send message.' });
      }
    });

    registerCallSignalingHandlers(io, socket, user, verifyActiveRoomAccess);

    socket.on('disconnect', async () => {
      try {
        cleanupUserCalls(io, user.id);
        await db.query(
          `UPDATE room_member_connections
           SET connection_status = 'disconnected', disconnected_at = NOW()
           WHERE socket_id = ?`,
          [socket.id]
        );

        for (const roomId of socket.data.joinedRooms) {
          const members = await getRoomMembersWithStatus(roomId);
          io.to(`room:${roomId}`).emit('room:members_updated', { roomId, members });

          // If no connected sockets remain in this room, start empty countdown
          const anyConnected = members.some((m) => m.is_connected);
          const activeCount = await getActiveMemberCount(roomId);
          if (!anyConnected || activeCount === 0) {
            await db.query(
              `UPDATE rooms
               SET empty_since = COALESCE(empty_since, NOW()),
                   empty_expires_at = COALESCE(empty_expires_at, DATE_ADD(NOW(), INTERVAL ? HOUR))
               WHERE id = ? AND status = 'active'`,
              [env.emptyRoomExpiryHours, roomId]
            );
          }
        }

        const remainingSockets = io.sockets.adapter.rooms.get(`user:${user.id}`)?.size || 0;
        if (remainingSockets === 0) {
          const buddyIds = await getAcceptedBuddyIds(user.id);
          for (const buddyId of buddyIds) {
            io.to(`user:${buddyId}`).emit('buddy:presence_updated', {
              userId: user.id,
              isOnline: false,
            });
          }
        }
      } catch (error) {
        console.error('[Socket] disconnect cleanup error:', error);
      }
    });
  });
};
