import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { getSocket } from '../services/socket';
import { useAuth } from './AuthContext';

const CallContext = createContext(null);

const buildIceServers = () => {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrl = import.meta.env.VITE_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME || undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
};

const getMediaErrorMessage = (err, callType) => {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'Camera/microphone access requires a secure connection (HTTPS or localhost) in your browser.';
  }

  const name = err?.name || '';
  const deviceLabel = callType === 'video' ? 'camera and microphone' : 'microphone';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return `Permission to access your ${deviceLabel} was denied. Click the lock/site-settings icon in your browser address bar to allow access and try again.`;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return `No ${deviceLabel} was found on this device. Connect a device and try again.`;
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return `Your ${deviceLabel} is currently busy in another app or tab. Close the other app and try again.`;
  }
  if (name === 'OverconstrainedError') {
    return 'Selected camera settings are not supported on this device.';
  }
  return err?.message || `Unable to access your ${deviceLabel}.`;
};

const startToneLoop = (mode) => {
  if (typeof window === 'undefined') return () => { };
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return () => { };

  let stopped = false;
  let timer = null;
  let ctx = null;

  const playPulse = () => {
    if (stopped) return;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => { });
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(mode === 'incoming' ? 520 : 440, now);
      if (mode === 'incoming') {
        osc.frequency.setValueAtTime(660, now + 0.16);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.035, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {
      // Ignore autoplay-blocked audio context
    }
  };

  playPulse();
  timer = setInterval(playPulse, mode === 'incoming' ? 1800 : 2400);

  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
    if (ctx) {
      ctx.close().catch(() => { });
    }
  };
};

export const ACTIVE_CALL_STATES = [
  'calling',
  'ringing',
  'connecting',
  'connected',
  'reconnecting',
];

/**
 * Application-level persistent call manager.
 * Keeps RTCPeerConnections, local/remote MediaStreams, and Socket.IO signaling
 * alive across route navigation until explicit End Call, room exit, or logout.
 */
