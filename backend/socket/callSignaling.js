import { getRoomMembersWithStatus } from '../services/roomService.js';

const activeCallsById = new Map();
const roomActiveCallId = new Map();

const RING_TIMEOUT_MS = 45000;

const serializeParticipant = (p) => ({
  id: p.id,
  name: p.name,
  avatar: p.avatar || null,
  muted: Boolean(p.muted),
  videoOff: Boolean(p.videoOff),
});

const serializeCallSummary = (call) => ({
  callId: call.callId,
  roomId: call.roomId,
  roomTitle: call.roomTitle,
  callType: call.callType,
  caller: call.caller,
  participants: Array.from(call.participants.values()).map(serializeParticipant),
  ringingUserIds: Array.from(call.ringingUserIds),
  hasConnected: Boolean(call.hasConnected),
  createdAt: call.createdAt,
});

const emitRoomCallStatus = (io, roomId) => {
  const callId = roomActiveCallId.get(Number(roomId));
  const call = callId ? activeCallsById.get(callId) : null;
  io.to(`room:${roomId}`).emit('call:room_status', {
    roomId: Number(roomId),
    activeCall: call ? serializeCallSummary(call) : null,
  });
};

const destroyCall = (io, call, reason = 'ended', endedBy = null) => {
  if (!call) return;
  if (call.ringTimer) {
    clearTimeout(call.ringTimer);
    call.ringTimer = null;
  }

  activeCallsById.delete(call.callId);
  if (roomActiveCallId.get(call.roomId) === call.callId) {
    roomActiveCallId.delete(call.roomId);
  }

  const recipientIds = new Set([
    ...call.participants.keys(),
    ...call.ringingUserIds.values(),
  ]);

  const payload = {
    callId: call.callId,
    roomId: call.roomId,
    reason,
    endedBy,
  };

  for (const uid of recipientIds) {
    io.to(`user:${uid}`).emit('call:ended', payload);
  }
  io.to(`room:${call.roomId}`).emit('call:ended', payload);
  emitRoomCallStatus(io, call.roomId);
};

export const getRoomActiveCallSummary = (roomId) => {
  const callId = roomActiveCallId.get(Number(roomId));
  const call = callId ? activeCallsById.get(callId) : null;
  return call ? serializeCallSummary(call) : null;
};

export const cleanupUserCalls = (io, userId) => {
  const uid = Number(userId);
  for (const call of activeCallsById.values()) {
    const wasParticipant = call.participants.has(uid);
    const wasRinging = call.ringingUserIds.has(uid);
    if (!wasParticipant && !wasRinging) continue;

    const leaving = call.participants.get(uid);
    call.participants.delete(uid);
    call.ringingUserIds.delete(uid);

    if (wasRinging && !wasParticipant) {
      io.to(`user:${call.caller.id}`).emit('call:rejected', {
        callId: call.callId,
        roomId: call.roomId,
        userId: uid,
        reason: 'disconnected',
      });
    }

    const shouldDestroy =
      call.participants.size === 0 ||
      (call.participants.size === 1 &&
        call.ringingUserIds.size === 0 &&
        (call.hasConnected || Number(call.caller.id) === uid || wasRinging));

    if (shouldDestroy) {
      destroyCall(io, call, 'disconnected', leaving ? { id: leaving.id, name: leaving.name } : null);
    } else if (wasParticipant) {
      for (const peerId of call.participants.keys()) {
        io.to(`user:${peerId}`).emit('call:participant_left', {
          callId: call.callId,
          roomId: call.roomId,
          userId: uid,
          userName: leaving?.name || 'Member',
          participants: Array.from(call.participants.values()).map(serializeParticipant),
        });
      }
      emitRoomCallStatus(io, call.roomId);
    }
  }
};

