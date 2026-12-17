import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  FastForward,
  Film,
  Info,
  LogOut,
  Maximize,
  Minimize,
  MessageSquare,
  Pause,
  Phone,
  Play,
  Power,
  RefreshCw,
  Rewind,
  Send,
  Tv,
  Upload,
  UserMinus,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  AlertCircle,
  ShieldAlert,
  UserPlus,
  UserCheck,
  X,
} from 'lucide-react';
import api, { getVideoStreamUrl } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import {
  formatDuration,
  formatFileSize,
  formatTimeOnly,
  getInitials,
} from '../utils/format';
import { CINEMA_IMAGES } from '../assets/images';
import CinemaLoader from '../components/CinemaLoader';
import CallOverlay from '../components/CallOverlay';
import VideoOverlayControls from '../components/VideoOverlayControls';
import YouTubeSyncPlayer from '../components/YouTubeSyncPlayer';
import StreamingPlatformHub from '../components/StreamingPlatformHub';
import PlatformLogo from '../components/PlatformLogo';
import { PLATFORM_BY_ID } from '../utils/streamingPlatforms';
import { useFullscreenPlayer } from '../hooks/useFullscreenPlayer';
import { useWebRTCCall } from '../hooks/useWebRTCCall';
import { copyToClipboard } from '../utils/clipboard';

