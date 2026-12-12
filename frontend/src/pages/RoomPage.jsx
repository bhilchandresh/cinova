import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Film,
  LogOut,
  Maximize,
  MessageSquare,
  Pause,
  Play,
  Power,
  RefreshCw,
  Send,
  Upload,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import api, { getVideoStreamUrl } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import {
  formatDuration,
  formatFileSize,
  formatTimeOnly,
  getInitials,
} from '../utils/format';

export default function RoomPage() {
  const { roomId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const playerContainerRef = useRef(null);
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
  const [unreadChat, setUnreadChat] = useState(0);
  const [chatInput, setChatInput] = useState('');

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

  // Forced exit modal (removed or closed)
  const [terminationModal, setTerminationModal] = useState(null);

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
            : 'changed the video';
        showNotice(`${incoming.actorName} ${label}`);
      }

      const el = videoRef.current;
      if (!el || !incoming.video_id) return;

      // If video changed, metadata load will position it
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

    const joinChannel = () => {
      setSocketConnected(true);
      socket.emit('room:join', { roomId: Number(roomId) }, (ack) => {
        if (ack?.success) {
          if (ack.members) setMembers(ack.members);
          if (ack.readiness) setReadiness(ack.readiness);
          if (ack.playbackState) applySyncedState(ack.playbackState);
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
        setChatMessages((prev) => [...prev, msg]);
        setActiveTab((tab) => {
          if (tab !== 'chat') setUnreadChat((c) => c + 1);
          return tab;
        });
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
          actionLabel: 'Go to Watch History',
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
      joinChannel();
    }

    return () => {
      savePersonalProgress(true);
      socket.emit('room:leave', { roomId: Number(roomId) });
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

    // Unlock audio/video in user gesture context if pressing play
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

  const handleSendChat = (e) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    const socket = getSocket();
    socket?.emit('chat:send', { roomId: Number(roomId), message: trimmed }, (ack) => {
      if (ack?.success) {
        setChatInput('');
      }
    });
  };

  const handleRemoveMember = async (targetUserId, targetName) => {
    if (!window.confirm(`Remove ${targetName} from this room?`)) return;
    try {
      await api.delete(`/rooms/${roomId}/members/${targetUserId}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove member.');
    }
  };

  const handleReviewRejoin = async (requestId, decision) => {
    try {
      const { data } = await api.post(`/rooms/${roomId}/rejoin-requests/${requestId}/review`, {
        decision,
      });
      setRejoinRequests(data.rejoinRequests || []);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to review request.');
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

  const handleCloseRoom = async () => {
    if (
      !window.confirm(
        'Close this room for everyone? Uploaded videos will stay available in Watch History for 7 days.'
      )
    ) {
      return;
    }
    await savePersonalProgress(true);
    try {
      await api.post(`/rooms/${roomId}/close`);
      navigate('/history');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to close room.');
    }
  };

  const handleCopyCode = async () => {
    if (!room) return;
    await navigator.clipboard.writeText(room.room_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    await navigator.clipboard.writeText(`${window.location.origin}/join/${room.invite_token}`);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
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

  const toggleFullscreen = () => {
    if (!playerContainerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      playerContainerRef.current.requestFullscreen().catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
      </div>
    );
  }

  if (pageError || !room) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-11 w-11 text-rose-400" />
        <h1 className="mt-4 text-xl font-bold text-white">Room Access Restricted</h1>
        <p className="mt-2 text-sm text-slate-400">{pageError || 'Room could not be opened.'}</p>
        <Link
          to="/dashboard"
          className="mt-6 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Termination Modal */}
      {terminationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111520] p-6 text-center shadow-2xl">
            <ShieldAlert className="mx-auto h-11 w-11 text-amber-400" />
            <h2 className="mt-3 text-xl font-bold text-white">{terminationModal.title}</h2>
            <p className="mt-2 text-sm text-slate-300">{terminationModal.message}</p>
            <button
              onClick={() => navigate(terminationModal.actionTo, { replace: true })}
              className="mt-6 w-full rounded-xl bg-rose-600 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
            >
              {terminationModal.actionLabel}
            </button>
          </div>
        </div>
      )}

      {/* Room Top Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#111520] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-white sm:text-xl">{room.title}</h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  socketConnected
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {socketConnected ? 'Synced' : 'Reconnecting'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Hosted by <span className="text-slate-200">{room.creator_name}</span> ·{' '}
              {members.length}/{room.max_members} members
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#090b10] px-3 py-2 font-mono text-xs text-slate-200 transition hover:border-white/25"
            title="Copy Room Code"
          >
            {copiedCode ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
            {room.room_code}
          </button>

          <button
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedInvite ? 'Invite Copied!' : 'Copy Invite Link'}
          </button>

          <button
            onClick={handleLeaveRoom}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave
          </button>

          {isCreator && (
            <button
              onClick={handleCloseRoom}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
            >
              <Power className="h-3.5 w-3.5" />
              Close Room
            </button>
          )}
        </div>
      </div>

      {/* Main Layout: Theater + Sidebar */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left/Center Theater & Video Library */}
        <div className="space-y-5 lg:col-span-8">
          {/* Synchronized Player Card */}
          <div
            ref={playerContainerRef}
            className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl"
          >
            {currentVideo ? (
              <div className="relative">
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
                  onClick={() =>
                    handlePlaybackAction(playbackState?.is_playing ? 'pause' : 'play')
                  }
                  className="aspect-video w-full cursor-pointer bg-black"
                />

                {/* Sync Notification Toast */}
                {syncNotice && (
                  <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/75 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                    {syncNotice}
                  </div>
                )}

                {/* Browser Blocked Autoplay Fallback Overlay */}
                {autoplayBlocked && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-4 text-center backdrop-blur-sm">
                    <p className="mb-3 text-sm text-slate-200">
                      Your browser paused automatic playback. Click below to join the live stream.
                    </p>
                    <button
                      onClick={handleManualPlay}
                      className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-rose-500"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Manual Play & Sync
                    </button>
                  </div>
                )}

                {/* Custom Synchronized Controls Bar */}
                <div className="border-t border-white/10 bg-[#0d1018] px-4 py-3">
                  {/* Seek Bar */}
                  <div className="mb-2.5 flex items-center gap-3">
                    <span className="w-12 text-right font-mono text-xs text-slate-400">
                      {formatDuration(currentTime)}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      step={0.5}
                      value={Math.min(currentTime, duration || 100)}
                      onChange={(e) => {
                        const target = Number(e.target.value);
                        setCurrentTime(target);
                        if (videoRef.current) videoRef.current.currentTime = target;
                      }}
                      onMouseUp={(e) => handlePlaybackAction('seek', Number(e.currentTarget.value))}
                      onTouchEnd={(e) => handlePlaybackAction('seek', Number(e.currentTarget.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-rose-500"
                    />
                    <span className="w-12 font-mono text-xs text-slate-400">
                      {formatDuration(duration)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          handlePlaybackAction(playbackState?.is_playing ? 'pause' : 'play')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                      >
                        {playbackState?.is_playing ? (
                          <>
                            <Pause className="h-4 w-4 fill-current" />
                            Pause All
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4 fill-current" />
                            Play All
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => {
                          const socket = getSocket();
                          socket?.emit('playback:sync_request', { roomId: Number(roomId) });
                          showNotice('Resynchronized with room');
                        }}
                        title="Resync with room"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 transition hover:bg-white/10"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Sync
                      </button>

                      <button
                        onClick={() => setIsMuted((m) => !m)}
                        className="rounded-xl p-2 text-slate-300 hover:bg-white/10"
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
                          const v = Number(e.target.value);
                          setVolume(v);
                          setIsMuted(v === 0);
                          if (videoRef.current) videoRef.current.volume = v;
                        }}
                        className="hidden w-20 accent-rose-500 sm:block"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleToggleReady}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                          myReadiness?.is_ready
                            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-500/30'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {myReadiness?.is_ready ? "I'm Ready ✓" : "I'm Ready"}
                      </button>

                      <button
                        onClick={toggleFullscreen}
                        className="rounded-xl p-2 text-slate-300 hover:bg-white/10"
                        title="Fullscreen"
                      >
                        <Maximize className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center bg-[#0d111a] p-8 text-center">
                <Film className="h-12 w-12 text-slate-600" />
                <h2 className="mt-3 text-base font-semibold text-slate-200">
                  No Video Selected Yet
                </h2>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Any room member can upload a supported video below and select it to begin watching
                  together.
                </p>
              </div>
            )}
          </div>

          {/* Playback Readiness Strip */}
          {currentVideo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111520] px-5 py-3.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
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
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      r.is_ready
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-white/5 text-slate-400'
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

          {/* Upload & Room Video Library */}
          <div className="grid gap-5 md:grid-cols-2">
            {/* Upload Video Card */}
            <form
              onSubmit={handleUploadVideo}
              className="rounded-2xl border border-white/10 bg-[#111520] p-5"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Upload className="h-4 w-4 text-rose-400" />
                Upload Video to Room
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Supports MP4, WebM, MOV, MKV, M4V, OGV. Available for 7 days after room closes.
              </p>

              {uploadError && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Optional video title"
                  className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3.5 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-rose-500"
                />
                <input
                  type="file"
                  accept="video/*,.mkv,.mov,.mp4,.webm,.m4v,.ogv"
                  onChange={(e) => {
                    setUploadError('');
                    setUploadFile(e.target.files?.[0] || null);
                  }}
                  className="block w-full cursor-pointer text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-white/20"
                />

                {uploading && (
                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                      <span>Uploading...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-rose-500 transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  {uploading ? `Uploading (${uploadProgress}%)...` : 'Upload Video'}
                </button>
              </div>
            </form>

            {/* Room Videos List */}
            <div className="rounded-2xl border border-white/10 bg-[#111520] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Film className="h-4 w-4 text-amber-400" />
                  Room Videos ({videos.length})
                </h3>
              </div>

              {videos.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No videos uploaded to this room yet.
                </p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {videos.map((v) => {
                    const isSelected = playbackState?.video_id === v.id;
                    return (
                      <div
                        key={v.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                          isSelected
                            ? 'border-rose-500/40 bg-rose-500/10'
                            : 'border-white/5 bg-[#090b10]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">{v.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            By {v.uploader_name} · {formatFileSize(v.file_size)}
                            {v.duration_seconds ? ` · ${formatDuration(v.duration_seconds)}` : ''}
                          </p>
                        </div>
                        <button
                          onClick={() => handleSelectVideo(v.id)}
                          disabled={isSelected}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                            isSelected
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-white/10 text-white hover:bg-rose-600'
                          }`}
                        >
                          {isSelected ? 'Loaded' : 'Select'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Shared Chatboard & Members */}
        <aside className="flex h-[680px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111520] lg:col-span-4">
          {/* Tabs */}
          <div className="grid grid-cols-2 border-b border-white/10 bg-[#0d1018]">
            <button
              onClick={() => {
                setActiveTab('chat');
                setUnreadChat(0);
              }}
              className={`flex items-center justify-center gap-2 py-3.5 text-xs font-semibold transition ${
                activeTab === 'chat'
                  ? 'border-b-2 border-rose-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Chatboard
              {unreadChat > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                  {unreadChat}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('members')}
              className={`flex items-center justify-center gap-2 py-3.5 text-xs font-semibold transition ${
                activeTab === 'members'
                  ? 'border-b-2 border-rose-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="h-4 w-4" />
              Members ({members.length}/{room.max_members})
              {isCreator && rejoinRequests.length > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] text-slate-950">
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
                  <p className="py-10 text-center text-xs text-slate-500">
                    Say hello to your room!
                  </p>
                ) : (
                  chatMessages.map((msg) => {
                    if (msg.message_type === 'system') {
                      return (
                        <div key={msg.id} className="flex justify-center">
                          <span className="rounded-full bg-white/5 px-3 py-1 text-center text-[11px] text-slate-400">
                            {msg.message}
                          </span>
                        </div>
                      );
                    }

                    const isMe = Number(msg.sender_id) === Number(user?.id);
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-300">
                            {isMe ? 'You' : msg.sender_name || 'Member'}
                          </span>
                          <span>{formatTimeOnly(msg.created_at)}</span>
                        </div>
                        <div
                          className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            isMe
                              ? 'rounded-tr-sm bg-rose-600 text-white'
                              : 'rounded-tl-sm bg-white/10 text-slate-100'
                          }`}
                        >
                          {msg.message}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input */}
              <form
                onSubmit={handleSendChat}
                className="flex items-center gap-2 border-t border-white/10 bg-[#0d1018] p-3"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Write a message..."
                  maxLength={2000}
                  className="flex-1 rounded-xl border border-white/10 bg-[#090b10] px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-rose-500"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="rounded-xl bg-rose-600 p-2.5 text-white transition hover:bg-rose-500 disabled:opacity-50"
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
                  return (
                    <div
                      key={m.user_id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#090b10] p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-xs font-semibold text-rose-300">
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
                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[#090b10] ${
                              m.is_connected ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-white">
                              {m.name} {isMe && '(You)'}
                            </span>
                            {isHostMember && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                <Crown className="h-2.5 w-2.5" />
                                Host
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {m.is_connected ? 'Connected' : 'Disconnected'}
                          </p>
                        </div>
                      </div>

                      {isCreator && !isHostMember && (
                        <button
                          onClick={() => handleRemoveMember(m.user_id, m.name)}
                          title="Remove member"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pending Rejoin Requests (Host Only) */}
              {isCreator && rejoinRequests.length > 0 && (
                <div className="border-t border-white/10 pt-4">
                  <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
                    Rejoin Requests
                  </h4>
                  <div className="space-y-2">
                    {rejoinRequests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3"
                      >
                        <span className="truncate text-xs font-medium text-white">
                          {req.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleReviewRejoin(req.id, 'approved')}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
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
  );
}