export function CallProvider({ children }) {
  const { user } = useAuth();

  const [callState, setCallState] = useState('idle');
  // 'idle' | 'calling' | 'ringing' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error'
  const [callType, setCallType] = useState('voice'); // 'voice' | 'video'
  const [activeCallId, setActiveCallId] = useState(null);
  const [activeCallRoomId, setActiveCallRoomId] = useState(null);
  const [activeCallRoomTitle, setActiveCallRoomTitle] = useState('');
  const [incomingCall, setIncomingCall] = useState(null);
  const [activeCallsByRoom, setActiveCallsByRoom] = useState({});
  const [participants, setParticipants] = useState([]);
  const [remoteStreams, setRemoteStreams] = useState({});
  const [localStream, setLocalStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [callError, setCallError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [socketConnected, setSocketConnected] = useState(() =>
    Boolean(getSocket()?.connected)
  );
  const [theaterMinimized, setTheaterMinimized] = useState(false);
  const [widgetCollapsed, setWidgetCollapsed] = useState(false);
  const [isRoomFullscreen, setIsRoomFullscreen] = useState(false);

  const activeCallIdRef = useRef(null);
  const activeCallRoomIdRef = useRef(null);
  const callStateRef = useRef('idle');
  const callTypeRef = useRef('voice');
  const localStreamRef = useRef(null);
  const peersRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const connectedAtRef = useRef(null);
  const disconnectResetTimerRef = useRef(null);

  useEffect(() => {
    activeCallIdRef.current = activeCallId;
  }, [activeCallId]);

  useEffect(() => {
    activeCallRoomIdRef.current = activeCallRoomId;
  }, [activeCallRoomId]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    callTypeRef.current = callType;
  }, [callType]);

  // Detect multiple cameras or touch mobile support for Switch Camera control
  useEffect(() => {
    let mounted = true;
    const detectCameras = async () => {
      const isTouchMobile =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

      try {
        const devices = await navigator.mediaDevices?.enumerateDevices?.();
        const videoInputs = (devices || []).filter((d) => d.kind === 'videoinput');
        if (mounted) {
          setCanSwitchCamera(videoInputs.length > 1 || isTouchMobile);
        }
      } catch {
        if (mounted) setCanSwitchCamera(isTouchMobile);
      }
    };
    detectCameras();
    return () => {
      mounted = false;
    };
  }, []);

  // Call duration timer while connected (survives route navigation)
  useEffect(() => {
    if (callState !== 'connected' && callState !== 'reconnecting') {
      if (callState === 'idle' || callState === 'calling' || callState === 'ringing') {
        connectedAtRef.current = null;
        setCallDuration(0);
      }
      return;
    }

    if (!connectedAtRef.current) {
      connectedAtRef.current = Date.now();
    }

    const interval = setInterval(() => {
      setCallDuration(Math.floor((Date.now() - connectedAtRef.current) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [callState]);

  // Subtle audio tones for calling/ringing/incoming call
  useEffect(() => {
    if (incomingCall) {
      return startToneLoop('incoming');
    }
    if (callState === 'calling' || callState === 'ringing') {
      return startToneLoop('outgoing');
    }
    return undefined;
  }, [incomingCall, callState]);

  const cleanupMediaAndPeers = useCallback(() => {
    for (const pc of peersRef.current.values()) {
      try {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.oniceconnectionstatechange = null;
        pc.close();
      } catch {
        // ignore
      }
    }
    peersRef.current.clear();
    pendingIceRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStreams({});
    setParticipants([]);
    setIsMuted(false);
    setIsVideoOff(false);
    setTheaterMinimized(false);
    setWidgetCollapsed(false);
  }, []);

  const scheduleIdleReset = useCallback((delayMs = 2800) => {
    if (disconnectResetTimerRef.current) {
      clearTimeout(disconnectResetTimerRef.current);
    }
    disconnectResetTimerRef.current = setTimeout(() => {
      setCallState((prev) => (prev === 'disconnected' || prev === 'error' ? 'idle' : prev));
      setCallError('');
      setStatusNote('');
      setActiveCallId(null);
      setActiveCallRoomId(null);
      setActiveCallRoomTitle('');
    }, delayMs);
  }, []);

  // Only clean up media on logout (user becomes null) or app root teardown
  useEffect(() => {
    if (!user) {
      if (disconnectResetTimerRef.current) clearTimeout(disconnectResetTimerRef.current);
      cleanupMediaAndPeers();
      setActiveCallId(null);
      setActiveCallRoomId(null);
      setActiveCallRoomTitle('');
      setIncomingCall(null);
      setActiveCallsByRoom({});
      setCallState('idle');
      setCallError('');
      setStatusNote('');
    }
  }, [user, cleanupMediaAndPeers]);

  useEffect(() => {
    return () => {
      if (disconnectResetTimerRef.current) clearTimeout(disconnectResetTimerRef.current);
      if (activeCallIdRef.current) {
        getSocket()?.emit('call:end', { callId: activeCallIdRef.current });
      }
      cleanupMediaAndPeers();
    };
  }, [cleanupMediaAndPeers]);

  const acquireLocalMedia = useCallback(async (type, requestedFacing = 'user') => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera/microphone access requires HTTPS or localhost.');
    }

    const constraints =
      type === 'video'
        ? {
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: {
            facingMode: requestedFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        }
        : {
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        };

    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    localStreamRef.current = stream;
    setLocalStream(stream);
    setIsMuted(false);
    setIsVideoOff(type !== 'video');

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      const isTouchMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      setCanSwitchCamera(cams.length > 1 || isTouchMobile);
    } catch {
      // ignore
    }

    return stream;
  }, []);

  const flushPendingIceCandidates = useCallback(async (peerUserId, pc) => {
    const queue = pendingIceRef.current.get(peerUserId);
    if (!queue || queue.length === 0) return;
    pendingIceRef.current.delete(peerUserId);

    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }, []);

  const createPeerConnection = useCallback((peerUserId, callIdForPc) => {
    const uid = Number(peerUserId);
    const existing = peersRef.current.get(uid);
    if (existing) {
      return existing;
    }

    const pc = new RTCPeerConnection({ iceServers: buildIceServers() });

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      const socket = getSocket();
      socket?.emit('call:ice_candidate', {
        callId: callIdForPc,
        targetUserId: uid,
        candidate: event.candidate,
      });
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams || [];
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [uid]: stream }));
      } else {
        setRemoteStreams((prev) => {
          const current = prev[uid] || new MediaStream();
          if (!current.getTracks().some((t) => t.id === event.track.id)) {
            current.addTrack(event.track);
          }
          return { ...prev, [uid]: current };
        });
      }
    };

    const handleConnState = () => {
      const st = pc.connectionState || pc.iceConnectionState;
      if (st === 'connected' || st === 'completed') {
        const sock = getSocket();
        if (sock && !sock.connected) {
          setCallState('reconnecting');
          setStatusNote('Signaling offline — reconnecting...');
        } else {
          setCallState('connected');
          setStatusNote('');
          setCallError('');
        }
      } else if (st === 'disconnected') {
        setCallState('reconnecting');
        setStatusNote('Network unstable — attempting to reconnect...');
        try {
          if (typeof pc.restartIce === 'function') pc.restartIce();
        } catch {
          // ignore
        }
      } else if (st === 'failed') {
        setCallError('Connection lost due to a network interruption or firewall.');
        setCallState('reconnecting');
        try {
          if (typeof pc.restartIce === 'function') pc.restartIce();
        } catch {
          // ignore
        }
      }
    };

    pc.onconnectionstatechange = handleConnState;
    pc.oniceconnectionstatechange = handleConnState;

    peersRef.current.set(uid, pc);
    return pc;
  }, []);

  // Application-level Socket.IO signaling listeners (active across all routes)
  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    if (!socket) return;

    setSocketConnected(Boolean(socket.connected));

    const handleConnect = () => {
      setSocketConnected(true);
      if (activeCallIdRef.current && callStateRef.current === 'reconnecting') {
        const hasConnectedPeer = Array.from(peersRef.current.values()).some((pc) => {
          const st = pc.connectionState || pc.iceConnectionState;
          return st === 'connected' || st === 'completed';
        });
        if (hasConnectedPeer) {
          setCallState('connected');
          setStatusNote('');
        }
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
      if (activeCallIdRef.current && ACTIVE_CALL_STATES.includes(callStateRef.current)) {
        setCallState('reconnecting');
        setStatusNote('Signaling disconnected — attempting to reconnect...');
      }
    };

    const handleRoomStatus = (payload) => {
      const rid = Number(payload?.roomId);
      if (!rid) return;
      setActiveCallsByRoom((prev) => ({
        ...prev,
        [rid]: payload.activeCall || null,
      }));
    };

    const handleIncoming = (payload) => {
      if (!payload?.callId) return;

      if (ACTIVE_CALL_STATES.includes(callStateRef.current)) {
        socket.emit('call:reject', { callId: payload.callId, reason: 'busy' });
        return;
      }

      if (disconnectResetTimerRef.current) {
        clearTimeout(disconnectResetTimerRef.current);
      }

      setIncomingCall(payload);
      socket.emit('call:ringing', { callId: payload.callId });
    };

    const handleRinging = (payload) => {
      if (payload?.callId !== activeCallIdRef.current) return;
      setCallState((prev) => (prev === 'calling' ? 'ringing' : prev));
      setStatusNote(payload.userName ? `Ringing ${payload.userName}...` : 'Ringing...');
    };

    const handleParticipantJoined = async (payload) => {
      if (payload?.callId !== activeCallIdRef.current) return;
      setParticipants(payload.participants || []);
      setCallState((prev) => (prev === 'connected' ? 'connected' : 'connecting'));
      setStatusNote(`Connecting with ${payload.participant?.name || 'participant'}...`);
    };

    const handleOffer = async ({ callId, fromUserId, sdp }) => {
      if (callId !== activeCallIdRef.current) return;
      try {
        const pc = createPeerConnection(fromUserId, callId);
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIceCandidates(Number(fromUserId), pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('call:answer', {
          callId,
          targetUserId: Number(fromUserId),
          sdp: answer,
        });
      } catch (err) {
        console.error('[WebRTC] Failed to handle offer:', err);
        setCallError('Unable to establish media connection.');
      }
    };

    const handleAnswer = async ({ callId, fromUserId, sdp }) => {
      if (callId !== activeCallIdRef.current) return;
      const pc = peersRef.current.get(Number(fromUserId));
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingIceCandidates(Number(fromUserId), pc);
      } catch (err) {
        console.error('[WebRTC] Failed to handle answer:', err);
      }
    };

    const handleIceCandidate = async ({ callId, fromUserId, candidate }) => {
      if (callId !== activeCallIdRef.current || !candidate) return;
      const uid = Number(fromUserId);
      const pc = peersRef.current.get(uid);
      if (!pc || !pc.remoteDescription) {
        const list = pendingIceRef.current.get(uid) || [];
        list.push(candidate);
        pendingIceRef.current.set(uid, list);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore
      }
    };

    const handleMediaState = ({ callId, userId: peerUid, muted, videoOff }) => {
      if (callId !== activeCallIdRef.current) return;
      setParticipants((prev) =>
        prev.map((p) =>
          Number(p.id) === Number(peerUid) ? { ...p, muted, videoOff } : p
        )
      );
    };

    const handleRejected = ({ callId, userName, reason }) => {
      if (callId !== activeCallIdRef.current) return;
      if (reason === 'busy') {
        setStatusNote(`${userName || 'User'} is in another call.`);
      } else {
        setStatusNote(`${userName || 'Participant'} declined the call.`);
      }
    };

    const handleParticipantLeft = ({
      callId,
      userId: leftUid,
      userName,
      participants: nextList,
    }) => {
      if (callId !== activeCallIdRef.current) return;
      const pc = peersRef.current.get(Number(leftUid));
      if (pc) {
        pc.close();
        peersRef.current.delete(Number(leftUid));
      }
      setRemoteStreams((prev) => {
        const next = { ...prev };
        delete next[Number(leftUid)];
        return next;
      });
      setParticipants(nextList || []);
      setStatusNote(`${userName || 'Participant'} left the call.`);
    };

    const handleEnded = ({ callId, roomId: endedRoomId, reason, endedBy }) => {
      setIncomingCall((prev) => (prev?.callId === callId ? null : prev));
      if (endedRoomId) {
        setActiveCallsByRoom((prev) => ({
          ...prev,
          [Number(endedRoomId)]: null,
        }));
      }

      if (callId !== activeCallIdRef.current) return;
      cleanupMediaAndPeers();
      setCallState('disconnected');

      if (reason === 'no_answer') {
        setStatusNote('No answer — call timed out.');
      } else if (reason === 'declined') {
        setStatusNote(`${endedBy?.name || 'Participant'} declined the call.`);
      } else if (reason === 'busy') {
        setStatusNote('Participant is busy on another call.');
      } else if (reason === 'disconnected') {
        setStatusNote('Call disconnected.');
      } else {
        setStatusNote(endedBy?.name ? `Call ended by ${endedBy.name}.` : 'Call ended.');
      }
      scheduleIdleReset(3000);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('call:room_status', handleRoomStatus);
    socket.on('call:incoming', handleIncoming);
    socket.on('call:ringing', handleRinging);
    socket.on('call:participant_joined', handleParticipantJoined);
    socket.on('call:offer', handleOffer);
    socket.on('call:answer', handleAnswer);
    socket.on('call:ice_candidate', handleIceCandidate);
    socket.on('call:media_state', handleMediaState);
    socket.on('call:rejected', handleRejected);
    socket.on('call:participant_left', handleParticipantLeft);
    socket.on('call:ended', handleEnded);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('call:room_status', handleRoomStatus);
      socket.off('call:incoming', handleIncoming);
      socket.off('call:ringing', handleRinging);
      socket.off('call:participant_joined', handleParticipantJoined);
      socket.off('call:offer', handleOffer);
      socket.off('call:answer', handleAnswer);
      socket.off('call:ice_candidate', handleIceCandidate);
      socket.off('call:media_state', handleMediaState);
      socket.off('call:rejected', handleRejected);
      socket.off('call:participant_left', handleParticipantLeft);
      socket.off('call:ended', handleEnded);
    };
  }, [
    user,
    cleanupMediaAndPeers,
    createPeerConnection,
    flushPendingIceCandidates,
    scheduleIdleReset,
  ]);

  const setRoomActiveCall = useCallback((targetRoomId, activeCall) => {
    const rid = Number(targetRoomId);
    if (!rid) return;
    setActiveCallsByRoom((prev) => ({
      ...prev,
      [rid]: activeCall || null,
    }));
  }, []);

  const getRoomActiveCall = useCallback(
    (targetRoomId) => activeCallsByRoom[Number(targetRoomId)] || null,
    [activeCallsByRoom]
  );

  const startCall = useCallback(
    async ({ roomId, roomTitle = '', type = 'voice', targetUserId = null }) => {
      if (ACTIVE_CALL_STATES.includes(callStateRef.current)) {
        setCallError('You already have an active call. End it before starting a new one.');
        return;
      }

      const socket = getSocket();
      if (!socket || !socket.connected) {
        setCallError('Real-time connection is offline. Please wait for sync to reconnect.');
        setCallState('error');
        scheduleIdleReset(4000);
        return;
      }

      if (disconnectResetTimerRef.current) clearTimeout(disconnectResetTimerRef.current);
      setCallError('');
      setStatusNote('');
      setTheaterMinimized(false);
      setWidgetCollapsed(false);
      setCallType(type);
      setActiveCallRoomId(Number(roomId));
      setActiveCallRoomTitle(roomTitle || 'Watch Room');
      setCallState('calling');

      try {
        await acquireLocalMedia(type, 'user');
      } catch (err) {
        setCallError(getMediaErrorMessage(err, type));
        setCallState('error');
        scheduleIdleReset(6000);
        return;
      }

      socket.emit(
        'call:start',
        { roomId: Number(roomId), callType: type, targetUserId },
        (ack) => {
          if (!ack?.success) {
            cleanupMediaAndPeers();
            setCallError(ack?.message || 'Unable to start call.');
            setCallState('error');
            scheduleIdleReset(4500);
            return;
          }
          setActiveCallId(ack.call.callId);
          activeCallIdRef.current = ack.call.callId;
          setActiveCallRoomId(Number(ack.call.roomId));
          setActiveCallRoomTitle(ack.call.roomTitle || roomTitle || 'Watch Room');
          setParticipants(ack.call.participants || []);
          setCallState('calling');
          setStatusNote('Calling room participants...');
        }
      );
    },
    [acquireLocalMedia, cleanupMediaAndPeers, scheduleIdleReset]
  );

  const acceptCallById = useCallback(
    async (callPayload) => {
      if (!callPayload?.callId) return;
      const socket = getSocket();
      if (!socket) return;

      const targetRoomId = Number(callPayload.roomId);
      const type = callPayload.callType === 'video' ? 'video' : 'voice';
      if (disconnectResetTimerRef.current) clearTimeout(disconnectResetTimerRef.current);
      setIncomingCall(null);
      setCallError('');
      setTheaterMinimized(false);
      setWidgetCollapsed(false);
      setCallType(type);
      setActiveCallRoomId(targetRoomId);
      setActiveCallRoomTitle(callPayload.roomTitle || 'Watch Room');
      setCallState('connecting');
      setStatusNote('Connecting...');

      try {
        await acquireLocalMedia(type, 'user');
      } catch (err) {
        socket.emit('call:reject', { callId: callPayload.callId, reason: 'permission_denied' });
        setCallError(getMediaErrorMessage(err, type));
        setCallState('error');
        scheduleIdleReset(6000);
        return;
      }

      socket.emit(
        'call:accept',
        { callId: callPayload.callId, roomId: targetRoomId },
        async (ack) => {
          if (!ack?.success) {
            cleanupMediaAndPeers();
            setCallError(ack?.message || 'Call could not be joined.');
            setCallState('error');
            scheduleIdleReset(4000);
            return;
          }

          setActiveCallId(ack.call.callId);
          activeCallIdRef.current = ack.call.callId;
          setActiveCallRoomId(Number(ack.call.roomId));
          setActiveCallRoomTitle(ack.call.roomTitle || callPayload.roomTitle || 'Watch Room');
          setParticipants(ack.call.participants || []);

          const existingPeers = ack.existingParticipants || [];
          for (const peer of existingPeers) {
            try {
              const pc = createPeerConnection(peer.id, ack.call.callId);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              socket.emit('call:offer', {
                callId: ack.call.callId,
                targetUserId: Number(peer.id),
                sdp: offer,
              });
            } catch (err) {
              console.error('[WebRTC] Failed to create offer for peer:', peer.id, err);
            }
          }
        }
      );
    },
    [acquireLocalMedia, cleanupMediaAndPeers, createPeerConnection, scheduleIdleReset]
  );

  const acceptIncomingCall = useCallback(() => {
    if (incomingCall) {
      acceptCallById(incomingCall);
    }
  }, [incomingCall, acceptCallById]);

  const joinActiveCall = useCallback(
    (targetRoomId) => {
      const roomCall = getRoomActiveCall(targetRoomId);
      if (roomCall) {
        acceptCallById(roomCall);
      }
    },
    [getRoomActiveCall, acceptCallById]
  );

  const rejectIncomingCall = useCallback(() => {
    if (!incomingCall) return;
    const socket = getSocket();
    socket?.emit('call:reject', { callId: incomingCall.callId, reason: 'declined' });
    setIncomingCall(null);
  }, [incomingCall]);

  const endCall = useCallback(() => {
    const socket = getSocket();
    const cid = activeCallIdRef.current;
    const rid = activeCallRoomIdRef.current;
    if (cid && socket) {
      socket.emit('call:end', { callId: cid });
    }
    if (rid) {
      setActiveCallsByRoom((prev) => ({
        ...prev,
        [Number(rid)]: null,
      }));
    }
    cleanupMediaAndPeers();
    setActiveCallId(null);
    activeCallIdRef.current = null;
    setCallState('disconnected');
    setStatusNote('Call ended.');
    scheduleIdleReset(2200);
  }, [cleanupMediaAndPeers, scheduleIdleReset]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);

    if (activeCallIdRef.current) {
      getSocket()?.emit('call:media_state', {
        callId: activeCallIdRef.current,
        muted: nextMuted,
        videoOff: isVideoOff,
      });
    }
  }, [isMuted, isVideoOff]);

  const toggleVideo = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;

    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) return;

    const nextOff = !isVideoOff;
    videoTracks.forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsVideoOff(nextOff);

    if (activeCallIdRef.current) {
      getSocket()?.emit('call:media_state', {
        callId: activeCallIdRef.current,
        muted: isMuted,
        videoOff: nextOff,
      });
    }
  }, [isMuted, isVideoOff]);

  const switchCamera = useCallback(async () => {
    if (callTypeRef.current !== 'video' || !localStreamRef.current) return;
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';

    try {
      const newStream = await navigator.mediaDevices
        .getUserMedia({
          video: {
            facingMode: { exact: nextFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        })
        .catch(() =>
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: nextFacing },
            audio: false,
          })
        );

      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      newVideoTrack.enabled = !isVideoOff;

      const oldTracks = localStreamRef.current.getVideoTracks();
      oldTracks.forEach((t) => {
        localStreamRef.current.removeTrack(t);
        t.stop();
      });
      localStreamRef.current.addTrack(newVideoTrack);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));

      for (const pc of peersRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(newVideoTrack);
        }
      }

      setFacingMode(nextFacing);
    } catch (err) {
      setCallError(getMediaErrorMessage(err, 'video'));
    }
  }, [facingMode, isVideoOff]);

  const dismissCallBanner = useCallback(() => {
    if (disconnectResetTimerRef.current) clearTimeout(disconnectResetTimerRef.current);
    setCallState('idle');
    setCallError('');
    setStatusNote('');
    setActiveCallId(null);
    setActiveCallRoomId(null);
    setActiveCallRoomTitle('');
  }, []);

  return (
    <CallContext.Provider
      value={{
        callState,
        callType,
        activeCallId,
        activeCallRoomId,
        activeCallRoomTitle,
        incomingCall,
        participants,
        remoteStreams,
        localStream,
        isMuted,
        isVideoOff,
        facingMode,
        canSwitchCamera,
        callDuration,
        callError,
        statusNote,
        socketConnected,
        theaterMinimized,
        setTheaterMinimized,
        widgetCollapsed,
        setWidgetCollapsed,
        isRoomFullscreen,
        setIsRoomFullscreen,
        setRoomActiveCall,
        getRoomActiveCall,
        startCall,
        acceptIncomingCall,
        joinActiveCall,
        rejectIncomingCall,
        endCall,
        toggleMute,
        toggleVideo,
        switchCamera,
        dismissCallBanner,
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export const useCall = () => {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside CallProvider');
  }
  return ctx;
};