export default function RoomPage() {
  const { roomId } = useParams();
  const { user } = useAuth();
  const {
    buddies,
    inviteBuddyToRoom,
    sendBuddyRequest,
    respondBuddyRequest,
    getRelationshipWith,
  } = useBuddies();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const playerContainerRef = useRef(null);
  const mediaSectionRef = useRef(null);
  const chatEndRef = useRef(null);
  const playbackStateRef = useRef(null);
  const lastProgressSaveRef = useRef(0);
  const lastWatchTickRef = useRef(Date.now());
  const hasWatchedCurrentVideoRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [videos, setVideos] = useState([]);
  const [playbackState, setPlaybackState] = useState(null);
  const [readiness, setReadiness] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [rejoinRequests, setRejoinRequests] = useState([]);
  const [isCreator, setIsCreator] = useState(false);

  const [socketConnected, setSocketConnected] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const activeTabRef = useRef('chat');
  const [activeMediaTab, setActiveMediaTab] = useState('queue');
  const [unreadChat, setUnreadChat] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const sendingChatRef = useRef(false);
  const [chatError, setChatError] = useState('');
  const [actionError, setActionError] = useState('');
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);

  // Video player UI state
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  // Upload state
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  // Copy feedback
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copyToast, setCopyToast] = useState('');
  const [copiedExternalUrl, setCopiedExternalUrl] = useState(false);

  // Streaming platform integration state
  const [platformSubmitting, setPlatformSubmitting] = useState(false);
  const [platformError, setPlatformError] = useState('');
  const [platformSuccess, setPlatformSuccess] = useState('');

  // Direct buddy invite modal
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [invitedBuddyIds, setInvitedBuddyIds] = useState(() => new Set());
  const [invitingBuddyId, setInvitingBuddyId] = useState(null);
  const [inviteBuddyFeedback, setInviteBuddyFeedback] = useState({ type: '', text: '' });
  const [buddyActionBusyId, setBuddyActionBusyId] = useState(null);

  // Forced exit modal (removed or closed)
  const [terminationModal, setTerminationModal] = useState(null);

  const {
    isFullscreen,
    controlsVisible,
    skipFeedback,
    toggleFullscreen,
    showControlsTemporarily,
    handleVideoSurfaceTap,
  } = useFullscreenPlayer(playerContainerRef, Boolean(playbackState?.is_playing));

  const {
    callState,
    callType,
    incomingCall,
    roomActiveCall,
    participants: callParticipants,
    remoteStreams,
    localStream,
    isMuted: isCallMuted,
    isVideoOff,
    facingMode,
    canSwitchCamera,
    callDuration,
    callError,
    statusNote,
    setRoomActiveCall,
    startCall,
    acceptIncomingCall,
    joinActiveCall,
    rejectIncomingCall,
    endCall,
    toggleMute: toggleCallMute,
    toggleVideo: toggleCallVideo,
    switchCamera,
    dismissCallBanner,
  } = useWebRTCCall({ roomId, user });

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const showNotice = useCallback((msg) => {
    setSyncNotice(msg);
    setTimeout(() => {
      setSyncNotice((prev) => (prev === msg ? '' : prev));
    }, 3000);
  }, []);

  const savePersonalProgress = useCallback(
    async (force = false) => {
      const el = videoRef.current;
      const state = playbackStateRef.current;
      if (!el || !state?.video_id || !hasWatchedCurrentVideoRef.current) return;

      const now = Date.now();
      if (!force && now - lastProgressSaveRef.current < 10000) return;

      const delta = !el.paused
        ? Math.max(0, Math.round((now - lastWatchTickRef.current) / 1000))
        : 0;
      lastProgressSaveRef.current = now;
      lastWatchTickRef.current = now;

      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : null;
      try {
        await api.post('/history/progress', {
          videoId: state.video_id,
          roomId: Number(roomId),
          positionSeconds: el.currentTime || 0,
          durationSeconds: dur,
          watchedDeltaSeconds: delta,
          isCompleted: Boolean(dur && dur > 5 && el.currentTime / dur >= 0.95),
        });
      } catch {
        // Non-blocking
      }
    },
    [roomId]
  );

  const applySyncedState = useCallback(
    (incoming) => {
      if (!incoming) return;
      const prevVideoId = playbackStateRef.current?.video_id;
      playbackStateRef.current = incoming;
      setPlaybackState(incoming);

      if (incoming.actorName && incoming.action && incoming.action !== 'sync') {
        const label =
          incoming.action === 'play'
            ? 'started playback'
            : incoming.action === 'pause'
            ? 'paused'
            : incoming.action === 'seek'
            ? `seeked to ${formatDuration(incoming.position_seconds)}`
            : incoming.action === 'select_platform'
            ? `shared ${incoming.platform_name || 'a streaming link'}`
            : 'changed the video';
        showNotice(`${incoming.actorName} ${label}`);
      }

      const el = videoRef.current;
      if (incoming.source_type === 'external') {
        if (el && !el.paused) {
          el.pause();
          savePersonalProgress(true);
        }
        setAutoplayBlocked(false);
        return;
      }

      if (!el || !incoming.video_id) return;

      if (prevVideoId !== incoming.video_id) {
        hasWatchedCurrentVideoRef.current = false;
        setAutoplayBlocked(false);
        return;
      }

      const basePos =
        incoming.computed_position_seconds !== undefined
          ? Number(incoming.computed_position_seconds)
          : Number(incoming.position_seconds || 0);
      const serverTs = Number(incoming.server_timestamp || Date.now());
      const networkLag = incoming.is_playing ? Math.max(0, (Date.now() - serverTs) / 1000) : 0;
      const targetPos = basePos + networkLag;

      if (Number.isFinite(targetPos) && Math.abs(el.currentTime - targetPos) > 0.75) {
        el.currentTime = Math.min(targetPos, el.duration || targetPos);
        setCurrentTime(el.currentTime);
      }

      if (incoming.is_playing) {
        hasWatchedCurrentVideoRef.current = true;
        lastWatchTickRef.current = Date.now();
        if (el.paused) {
          el.play()
            .then(() => setAutoplayBlocked(false))
            .catch(() => {
              setAutoplayBlocked(true);
            });
        }
      } else if (!el.paused) {
        el.pause();
        savePersonalProgress(true);
      }
    },
    [savePersonalProgress, showNotice]
  );

  // Initial room fetch
  useEffect(() => {
    let active = true;
    const loadRoom = async () => {
      try {
        const { data } = await api.get(`/rooms/${roomId}`);
        if (!active) return;
        setRoom(data.room);
        setMembers(data.members || []);
        setVideos(data.videos || []);
        setReadiness(data.readiness || []);
        setChatMessages(data.chatMessages || []);
        setRejoinRequests(data.rejoinRequests || []);
        setIsCreator(Boolean(data.isCreator));
        playbackStateRef.current = data.playbackState;
        setPlaybackState(data.playbackState);
        if (data.playbackState?.source_type === 'external') {
          setActiveMediaTab('platforms');
        }
      } catch (err) {
        if (!active) return;
        setPageError(err.response?.data?.message || 'Unable to load watching room.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadRoom();
    return () => {
      active = false;
    };
  }, [roomId]);

  // Socket.IO connection & real-time events
  useEffect(() => {
    if (!room || pageError) return;
    const socket = getSocket();
    if (!socket) return;

    let cancelled = false;
    let hasJoinedSocket = false;
    let joinTimer = null;
    let retryTimer = null;

    const joinChannel = () => {
      if (cancelled) return;
      socket.emit('room:join', { roomId: Number(roomId) }, (ack) => {
        if (cancelled) {
          if (ack?.success) {
            socket.emit('room:leave', { roomId: Number(roomId) });
          }
          return;
        }
        if (ack?.success) {
          hasJoinedSocket = true;
          setSocketConnected(true);
          if (ack.members) setMembers(ack.members);
          if (ack.readiness) setReadiness(ack.readiness);
          if (ack.playbackState) applySyncedState(ack.playbackState);
          if (ack.activeCall !== undefined) setRoomActiveCall(ack.activeCall);
        } else {
          setSocketConnected(false);
          retryTimer = setTimeout(() => {
            if (!cancelled && socket.connected) joinChannel();
          }, 2000);
        }
      });
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleMembersUpdated = (payload) => {
      if (Number(payload.roomId) === Number(roomId)) {
        setMembers(payload.members || []);
      }
    };

    const handleVideosUpdated = (payload) => {
      if (Number(payload.roomId) === Number(roomId)) {
        setVideos(payload.videos || []);
      }
    };

    const handlePlaybackSync = (payload) => {
      if (Number(payload?.room_id) === Number(roomId)) {
        applySyncedState(payload);
      }
    };

    const handleReadinessUpdated = (payload) => {
      if (Number(payload.roomId) === Number(roomId)) {
        setReadiness(payload.readiness || []);
      }
    };

    const handleChatMessage = (msg) => {
      if (Number(msg.room_id) === Number(roomId)) {
        setChatMessages((prev) =>
          prev.some((item) => Number(item.id) === Number(msg.id)) ? prev : [...prev, msg]
        );
        if (activeTabRef.current !== 'chat') {
          setUnreadChat((c) => c + 1);
        }
      }
    };

    const handleMemberRemoved = (payload) => {
      if (Number(payload.roomId) === Number(roomId)) {
        savePersonalProgress(true);
        setTerminationModal({
          title: 'Removed From Room',
          message: payload.message || 'You have been removed from this room by the host.',
          actionLabel: 'Back to Dashboard',
          actionTo: '/dashboard',
        });
      }
    };

    const handleRoomClosed = (payload) => {
      if (Number(payload.roomId) === Number(roomId)) {
        savePersonalProgress(true);
        setTerminationModal({
          title: 'Room Closed',
          message:
            payload.message ||
            'The host closed this room. Uploaded videos remain available in Watch History for 7 days.',
          actionLabel: 'Go to Replay Vault',
          actionTo: '/history',
        });
      }
    };

    const handleRejoinRequestsUpdated = (payload) => {
      if (Number(payload.roomId) === Number(roomId)) {
        setRejoinRequests(payload.rejoinRequests || []);
      }
    };

    socket.on('connect', joinChannel);
    socket.on('disconnect', handleDisconnect);
    socket.on('room:members_updated', handleMembersUpdated);
    socket.on('room:videos_updated', handleVideosUpdated);
    socket.on('playback:sync', handlePlaybackSync);
    socket.on('readiness:updated', handleReadinessUpdated);
    socket.on('chat:message', handleChatMessage);
    socket.on('room:member_removed', handleMemberRemoved);
    socket.on('room:closed', handleRoomClosed);
    socket.on('room:rejoin_requests_updated', handleRejoinRequestsUpdated);

    if (socket.connected) {
      joinTimer = setTimeout(joinChannel, 0);
    }

    return () => {
      cancelled = true;
      if (joinTimer) clearTimeout(joinTimer);
      if (retryTimer) clearTimeout(retryTimer);
      savePersonalProgress(true);
      if (hasJoinedSocket) {
        socket.emit('room:leave', { roomId: Number(roomId) });
      }
      socket.off('connect', joinChannel);
      socket.off('disconnect', handleDisconnect);
      socket.off('room:members_updated', handleMembersUpdated);
      socket.off('room:videos_updated', handleVideosUpdated);
      socket.off('playback:sync', handlePlaybackSync);
      socket.off('readiness:updated', handleReadinessUpdated);
      socket.off('chat:message', handleChatMessage);
      socket.off('room:member_removed', handleMemberRemoved);
      socket.off('room:closed', handleRoomClosed);
      socket.off('room:rejoin_requests_updated', handleRejoinRequestsUpdated);
    };
  }, [room?.id, pageError, roomId, applySyncedState, savePersonalProgress]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, activeTab]);

  // Periodic drift correction heartbeat every 4s while playing
  useEffect(() => {
    const timer = setInterval(() => {
      const el = videoRef.current;
      const st = playbackStateRef.current;
      if (!el || !st || !st.is_playing || !st.video_id) return;

      const basePos =
        st.computed_position_seconds !== undefined
          ? Number(st.computed_position_seconds)
          : Number(st.position_seconds || 0);
      const elapsed = Math.max(0, (Date.now() - Number(st.server_timestamp || Date.now())) / 1000);
      const expected = basePos + elapsed;
      if (Math.abs(el.currentTime - expected) > 1.5 && Number.isFinite(el.duration)) {
        el.currentTime = Math.min(expected, el.duration);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  const currentVideo = videos.find((v) => v.id === playbackState?.video_id) || null;
  const myReadiness = readiness.find((r) => Number(r.user_id) === Number(user?.id));
  const readyCount = readiness.filter((r) => r.is_ready).length;

  const handleToggleReady = () => {
    if (!playbackState?.video_id) return;
    const socket = getSocket();
    socket?.emit('playback:ready', {
      roomId: Number(roomId),
      videoId: playbackState.video_id,
      isReady: !myReadiness?.is_ready,
    });
  };

  const handlePlaybackAction = (action, customPosition) => {
    const socket = getSocket();
    const el = videoRef.current;
    if (!socket || !playbackState?.video_id) return;

    hasWatchedCurrentVideoRef.current = true;
    const pos = customPosition !== undefined ? customPosition : el?.currentTime || 0;

    if (action === 'play' && el && el.paused) {
      el.play()
        .then(() => setAutoplayBlocked(false))
        .catch(() => {});
    }

    socket.emit('playback:action', {
      roomId: Number(roomId),
      action,
      positionSeconds: pos,
    });
  };

  const handleExternalPlaybackAction = useCallback(
    (action, positionSeconds = 0) => {
      const socket = getSocket();
      if (!socket) return;
      socket.emit('playback:action', {
        roomId: Number(roomId),
        action,
        positionSeconds,
      });
    },
    [roomId]
  );

  const handleSharePlatformLink = async ({ platformId, url, title }) => {
    setPlatformError('');
    setPlatformSuccess('');
    setPlatformSubmitting(true);

    const socket = getSocket();
    if (socket && socket.connected) {
      return new Promise((resolve) => {
        socket.emit(
          'room:set_platform_link',
          { roomId: Number(roomId), platformId, url, title },
          (ack) => {
            setPlatformSubmitting(false);
            if (ack?.success) {
              if (ack.playbackState) applySyncedState(ack.playbackState);
              setPlatformSuccess(
                `${ack.platform?.name || 'Platform'} link shared with everyone in the room.`
              );
              setTimeout(() => setPlatformSuccess(''), 3500);
              resolve(true);
            } else {
              setPlatformError(ack?.message || 'Failed to share streaming link.');
              resolve(false);
            }
          }
        );
      });
    }

    try {
      const { data } = await api.post(`/rooms/${roomId}/platform-link`, {
        platformId,
        url,
        title,
      });
      if (data.playbackState) applySyncedState(data.playbackState);
      setPlatformSuccess(
        `${data.platform?.name || 'Platform'} link shared with everyone in the room.`
      );
      setTimeout(() => setPlatformSuccess(''), 3500);
      return true;
    } catch (err) {
      setPlatformError(err.response?.data?.message || 'Failed to share streaming link.');
      return false;
    } finally {
      setPlatformSubmitting(false);
    }
  };

  const handleCopyExternalUrl = async (url) => {
    if (!url) return;
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedExternalUrl(true);
      showCopySuccessToast('Copied Successfully!');
      setTimeout(() => setCopiedExternalUrl(false), 2200);
    }
  };

  const handleRelativeSeek = (deltaSeconds) => {
    const el = videoRef.current;
    if (!el || !playbackState?.video_id) return;
    const maxDur =
      Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration || 0;
    const rawTarget = (el.currentTime || 0) + deltaSeconds;
    const clampedTarget =
      maxDur > 0 ? Math.min(maxDur, Math.max(0, rawTarget)) : Math.max(0, rawTarget);
    el.currentTime = clampedTarget;
    setCurrentTime(clampedTarget);
    handlePlaybackAction('seek', clampedTarget);
  };

  const handleManualPlay = () => {
    const el = videoRef.current;
    if (!el) return;
    hasWatchedCurrentVideoRef.current = true;
    el.play()
      .then(() => {
        setAutoplayBlocked(false);
        const socket = getSocket();
        socket?.emit('playback:sync_request', { roomId: Number(roomId) });
      })
      .catch(() => {});
  };

  const handleSelectVideo = (videoId) => {
    savePersonalProgress(true);
    const socket = getSocket();
    socket?.emit('room:select_video', { roomId: Number(roomId), videoId });
  };

  const handleUploadVideo = async (e) => {
    e.preventDefault();
    if (!uploadFile) {
      setUploadError('Please choose a video file first.');
      return;
    }

    setUploadError('');
    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('video', uploadFile);
    if (uploadTitle.trim()) {
      formData.append('title', uploadTitle.trim());
    }

    try {
      const { data } = await api.post(`/rooms/${roomId}/videos`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      setUploadFile(null);
      setUploadTitle('');
      setUploadProgress(0);
      if (data.video) {
        setVideos((prev) =>
          prev.some((v) => v.id === data.video.id) ? prev : [data.video, ...prev]
        );
      }
      if (data.playbackState) {
        applySyncedState(data.playbackState);
      }
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Video upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const sendChatText = (rawText, { clearInput = false } = {}) => {
    if (sendingChatRef.current) return;
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return;

    const socket = getSocket();
    if (!socket) return;

    sendingChatRef.current = true;
    setSendingChat(true);
    setChatError('');
    if (clearInput) setChatInput('');

    const clientMessageId = `${user?.id || 'u'}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    const safetyTimer = setTimeout(() => {
      sendingChatRef.current = false;
      setSendingChat(false);
    }, 4000);

    socket.emit(
      'chat:send',
      { roomId: Number(roomId), message: trimmed, clientMessageId },
      (ack) => {
        clearTimeout(safetyTimer);
        sendingChatRef.current = false;
        setSendingChat(false);

        if (!ack?.success) {
          setChatError(ack?.message || 'Unable to send message. Please try again.');
          if (clearInput) {
            setChatInput((prev) => (prev ? prev : trimmed));
          }
          return;
        }

        if (ack.chatMessage) {
          setChatMessages((prev) =>
            prev.some((item) => Number(item.id) === Number(ack.chatMessage.id))
              ? prev
              : [...prev, ack.chatMessage]
          );
        }
      }
    );
  };

  const handleSendChat = (e) => {
    e.preventDefault();
    if (e.nativeEvent?.isComposing) return;
    sendChatText(chatInput, { clearInput: true });
  };

  const handleRemoveMember = async (targetUserId, targetName) => {
    if (!window.confirm(`Remove ${targetName} from this room?`)) return;
    setActionError('');
    try {
      await api.delete(`/rooms/${roomId}/members/${targetUserId}`);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to remove member.');
    }
  };

  const handleReviewRejoin = async (requestId, decision) => {
    setActionError('');
    try {
      const { data } = await api.post(`/rooms/${roomId}/rejoin-requests/${requestId}/review`, {
        decision,
      });
      setRejoinRequests(data.rejoinRequests || []);
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to review request.');
    }
  };

  const handleLeaveRoom = async () => {
    await savePersonalProgress(true);
    try {
      await api.post(`/rooms/${roomId}/leave`);
    } catch {
      // ignore
    }
    navigate('/dashboard');
  };

  const handleConfirmCloseRoom = async () => {
    setClosingRoom(true);
    setActionError('');
    await savePersonalProgress(true);
    try {
      await api.post(`/rooms/${roomId}/close`);
      navigate('/history');
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to close room.');
      setCloseConfirmOpen(false);
    } finally {
      setClosingRoom(false);
    }
  };

  const jumpToMediaTab = (tab) => {
    setActiveMediaTab(tab);
    mediaSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const showCopySuccessToast = (msg) => {
    setCopyToast(msg);
    setTimeout(() => {
      setCopyToast((prev) => (prev === msg ? '' : prev));
    }, 2500);
  };

  const handleCopyCode = async () => {
    if (!room?.room_code) return;
    const ok = await copyToClipboard(room.room_code);
    if (ok) {
      setCopiedCode(true);
      showCopySuccessToast('Copied Successfully!');
      setTimeout(() => setCopiedCode(false), 2200);
    }
  };

  const handleCopyInvite = async () => {
    if (!room?.invite_token) return;
    const inviteUrl = `${window.location.origin}/join/${room.invite_token}`;
    const ok = await copyToClipboard(inviteUrl);
    if (ok) {
      setCopiedInvite(true);
      showCopySuccessToast('Copied Successfully!');
      setTimeout(() => setCopiedInvite(false), 2200);
    }
  };

  const handleInviteBuddy = async (buddy) => {
    setInviteBuddyFeedback({ type: '', text: '' });
    setInvitingBuddyId(buddy.user_id);
    try {
      const res = await inviteBuddyToRoom(room.id, buddy.user_id);
      setInvitedBuddyIds((prev) => {
        const next = new Set(prev);
        next.add(Number(buddy.user_id));
        return next;
      });
      setInviteBuddyFeedback({
        type: 'success',
        text: res.message || `Direct invite sent to ${buddy.name}!`,
      });
    } catch (err) {
      setInviteBuddyFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Failed to invite buddy.',
      });
    } finally {
      setInvitingBuddyId(null);
    }
  };

  const handleMemberBuddyAction = async (memberUserId, rel) => {
    setBuddyActionBusyId(memberUserId);
    try {
      if (rel.status === 'none') {
        await sendBuddyRequest(memberUserId);
      } else if (rel.status === 'pending_incoming' && rel.friendshipId) {
        await respondBuddyRequest(rel.friendshipId, 'accept');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Buddy action failed.');
    } finally {
      setBuddyActionBusyId(null);
    }
  };

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    setDuration(el.duration || 0);

    const st = playbackStateRef.current;
    if (st && st.video_id) {
      if (!currentVideo?.duration_seconds && Number.isFinite(el.duration) && el.duration > 0) {
        api.patch(`/videos/${st.video_id}/duration`, { durationSeconds: el.duration }).catch(() => {});
      }

      const basePos =
        st.computed_position_seconds !== undefined
          ? Number(st.computed_position_seconds)
          : Number(st.position_seconds || 0);
      const lag = st.is_playing
        ? Math.max(0, (Date.now() - Number(st.server_timestamp || Date.now())) / 1000)
        : 0;
      const targetPos = basePos + lag;
      if (targetPos > 0 && Number.isFinite(el.duration)) {
        el.currentTime = Math.min(targetPos, el.duration);
        setCurrentTime(el.currentTime);
      }

      if (st.is_playing) {
        hasWatchedCurrentVideoRef.current = true;
        el.play()
          .then(() => setAutoplayBlocked(false))
          .catch(() => setAutoplayBlocked(true));
      }
    }
  };

  if (loading) {
    return <CinemaLoader label="Powering up your sync room..." minHeight="min-h-[75vh]" />;
  }

  if (pageError || !room) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 text-center">
          <ShieldAlert className="mx-auto h-11 w-11 text-cyan-400" />
          <h1 className="font-display mt-4 text-xl font-bold text-white">Room Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-400">{pageError || 'Room could not be opened.'}</p>
          <Link
            to="/dashboard"
            className="btn-electric-primary mt-6 inline-block rounded-xl px-6 py-2.5 text-sm font-bold text-white"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      {/* Real-Time Voice & Video Calling Overlay */}
      <CallOverlay
        user={user}
        callState={callState}
        callType={callType}
        incomingCall={incomingCall}
        participants={callParticipants}
        remoteStreams={remoteStreams}
        localStream={localStream}
        isMuted={isCallMuted}
        isVideoOff={isVideoOff}
        facingMode={facingMode}
        canSwitchCamera={canSwitchCamera}
        callDuration={callDuration}
        callError={callError}
        statusNote={statusNote}
        onAcceptIncoming={acceptIncomingCall}
        onRejectIncoming={rejectIncomingCall}
        onEndCall={endCall}
        onToggleMute={toggleCallMute}
        onToggleVideo={toggleCallVideo}
        onSwitchCamera={switchCamera}
        onDismissBanner={dismissCallBanner}
      />

      {/* Electric-blue cinema ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-cover bg-center opacity-25 blur-xl"
        style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-gradient-to-b from-[#02040a]/45 to-[#02040a]"
      />

      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
        {/* Termination Modal */}
        {terminationModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
            <div className="glass-panel animate-scale-pop relative w-full max-w-md overflow-hidden rounded-3xl p-7 text-center">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 to-cyan-300" />
              <ShieldAlert className="mx-auto h-11 w-11 text-cyan-400" />
              <h2 className="font-display mt-3 text-xl font-bold text-white">
                {terminationModal.title}
              </h2>
              <p className="mt-2 text-sm text-slate-300">{terminationModal.message}</p>
              <button
                onClick={() => navigate(terminationModal.actionTo, { replace: true })}
                className="btn-electric-primary mt-6 w-full rounded-xl py-3 text-sm font-bold text-white"
              >
                {terminationModal.actionLabel}
              </button>
            </div>
          </div>
        )}

        {/* Close Room Confirmation Modal */}
        {closeConfirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
            <div className="glass-panel animate-scale-pop relative w-full max-w-md overflow-hidden rounded-3xl p-6">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-500 to-amber-400" />
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/20 text-red-300 ring-1 ring-red-400/40">
                  <Power className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-white">Close Watch Room?</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    This will end the live session for everyone in the room. Uploaded videos will
                    remain available in Watch History for 7 days.
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCloseConfirmOpen(false)}
                  disabled={closingRoom}
                  className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  Keep Watching
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCloseRoom}
                  disabled={closingRoom}
                  className="rounded-xl border border-red-400/50 bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
                >
                  {closingRoom ? 'Closing...' : 'Yes, Close Room'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Invite Buddy Modal */}
        {inviteModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
            <div className="glass-panel animate-scale-pop relative w-full max-w-md overflow-hidden rounded-3xl p-6">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 to-cyan-300" />
              <div className="flex items-center justify-between border-b border-cyan-400/15 pb-3.5">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-base font-bold text-white">
                    <UserPlus className="h-4 w-4 text-cyan-300" />
                    Summon Squad Directly
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    They get an instant pop-in join prompt—zero codes needed.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setInviteModalOpen(false);
                    setInviteBuddyFeedback({ type: '', text: '' });
                  }}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-500/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {inviteBuddyFeedback.text && (
                <div
                  className={`mt-3 rounded-xl border p-2.5 text-xs ${
                    inviteBuddyFeedback.type === 'error'
                      ? 'border-red-500/40 bg-red-950/45 text-red-200'
                      : 'border-cyan-400/40 bg-blue-950/50 text-cyan-100'
                  }`}
                >
                  {inviteBuddyFeedback.text}
                </div>
              )}

              <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {buddies.length === 0 ? (
                  <div className="glass-inset rounded-2xl border-dashed border-cyan-400/25 p-6 text-center">
                    <Users className="mx-auto h-7 w-7 text-cyan-400/70" />
                    <p className="mt-2 text-xs font-semibold text-slate-200">
                      No squad members added yet
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Add friends on the Squad page first to invite them with one click.
                    </p>
                    <Link
                      to="/buddies"
                      className="btn-electric-primary mt-3 inline-block rounded-lg px-4 py-1.5 text-xs font-bold text-white"
                    >
                      Go to Squad
                    </Link>
                  </div>
                ) : (
                  buddies.map((buddy) => {
                    const alreadyInRoom = members.some(
                      (m) => Number(m.user_id) === Number(buddy.user_id)
                    );
                    const alreadyInvited = invitedBuddyIds.has(Number(buddy.user_id));
                    const isInviting = invitingBuddyId === buddy.user_id;

                    return (
                      <div
                        key={buddy.user_id}
                        className="glass-inset flex items-center justify-between gap-3 rounded-xl p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/25 text-xs font-bold text-cyan-100">
                            {buddy.avatar ? (
                              <img
                                src={buddy.avatar}
                                alt={buddy.name}
                                className="h-full w-full rounded-full object-cover"
                              />
                            ) : (
                              getInitials(buddy.name)
                            )}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#030610] ${
                                buddy.is_online ? 'bg-cyan-400' : 'bg-slate-600'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">
                              {buddy.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {buddy.is_online ? 'Online' : 'Offline'}
                            </p>
                          </div>
                        </div>

                        {alreadyInRoom ? (
                          <span className="shrink-0 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                            In Room
                          </span>
                        ) : (
                          <button
                            onClick={() => handleInviteBuddy(buddy)}
                            disabled={isInviting || members.length >= room.max_members}
                            className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                              alreadyInvited
                                ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                : 'btn-electric-primary text-white'
                            } disabled:opacity-50`}
                          >
                            {isInviting ? 'Sending...' : alreadyInvited ? 'Invited ✓' : 'Invite'}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* Room Top Control Bar */}
        <div className="glass-panel mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-lg font-bold text-white sm:text-xl">
                {room.title}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  socketConnected
                    ? 'bg-cyan-500/15 text-cyan-200 ring-1 ring-cyan-400/40'
                    : 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/40'
                }`}
              >
                {socketConnected ? (
                  <Wifi className="h-3 w-3 animate-pulse text-cyan-300" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                {socketConnected ? 'Synced' : 'Reconnecting'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Hosted by <span className="font-medium text-cyan-200">{room.creator_name}</span> ·{' '}
              {members.length}/{room.max_members} seats
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {copyToast && (
              <span className="animate-scale-pop inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 shadow-[0_0_20px_-6px_rgba(52,211,153,0.65)]">
                <Check className="h-3.5 w-3.5 text-emerald-300" />
                {copyToast}
              </span>
            )}

            <button
              type="button"
              onClick={handleCopyCode}
              className="glass-inset font-cyber inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-cyan-200 transition hover:border-cyan-400/50"
              title="Copy Room Code"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-cyan-400" />
              )}
              {copiedCode ? 'Copied!' : room.room_code}
            </button>

            <button
              type="button"
              onClick={() => {
                setInviteBuddyFeedback({ type: '', text: '' });
                setInviteModalOpen(true);
              }}
              className="btn-electric-cyan inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-cyan-100"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Invite Friend
            </button>

            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-400/35 bg-blue-950/50 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
            >
              {copiedInvite ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedInvite ? 'Link Copied!' : 'Copy Invite Link'}
            </button>

            <button
              onClick={handleLeaveRoom}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>

            {isCreator && (
              <button
                onClick={() => setCloseConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2 text-xs font-bold text-red-200 transition hover:border-red-400/70 hover:bg-red-900/60"
              >
                <Power className="h-3.5 w-3.5" />
                Close Room
              </button>
            )}
          </div>
        </div>

        {actionError && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-red-500/40 bg-red-950/45 px-4 py-3 text-xs text-red-200">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              {actionError}
            </span>
            <button
              type="button"
              onClick={() => setActionError('')}
              className="rounded p-1 text-red-300 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Layout: Theater + Sidebar */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left/Center Theater & Video Library */}
          <div className="space-y-5 lg:col-span-8">
            {/* Synchronized Player Card */}
            <div
              ref={playerContainerRef}
              onMouseMove={showControlsTemporarily}
              onTouchStart={showControlsTemporarily}
              className={`cinema-player-container overflow-hidden bg-black ${
                isFullscreen
                  ? 'fixed inset-0 z-[100] m-0 flex h-[100dvh] w-screen items-center justify-center rounded-none border-0'
                  : 'glass-panel rounded-3xl border border-cyan-400/30 shadow-[0_28px_80px_-18px_rgba(37,99,235,0.5)]'
              }`}
            >
              {playbackState?.source_type === 'external' &&
              playbackState?.platform_id === 'youtube' &&
              playbackState?.embed_supported &&
              playbackState?.external_video_id ? (
                <YouTubeSyncPlayer
                  videoId={playbackState.external_video_id}
                  externalUrl={playbackState.external_url}
                  title={playbackState.external_title}
                  playbackState={playbackState}
                  onPlaybackAction={handleExternalPlaybackAction}
                  onSyncRequest={() => {
                    const socket = getSocket();
                    socket?.emit('playback:sync_request', { roomId: Number(roomId) });
                    showNotice('Resynchronized with room');
                  }}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                  syncNotice={syncNotice}
                />
              ) : playbackState?.source_type === 'external' && playbackState?.external_url ? (
                (() => {
                  const extPlatform = PLATFORM_BY_ID[playbackState.platform_id];
                  return (
                    <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden p-6 text-center sm:p-10">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-cover bg-center opacity-35"
                        style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#02040a] via-[#03091a]/88 to-[#02040a]/92"
                      />
                      <div className="relative flex max-w-xl flex-col items-center">
                        <div className="mb-3 rounded-2xl border border-cyan-400/35 bg-[#040a1d]/90 px-5 py-3 shadow-[0_0_32px_-8px_rgba(34,211,238,0.45)]">
                          <PlatformLogo platformId={playbackState.platform_id} />
                        </div>

                        <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                          {playbackState.external_title ||
                            `${playbackState.platform_name || 'Streaming'} Watch Link Shared`}
                        </h2>

                        <p className="mt-2 max-w-full truncate rounded-xl border border-cyan-400/20 bg-[#030816]/90 px-3.5 py-1.5 font-mono text-[11px] text-cyan-200">
                          {playbackState.external_url}
                        </p>

                        <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-950/30 px-4 py-3 text-left text-xs leading-relaxed text-amber-100">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                          <span>
                            {extPlatform?.limitationMessage ||
                              `Embedded synchronized playback is not supported by ${
                                playbackState.platform_name || 'this platform'
                              }. Open the official link below to watch.`}
                          </span>
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                          <a
                            href={playbackState.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-electric-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-bold text-white"
                          >
                            <ExternalLink className="h-4 w-4" />
                            Open {playbackState.platform_name || 'Platform'}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyExternalUrl(playbackState.external_url)}
                            className="btn-electric-cyan inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold text-cyan-100"
                          >
                            {copiedExternalUrl ? (
                              <Check className="h-4 w-4 text-emerald-400" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                            {copiedExternalUrl ? 'Copied Successfully!' : 'Copy Link'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : currentVideo ? (
                <div
                  className={
                    isFullscreen
                      ? 'relative flex h-full w-full items-center justify-center bg-black'
                      : 'relative'
                  }
                >
                  <video
                    ref={videoRef}
                    key={currentVideo.id}
                    src={getVideoStreamUrl(currentVideo.id)}
                    playsInline
                    muted={isMuted}
                    onLoadedMetadata={handleLoadedMetadata}
                    onTimeUpdate={() => {
                      if (videoRef.current) {
                        setCurrentTime(videoRef.current.currentTime);
                      }
                      savePersonalProgress(false);
                    }}
                    onEnded={() => savePersonalProgress(true)}
                    onClick={(e) =>
                      handleVideoSurfaceTap(e, {
                        onSeekDelta: handleRelativeSeek,
                        onTogglePlay: () =>
                          handlePlaybackAction(playbackState?.is_playing ? 'pause' : 'play'),
                      })
                    }
                    className={
                      isFullscreen
                        ? 'h-full w-full cursor-pointer bg-black object-contain select-none'
                        : 'aspect-video w-full cursor-pointer bg-black object-contain select-none'
                    }
                  />

                  {/* YouTube-Style Center Play/Pause + Double-Tap ±10s Overlay */}
                  <VideoOverlayControls
                    isPlaying={Boolean(playbackState?.is_playing)}
                    controlsVisible={controlsVisible}
                    skipFeedback={skipFeedback}
                    disabled={autoplayBlocked}
                    onTogglePlay={() => {
                      showControlsTemporarily();
                      handlePlaybackAction(playbackState?.is_playing ? 'pause' : 'play');
                    }}
                  />

                  {/* Fullscreen Top Bar (Title + Exit Full Screen) */}
                  {isFullscreen && (
                    <div
                      className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 py-3.5 transition-opacity duration-300 ${
                        controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{currentVideo.title}</p>
                        <p className="text-[11px] text-cyan-200/80">{room.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-black/65 px-3 py-1.5 text-xs font-semibold text-cyan-100 backdrop-blur-md transition hover:border-cyan-400/70 hover:bg-blue-950/75"
                      >
                        <Minimize className="h-3.5 w-3.5" />
                        <span>Exit Full Screen</span>
                      </button>
                    </div>
                  )}

                  {/* Sync Notification Toast */}
                  {syncNotice && (
                    <div
                      className={`pointer-events-none absolute left-4 z-20 rounded-full border border-cyan-400/40 bg-[#020818]/85 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 shadow-lg backdrop-blur-md ${
                        isFullscreen ? 'top-16' : 'top-4'
                      }`}
                    >
                      {syncNotice}
                    </div>
                  )}

                  {/* Browser Blocked Autoplay Fallback Overlay */}
                  {autoplayBlocked && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#02050f]/85 p-4 text-center backdrop-blur-md">
                      <p className="mb-4 max-w-sm text-sm text-slate-200">
                        Your browser paused automatic playback. Tap below to lock into the live
                        stream.
                      </p>
                      <button
                        onClick={handleManualPlay}
                        className="btn-electric-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Manual Play &amp; Sync
                      </button>
                    </div>
                  )}

                  {/* Custom Synchronized Controls Bar (YouTube-style Auto-Hiding Overlay) */}
                  <div
                    onMouseEnter={showControlsTemporarily}
                    onTouchStart={(e) => {
                      e.stopPropagation();
                      showControlsTemporarily();
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-3 pb-2.5 pt-6 transition-opacity duration-300 sm:px-5 sm:pb-4 sm:pt-10 ${
                      controlsVisible || !playbackState?.is_playing
                        ? 'opacity-100'
                        : 'pointer-events-none opacity-0'
                    }`}
                  >
                    {/* Seek Bar */}
                    <div className="mb-2 flex items-center gap-2.5 sm:mb-3 sm:gap-3">
                      <span className="w-12 text-right font-mono text-xs text-cyan-200">
                        {formatDuration(currentTime)}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        step={0.5}
                        value={Math.min(currentTime, duration || 100)}
                        onChange={(e) => {
                          showControlsTemporarily();
                          const target = Number(e.target.value);
                          setCurrentTime(target);
                          if (videoRef.current) videoRef.current.currentTime = target;
                        }}
                        onMouseUp={(e) =>
                          handlePlaybackAction('seek', Number(e.currentTarget.value))
                        }
                        onTouchEnd={(e) =>
                          handlePlaybackAction('seek', Number(e.currentTarget.value))
                        }
                        className="cinema-slider flex-1 cursor-pointer"
                      />
                      <span className="w-12 font-mono text-xs text-slate-400">
                        {formatDuration(duration)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            showControlsTemporarily();
                            handlePlaybackAction(playbackState?.is_playing ? 'pause' : 'play');
                          }}
                          className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white sm:px-4"
                        >
                          {playbackState?.is_playing ? (
                            <>
                              <Pause className="h-4 w-4 fill-current" />
                              <span>Pause All</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4 fill-current" />
                              <span>Play All</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            showControlsTemporarily();
                            handleRelativeSeek(-10);
                          }}
                          title="Backward 10 seconds for all"
                          className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/25 bg-blue-950/40 px-2.5 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
                        >
                          <Rewind className="h-3.5 w-3.5 text-cyan-300" />
                          <span className="hidden sm:inline">-10s</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            showControlsTemporarily();
                            handleRelativeSeek(10);
                          }}
                          title="Forward 10 seconds for all"
                          className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/25 bg-blue-950/40 px-2.5 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
                        >
                          <span className="hidden sm:inline">+10s</span>
                          <FastForward className="h-3.5 w-3.5 text-cyan-300" />
                        </button>

                        <button
                          onClick={() => {
                            showControlsTemporarily();
                            const socket = getSocket();
                            socket?.emit('playback:sync_request', { roomId: Number(roomId) });
                            showNotice('Resynchronized with room');
                          }}
                          title="Resync with room"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-blue-950/40 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-cyan-300" />
                          <span className="hidden sm:inline">Sync</span>
                        </button>

                        <button
                          onClick={() => {
                            showControlsTemporarily();
                            setIsMuted((m) => !m);
                          }}
                          className="rounded-xl p-2 text-slate-300 transition hover:bg-blue-500/15 hover:text-cyan-200"
                          title={isMuted ? 'Unmute' : 'Mute'}
                        >
                          {isMuted ? (
                            <VolumeX className="h-4 w-4" />
                          ) : (
                            <Volume2 className="h-4 w-4" />
                          )}
                        </button>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={isMuted ? 0 : volume}
                          onChange={(e) => {
                            showControlsTemporarily();
                            const v = Number(e.target.value);
                            setVolume(v);
                            setIsMuted(v === 0);
                            if (videoRef.current) videoRef.current.volume = v;
                          }}
                          className={`cinema-slider ${
                            isFullscreen ? 'w-16 sm:w-24' : 'hidden w-20 sm:block'
                          }`}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            showControlsTemporarily();
                            handleToggleReady();
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:px-3.5 ${
                            myReadiness?.is_ready
                              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/45 shadow-[0_0_16px_-4px_rgba(52,211,153,0.5)]'
                              : 'bg-blue-600/25 text-cyan-200 ring-1 ring-cyan-400/45 hover:bg-blue-600/40'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{myReadiness?.is_ready ? "I'm Ready ✓" : "I'm Ready"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-blue-950/40 p-2 text-cyan-200 transition hover:border-cyan-400/60 hover:bg-blue-900/50 hover:text-white"
                          title={isFullscreen ? 'Exit Full Screen (Esc)' : 'Full Screen'}
                          aria-label={isFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'}
                        >
                          {isFullscreen ? (
                            <Minimize className="h-4 w-4" />
                          ) : (
                            <Maximize className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative flex aspect-video flex-col items-center justify-center overflow-hidden p-8 text-center">
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center opacity-45"
                    style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#02040a] via-[#020614]/65 to-[#02040a]/85"
                  />
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/40 bg-[#030a1e]/80 text-cyan-300 shadow-[0_0_30px_rgba(34,211,238,0.45)] backdrop-blur-md">
                    <Film className="h-8 w-8" />
                  </div>
                  <h2 className="font-display relative mt-4 text-lg font-bold text-white">
                    Screen Ready — Pick Something to Watch
                  </h2>
                  <p className="relative mt-1.5 max-w-md text-xs leading-relaxed text-slate-300">
                    Upload a video file or share a YouTube or streaming link below to start watching
                    together.
                  </p>
                  <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => jumpToMediaTab('queue')}
                      className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload Video
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToMediaTab('platforms')}
                      className="btn-electric-cyan inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-cyan-100"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      YouTube &amp; Platforms
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Playback Readiness Strip */}
            {currentVideo && (
              <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">
                    Now Loaded: {currentVideo.title}
                  </p>
                  <p className="text-xs text-slate-400">
                    Playback Readiness: {readyCount} of {readiness.length} member(s) ready
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {readiness.map((r) => (
                    <span
                      key={r.user_id}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                        r.is_ready
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/35'
                          : 'bg-blue-950/60 text-slate-400 ring-1 ring-white/10'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          r.is_ready ? 'bg-emerald-400' : 'bg-slate-500'
                        }`}
                      />
                      {r.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Media Source Switcher: Upload & Queue vs Streaming Platforms */}
            <div ref={mediaSectionRef} className="space-y-4">
              <div className="glass-panel inline-flex w-full flex-wrap gap-2 rounded-2xl p-1.5 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setActiveMediaTab('queue')}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:flex-initial ${
                    activeMediaTab === 'queue'
                      ? 'bg-gradient-to-r from-blue-600/35 to-cyan-500/25 text-white ring-1 ring-cyan-400/50 shadow-[0_0_20px_-6px_rgba(34,211,238,0.6)]'
                      : 'text-slate-400 hover:bg-blue-500/10 hover:text-cyan-200'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5 text-cyan-300" />
                  Upload &amp; Queue ({videos.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMediaTab('platforms')}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:flex-initial ${
                    activeMediaTab === 'platforms'
                      ? 'bg-gradient-to-r from-blue-600/35 to-cyan-500/25 text-white ring-1 ring-cyan-400/50 shadow-[0_0_20px_-6px_rgba(34,211,238,0.6)]'
                      : 'text-slate-400 hover:bg-blue-500/10 hover:text-cyan-200'
                  }`}
                >
                  <Tv className="h-3.5 w-3.5 text-cyan-300" />
                  YouTube &amp; Streaming Platforms
                </button>
              </div>

              {activeMediaTab === 'queue' ? (
                <div className="grid gap-5 md:grid-cols-2">
                  {/* Upload Video Card */}
                  <form onSubmit={handleUploadVideo} className="glass-panel rounded-3xl p-5 sm:p-6">
                    <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                      <Upload className="h-4 w-4 text-cyan-400" />
                      Upload Video to Room
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      MP4, WebM, MOV, MKV, M4V, or OGV. Stays replayable for 7 days after room
                      closes.
                    </p>

                    {uploadError && (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-2.5 text-xs text-red-200">
                        <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                        <span>{uploadError}</span>
                      </div>
                    )}

                    <div className="mt-4 space-y-3">
                      <input
                        type="text"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        placeholder="Optional video title"
                        className="input-electric w-full rounded-xl px-3.5 py-2.5 text-xs placeholder-slate-500 outline-none"
                      />

                      <label className="glass-inset flex cursor-pointer flex-col items-center justify-center rounded-2xl border-dashed border-cyan-400/30 p-4 text-center transition hover:border-cyan-400/60 hover:bg-blue-950/35">
                        <input
                          type="file"
                          accept="video/*,.mkv,.mov,.mp4,.webm,.m4v,.ogv"
                          onChange={(e) => {
                            setUploadError('');
                            setUploadFile(e.target.files?.[0] || null);
                          }}
                          className="sr-only"
                        />
                        {uploadFile ? (
                          <div className="flex w-full items-center justify-between gap-2 text-left">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-cyan-200">
                                {uploadFile.name}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {formatFileSize(uploadFile.size)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                setUploadFile(null);
                              }}
                              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                              title="Remove selected file"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <Upload className="h-5 w-5 text-cyan-400" />
                            <span className="mt-1.5 text-xs font-semibold text-slate-200">
                              Click to choose a video file
                            </span>
                            <span className="mt-0.5 text-[11px] text-slate-400">
                              Any room member can upload
                            </span>
                          </>
                        )}
                      </label>

                      {uploading && (
                        <div>
                          <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                            <span>Uploading...</span>
                            <span className="font-mono text-cyan-300">{uploadProgress}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-blue-950/80">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.85)] transition-all"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={uploading || !uploadFile}
                        className="btn-electric-primary w-full rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
                      >
                        {uploading ? `Uploading (${uploadProgress}%)...` : 'Upload Video'}
                      </button>
                    </div>
                  </form>

                  {/* Room Videos List */}
                  <div className="glass-panel rounded-3xl p-5 sm:p-6">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="font-display flex items-center gap-2 text-sm font-bold text-white">
                        <Film className="h-4 w-4 text-sky-400" />
                        Room Queue ({videos.length})
                      </h3>
                    </div>

                    {videos.length === 0 ? (
                      <div className="glass-inset rounded-2xl py-10 text-center text-xs text-slate-400">
                        No videos uploaded yet. Choose a file on the left to start!
                      </div>
                    ) : (
                      <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                        {videos.map((v) => {
                          const isSelected = playbackState?.video_id === v.id;
                          return (
                            <div
                              key={v.id}
                              className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                                isSelected
                                  ? 'border-cyan-400/55 bg-gradient-to-r from-blue-600/20 to-cyan-500/15 shadow-[0_0_24px_-8px_rgba(34,211,238,0.55)]'
                                  : 'glass-inset hover:border-cyan-400/30'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">
                                  {v.title}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                  By {v.uploader_name} · {formatFileSize(v.file_size)}
                                  {v.duration_seconds ? ` · ${formatDuration(v.duration_seconds)}` : ''}
                                </p>
                              </div>
                              <button
                                onClick={() => handleSelectVideo(v.id)}
                                disabled={isSelected}
                                className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                                  isSelected
                                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/35'
                                    : 'bg-blue-600/30 text-cyan-100 hover:bg-blue-600 hover:text-white'
                                }`}
                              >
                                {isSelected ? 'Playing' : 'Play'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <StreamingPlatformHub
                  mode="room"
                  isHost={isCreator}
                  activeStream={playbackState}
                  onSubmitLink={handleSharePlatformLink}
                  submitting={platformSubmitting}
                  serverError={platformError}
                  serverSuccess={platformSuccess}
                />
              )}
            </div>
          </div>

          {/* Right Sidebar: Shared Chatboard & Members */}
          <aside className="glass-panel flex h-[680px] flex-col overflow-hidden rounded-3xl lg:col-span-4">
            {/* Call Controls Bar inside Chat Header */}
            <div className="flex items-center justify-between gap-2 border-b border-cyan-400/15 bg-[#020612]/95 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                <span className="font-display text-xs font-bold tracking-wide text-white">
                  Squad Comms
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => startCall({ type: 'voice' })}
                  disabled={['calling', 'ringing', 'connecting', 'connected', 'reconnecting'].includes(callState)}
                  title="Start Voice Call with room participants"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:border-emerald-400/65 hover:bg-emerald-500/25 disabled:opacity-45"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Voice Call</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCall({ type: 'video' })}
                  disabled={['calling', 'ringing', 'connecting', 'connected', 'reconnecting'].includes(callState)}
                  title="Start Video Call with room participants"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-blue-600/25 px-2.5 py-1.5 text-[11px] font-bold text-cyan-100 transition hover:border-cyan-400/65 hover:bg-blue-600/40 disabled:opacity-45"
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>Video Call</span>
                </button>
              </div>
            </div>

            {/* Ongoing Room Call Join Banner */}
            {roomActiveCall &&
              callState === 'idle' &&
              !roomActiveCall.participants?.some((p) => Number(p.id) === Number(user?.id)) && (
                <div className="flex items-center justify-between gap-2 border-b border-emerald-400/25 bg-emerald-950/35 px-4 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-emerald-200">
                      {roomActiveCall.callType === 'video' ? 'Video' : 'Voice'} call in progress
                    </p>
                    <p className="truncate text-[11px] text-emerald-300/80">
                      {roomActiveCall.participants?.length || 1} participant(s) active
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={joinActiveCall}
                    className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    Join Call
                  </button>
                </div>
              )}

            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-cyan-400/15 bg-[#030714]/90">
              <button
                onClick={() => {
                  setActiveTab('chat');
                  setUnreadChat(0);
                }}
                className={`flex items-center justify-center gap-2 py-3.5 text-xs font-bold transition ${
                  activeTab === 'chat'
                    ? 'border-b-2 border-cyan-400 bg-blue-500/15 text-white'
                    : 'text-slate-400 hover:text-cyan-200'
                }`}
              >
                <MessageSquare className="h-4 w-4 text-cyan-300" />
                Chatboard
                {unreadChat > 0 && (
                  <span className="rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                    {unreadChat}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('members')}
                className={`flex items-center justify-center gap-2 py-3.5 text-xs font-bold transition ${
                  activeTab === 'members'
                    ? 'border-b-2 border-cyan-400 bg-blue-500/15 text-white'
                    : 'text-slate-400 hover:text-cyan-200'
                }`}
              >
                <Users className="h-4 w-4 text-sky-400" />
                Members ({members.length}/{room.max_members})
                {isCreator && rejoinRequests.length > 0 && (
                  <span className="rounded-full bg-cyan-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                    {rejoinRequests.length}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'chat' ? (
              <>
                {/* Messages */}
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {chatMessages.length === 0 ? (
                    <p className="py-12 text-center text-xs text-slate-500">
                      Say hello to the squad!
                    </p>
                  ) : (
                    chatMessages.map((msg) => {
                      if (msg.message_type === 'system') {
                        return (
                          <div key={msg.id} className="flex justify-center">
                            <span className="rounded-full border border-cyan-400/15 bg-blue-950/35 px-3 py-1 text-center text-[11px] text-slate-400">
                              {msg.message}
                            </span>
                          </div>
                        );
                      }

                      const isMe = Number(msg.sender_id) === Number(user?.id);
                      const senderAvatar = isMe ? user?.avatar : msg.sender_avatar;
                      return (
                        <div
                          key={msg.id}
                          className={`flex items-end gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                        >
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-500/25 text-[10px] font-bold text-cyan-100 ring-1 ring-cyan-400/30">
                            {senderAvatar ? (
                              <img
                                src={senderAvatar}
                                alt={isMe ? user?.name : msg.sender_name || 'Member'}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              getInitials(isMe ? user?.name : msg.sender_name || 'M')
                            )}
                          </div>
                          <div className={`flex max-w-[82%] flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                            <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                              <span className="font-semibold text-cyan-200/90">
                                {isMe ? 'You' : msg.sender_name || 'Member'}
                              </span>
                              <span>{formatTimeOnly(msg.created_at)}</span>
                            </div>
                            <div
                              className={`w-full break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isMe
                                  ? 'rounded-tr-sm bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-600/35'
                                  : 'rounded-tl-sm border border-cyan-400/15 bg-blue-950/45 text-slate-100'
                              }`}
                            >
                              {msg.message}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Input + Quick Reactions */}
                {chatError && (
                  <div className="border-t border-red-500/30 bg-red-950/40 px-3 py-1.5 text-[11px] text-red-200">
                    {chatError}
                  </div>
                )}
                <div className="flex items-center gap-1.5 border-t border-cyan-400/10 bg-[#030714]/75 px-3 pt-2">
                  {['🔥', '😂', '😱', '❤️', '👏', '🍿'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      disabled={sendingChat}
                      onClick={() => sendChatText(emoji)}
                      className="rounded-lg border border-cyan-400/15 bg-blue-950/40 px-2 py-1 text-sm transition hover:scale-110 hover:border-cyan-400/50 hover:bg-blue-900/50 disabled:opacity-50"
                      title={`React with ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={handleSendChat}
                  className="flex items-center gap-2 bg-[#030714]/90 p-3"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a message or reaction..."
                    maxLength={2000}
                    className="input-electric flex-1 rounded-xl px-3.5 py-2.5 text-xs placeholder-slate-500 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || !chatInput.trim()}
                    className="btn-electric-primary rounded-xl p-2.5 text-white disabled:opacity-50"
                    title="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 space-y-5 overflow-y-auto p-4">
                {/* Active Members */}
                <div className="space-y-2.5">
                  {members.map((m) => {
                    const isHostMember = m.role === 'host';
                    const isMe = Number(m.user_id) === Number(user?.id);
                    const rel = !isMe ? getRelationshipWith(m.user_id) : null;
                    const buddyBusy = buddyActionBusyId === m.user_id;

                    return (
                      <div
                        key={m.user_id}
                        className="glass-inset flex items-center justify-between gap-2 rounded-xl p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/25 text-xs font-bold text-cyan-100">
                            {m.avatar ? (
                              <img
                                src={m.avatar}
                                alt={m.name}
                                className="h-full w-full rounded-full object-cover"
                              />
                            ) : (
                              getInitials(m.name)
                            )}
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#030610] ${
                                m.is_connected ? 'bg-cyan-400' : 'bg-slate-600'
                              }`}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-white">
                                {m.name} {isMe && '(You)'}
                              </span>
                              {isHostMember && (
                                <span className="inline-flex items-center gap-0.5 rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200 ring-1 ring-cyan-400/30">
                                  <Crown className="h-2.5 w-2.5" />
                                  Host
                                </span>
                              )}
                              {rel?.status === 'accepted' && (
                                <span
                                  title="Squad Buddy"
                                  className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300"
                                >
                                  <UserCheck className="h-2.5 w-2.5" />
                                  Squad
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {m.is_connected ? 'Connected' : 'Disconnected'}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {!isMe && m.is_connected && (
                            <>
                              <button
                                type="button"
                                onClick={() => startCall({ type: 'voice', targetUserId: m.user_id })}
                                disabled={['calling', 'ringing', 'connecting', 'connected', 'reconnecting'].includes(callState)}
                                title={`Voice call ${m.name}`}
                                className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 p-1.5 text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-40"
                              >
                                <Phone className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startCall({ type: 'video', targetUserId: m.user_id })}
                                disabled={['calling', 'ringing', 'connecting', 'connected', 'reconnecting'].includes(callState)}
                                title={`Video call ${m.name}`}
                                className="rounded-lg border border-cyan-400/30 bg-blue-600/20 p-1.5 text-cyan-200 transition hover:bg-blue-600/40 disabled:opacity-40"
                              >
                                <Video className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {!isMe && rel?.status === 'none' && (
                            <button
                              onClick={() => handleMemberBuddyAction(m.user_id, rel)}
                              disabled={buddyBusy}
                              title="Send buddy request"
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/20 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-cyan-400/50 hover:bg-blue-500/15 hover:text-cyan-200"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Add</span>
                            </button>
                          )}
                          {!isMe && rel?.status === 'pending_outgoing' && (
                            <span className="rounded-lg bg-white/5 px-2 py-1 text-[10px] text-slate-400">
                              Requested
                            </span>
                          )}
                          {!isMe && rel?.status === 'pending_incoming' && (
                            <button
                              onClick={() => handleMemberBuddyAction(m.user_id, rel)}
                              disabled={buddyBusy}
                              className="btn-electric-primary rounded-lg px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              Accept Buddy
                            </button>
                          )}

                          {isCreator && !isHostMember && (
                            <button
                              onClick={() => handleRemoveMember(m.user_id, m.name)}
                              title="Remove member"
                              className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-red-200 transition hover:bg-red-900/50"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Invite Friends Info */}
                <div className="glass-inset rounded-2xl p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-white">Invite Squad (Max {room.max_members})</p>
                    <button
                      onClick={() => {
                        setInviteBuddyFeedback({ type: '', text: '' });
                        setInviteModalOpen(true);
                      }}
                      className="btn-electric-cyan inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold text-cyan-100"
                    >
                      <UserPlus className="h-3 w-3" />
                      Invite Buddy
                    </button>
                  </div>
                  <p className="mt-2 text-slate-400">
                    Summon accepted buddies with one click, or share room code{' '}
                    <span className="font-cyber font-semibold text-cyan-300">{room.room_code}</span>.
                  </p>
                  {['localhost', '127.0.0.1'].includes(window.location.hostname) && (
                    <p className="mt-2.5 rounded-xl border border-cyan-400/25 bg-blue-950/40 p-2.5 text-[11px] text-cyan-200">
                      You are on <span className="font-mono">localhost</span>, which only opens on
                      this computer. To invite someone on another device, open the app via your
                      Wi-Fi IP, a public tunnel, or your deployed URL before copying the link.
                    </p>
                  )}
                </div>

                {/* Pending Rejoin Requests (Host Only) */}
                {isCreator && rejoinRequests.length > 0 && (
                  <div className="border-t border-cyan-400/15 pt-4">
                    <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                      Rejoin Requests
                    </h4>
                    <div className="space-y-2">
                      {rejoinRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/30 bg-blue-950/40 p-3"
                        >
                          <span className="truncate text-xs font-semibold text-white">
                            {req.name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleReviewRejoin(req.id, 'approved')}
                              className="btn-electric-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleReviewRejoin(req.id, 'rejected')}
                              className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/20"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