export const registerCallSignalingHandlers = (io, socket, user, verifyActiveRoomAccess) => {
  socket.on('call:start', async ({ roomId, callType = 'voice', targetUserId = null }, ack) => {
    try {
      const parsedRoomId = Number(roomId);
      const normalizedType = callType === 'video' ? 'video' : 'voice';

      const access = await verifyActiveRoomAccess(parsedRoomId, user.id);
      if (access.error) {
        if (typeof ack === 'function') ack({ success: false, message: access.error });
        return;
      }

      const existingCallId = roomActiveCallId.get(parsedRoomId);
      if (existingCallId && activeCallsById.has(existingCallId)) {
        const existingCall = activeCallsById.get(existingCallId);
        if (typeof ack === 'function') {
          ack({
            success: false,
            code: 'CALL_ALREADY_ACTIVE',
            activeCall: serializeCallSummary(existingCall),
            message: 'A call is already active in this room. Join the active call instead.',
          });
        }
        return;
      }

      const members = await getRoomMembersWithStatus(parsedRoomId);
      const connectedPeers = members.filter(
        (m) => Number(m.user_id) !== Number(user.id) && m.is_connected
      );

      let targets = connectedPeers;
      if (targetUserId !== null && targetUserId !== undefined) {
        const targetUid = Number(targetUserId);
        targets = connectedPeers.filter((m) => Number(m.user_id) === targetUid);
        if (targets.length === 0) {
          if (typeof ack === 'function') {
            ack({
              success: false,
              message: 'That participant is not currently connected in the room.',
            });
          }
          return;
        }
      } else if (targets.length === 0) {
        if (typeof ack === 'function') {
          ack({
            success: false,
            message: 'No other connected room members are online to call right now.',
          });
        }
        return;
      }

      const callId = `${parsedRoomId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const callerInfo = { id: Number(user.id), name: user.name, avatar: user.avatar || null };
      const targetIds = targets.map((m) => Number(m.user_id));

      const call = {
        callId,
        roomId: parsedRoomId,
        roomTitle: access.room.title,
        callType: normalizedType,
        caller: callerInfo,
        participants: new Map([
          [
            Number(user.id),
            {
              ...callerInfo,
              muted: false,
              videoOff: normalizedType !== 'video',
            },
          ],
        ]),
        ringingUserIds: new Set(targetIds),
        hasConnected: false,
        createdAt: Date.now(),
        ringTimer: null,
      };

      call.ringTimer = setTimeout(() => {
        const current = activeCallsById.get(callId);
        if (current && current.participants.size <= 1) {
          destroyCall(io, current, 'no_answer');
        }
      }, RING_TIMEOUT_MS);

      activeCallsById.set(callId, call);
      roomActiveCallId.set(parsedRoomId, callId);

      for (const targetUid of targetIds) {
        io.to(`user:${targetUid}`).emit('call:incoming', {
          callId,
          roomId: parsedRoomId,
          roomTitle: access.room.title,
          callType: normalizedType,
          caller: callerInfo,
          targetUserId: targetUserId ? Number(targetUserId) : null,
        });
      }

      emitRoomCallStatus(io, parsedRoomId);

      if (typeof ack === 'function') {
        ack({
          success: true,
          call: serializeCallSummary(call),
        });
      }
    } catch (error) {
      console.error('[Socket] call:start error:', error);
      if (typeof ack === 'function') {
        ack({ success: false, message: 'Failed to initiate call.' });
      }
    }
  });

  socket.on('call:ringing', ({ callId }) => {
    const call = activeCallsById.get(String(callId || ''));
    if (!call || !call.ringingUserIds.has(Number(user.id))) return;

    io.to(`user:${call.caller.id}`).emit('call:ringing', {
      callId: call.callId,
      roomId: call.roomId,
      userId: Number(user.id),
      userName: user.name,
    });
  });

  socket.on('call:accept', async ({ callId, roomId }, ack) => {
    try {
      const call = activeCallsById.get(String(callId || ''));
      if (!call || (roomId && Number(roomId) !== call.roomId)) {
        if (typeof ack === 'function') {
          ack({ success: false, message: 'Call is no longer active.' });
        }
        return;
      }

      const access = await verifyActiveRoomAccess(call.roomId, user.id);
      if (access.error) {
        if (typeof ack === 'function') ack({ success: false, message: access.error });
        return;
      }

      if (call.ringTimer) {
        clearTimeout(call.ringTimer);
        call.ringTimer = null;
      }

      const uid = Number(user.id);
      const existingParticipants = Array.from(call.participants.values())
        .filter((p) => p.id !== uid)
        .map(serializeParticipant);

      call.ringingUserIds.delete(uid);
      call.hasConnected = true;

      const participant = {
        id: uid,
        name: user.name,
        avatar: user.avatar || null,
        muted: false,
        videoOff: call.callType !== 'video',
      };
      call.participants.set(uid, participant);

      const allParticipants = Array.from(call.participants.values()).map(serializeParticipant);

      for (const peer of existingParticipants) {
        io.to(`user:${peer.id}`).emit('call:participant_joined', {
          callId: call.callId,
          roomId: call.roomId,
          callType: call.callType,
          participant: serializeParticipant(participant),
          participants: allParticipants,
        });
      }

      emitRoomCallStatus(io, call.roomId);

      if (typeof ack === 'function') {
        ack({
          success: true,
          call: serializeCallSummary(call),
          existingParticipants,
        });
      }
    } catch (error) {
      console.error('[Socket] call:accept error:', error);
      if (typeof ack === 'function') {
        ack({ success: false, message: 'Failed to join call.' });
      }
    }
  });

  socket.on('call:reject', ({ callId, reason = 'declined' }, ack) => {
    const call = activeCallsById.get(String(callId || ''));
    if (!call) {
      if (typeof ack === 'function') ack({ success: true });
      return;
    }

    const uid = Number(user.id);
    call.ringingUserIds.delete(uid);

    io.to(`user:${call.caller.id}`).emit('call:rejected', {
      callId: call.callId,
      roomId: call.roomId,
      userId: uid,
      userName: user.name,
      reason,
    });

    if (call.participants.size <= 1 && call.ringingUserIds.size === 0) {
      destroyCall(io, call, reason || 'declined', { id: uid, name: user.name });
    } else {
      emitRoomCallStatus(io, call.roomId);
    }

    if (typeof ack === 'function') ack({ success: true });
  });

  socket.on('call:offer', ({ callId, targetUserId, sdp }) => {
    const call = activeCallsById.get(String(callId || ''));
    const uid = Number(user.id);
    const targetUid = Number(targetUserId);
    if (!call || !sdp || !call.participants.has(uid) || !call.participants.has(targetUid)) return;

    const fromParticipant = call.participants.get(uid);
    io.to(`user:${targetUid}`).emit('call:offer', {
      callId: call.callId,
      roomId: call.roomId,
      fromUserId: uid,
      fromUser: serializeParticipant(fromParticipant),
      sdp,
    });
  });

  socket.on('call:answer', ({ callId, targetUserId, sdp }) => {
    const call = activeCallsById.get(String(callId || ''));
    const uid = Number(user.id);
    const targetUid = Number(targetUserId);
    if (!call || !sdp || !call.participants.has(uid) || !call.participants.has(targetUid)) return;

    io.to(`user:${targetUid}`).emit('call:answer', {
      callId: call.callId,
      roomId: call.roomId,
      fromUserId: uid,
      sdp,
    });
  });

  socket.on('call:ice_candidate', ({ callId, targetUserId, candidate }) => {
    const call = activeCallsById.get(String(callId || ''));
    const uid = Number(user.id);
    const targetUid = Number(targetUserId);
    if (!call || !candidate || !call.participants.has(uid) || !call.participants.has(targetUid)) {
      return;
    }

    io.to(`user:${targetUid}`).emit('call:ice_candidate', {
      callId: call.callId,
      roomId: call.roomId,
      fromUserId: uid,
      candidate,
    });
  });

  socket.on('call:media_state', ({ callId, muted, videoOff }) => {
    const call = activeCallsById.get(String(callId || ''));
    const uid = Number(user.id);
    if (!call || !call.participants.has(uid)) return;

    const p = call.participants.get(uid);
    if (muted !== undefined) p.muted = Boolean(muted);
    if (videoOff !== undefined) p.videoOff = Boolean(videoOff);

    for (const peerId of call.participants.keys()) {
      if (peerId === uid) continue;
      io.to(`user:${peerId}`).emit('call:media_state', {
        callId: call.callId,
        roomId: call.roomId,
        userId: uid,
        muted: p.muted,
        videoOff: p.videoOff,
      });
    }
  });

  socket.on('call:end', ({ callId }, ack) => {
    const call = activeCallsById.get(String(callId || ''));
    if (!call) {
      if (typeof ack === 'function') ack({ success: true });
      return;
    }

    const uid = Number(user.id);
    const wasParticipant = call.participants.has(uid);
    call.participants.delete(uid);
    call.ringingUserIds.delete(uid);

    const shouldEndAll =
      call.participants.size === 0 ||
      (!call.hasConnected && Number(call.caller.id) === uid) ||
      (call.participants.size <= 1 && call.ringingUserIds.size === 0);

    if (shouldEndAll) {
      destroyCall(io, call, 'ended', { id: uid, name: user.name });
    } else if (wasParticipant) {
      const remaining = Array.from(call.participants.values()).map(serializeParticipant);
      for (const peerId of call.participants.keys()) {
        io.to(`user:${peerId}`).emit('call:participant_left', {
          callId: call.callId,
          roomId: call.roomId,
          userId: uid,
          userName: user.name,
          participants: remaining,
        });
      }
      emitRoomCallStatus(io, call.roomId);
    }

    if (typeof ack === 'function') ack({ success: true });
  });
};
