import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Maximize,
  Maximize2,
  Mic,
  MicOff,
  Minimize,
  Minimize2,
  Phone,
  PhoneIncoming,
  PhoneOff,
  RefreshCw,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ACTIVE_CALL_STATES, useCall } from '../context/CallContext';
import { formatDuration, getInitials } from '../utils/format';

function StreamVideo({ stream, muted = false, mirrored = false, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream || null;
    }
    if (stream) {
      el.play().catch(() => {});
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`${className} ${mirrored ? '-scale-x-100' : ''}`}
    />
  );
}

function RemoteAudioPlayer({ stream }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream || null;
    }
    if (stream) {
      el.play().catch(() => {});
    }
  }, [stream]);

  return <audio ref={ref} autoPlay playsInline className="hidden" />;
}

function AvatarBadge({ src, name, sizeClass = 'h-16 w-16 text-lg' }) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#383842] bg-[#111118] font-bold text-[#FFFFFF] ${sizeClass}`}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

export default function CallOverlay() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    callState,
    callType,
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
    acceptIncomingCall: onAcceptIncoming,
    rejectIncomingCall: onRejectIncoming,
    endCall: onEndCall,
    toggleMute: onToggleMute,
    toggleVideo: onToggleVideo,
    switchCamera: onSwitchCamera,
    dismissCallBanner: onDismissBanner,
  } = useCall();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const videoModalRef = useRef(null);

  useEffect(() => {
    if (callState === 'idle') {
      setIsFullscreen(false);
    }
  }, [callState]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  if (!user) return null;

  const toggleFullscreen = async () => {
    const el = videoModalRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const isCallActive = ACTIVE_CALL_STATES.includes(callState);
  const isOnCallRoom =
    Boolean(activeCallRoomId) && location.pathname === `/room/${activeCallRoomId}`;

  const remoteParticipants = participants.filter((p) => Number(p.id) !== Number(user?.id));
  const remoteEntries = Object.entries(remoteStreams);

  const effectiveStatus =
    !socketConnected && isCallActive ? 'reconnecting' : callState;

  const statusLabel =
    effectiveStatus === 'calling'
      ? 'Calling...'
      : effectiveStatus === 'ringing'
      ? 'Ringing...'
      : effectiveStatus === 'connecting'
      ? 'Connecting...'
      : effectiveStatus === 'reconnecting'
      ? 'Reconnecting...'
      : effectiveStatus === 'connected'
      ? formatDuration(callDuration)
      : effectiveStatus === 'disconnected'
      ? 'Disconnected'
      : '';

  const handleReturnToCall = () => {
    if (!activeCallRoomId) return;
    setTheaterMinimized(false);
    setWidgetCollapsed(false);
    if (!isOnCallRoom) {
      navigate(`/room/${activeCallRoomId}`);
    }
  };

  // Primary remote peer for compact floating video preview
  const primaryRemotePeer =
    remoteParticipants.find((peer) => {
      const st = remoteStreams[peer.id];
      return st && st.getVideoTracks().some((t) => t.readyState === 'live') && !peer.videoOff;
    }) ||
    remoteParticipants[0] ||
    null;

  const primaryRemoteStream = primaryRemotePeer ? remoteStreams[primaryRemotePeer.id] : null;
  const primaryRemoteHasVideo =
    Boolean(primaryRemoteStream) &&
    primaryRemoteStream.getVideoTracks().some((t) => t.readyState === 'live') &&
    !primaryRemotePeer?.videoOff;

  const showTheaterModal =
    isCallActive &&
    callType === 'video' &&
    isOnCallRoom &&
    !theaterMinimized &&
    !isRoomFullscreen;
  const showFloatingWidget =
    isCallActive && !showTheaterModal && !(isOnCallRoom && isRoomFullscreen);

  return (
    <>
      {/* Persistent root remote audio elements — mounted once across routes to prevent duplicate/cut audio */}
      {remoteEntries.map(([uid, stream]) => (
        <RemoteAudioPlayer key={`audio-${uid}`} stream={stream} />
      ))}

      {/* Incoming Call Modal (works across all authenticated routes) */}
      {incomingCall && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4">
          <div className="animate-scale-pop relative w-full max-w-sm overflow-hidden rounded-2xl border border-[#383842] bg-[#0B0B10] p-7 text-center">
            <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#383842] bg-[#111118] px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FFFFFF]">
              {incomingCall.callType === 'video' ? (
                <Video className="h-3.5 w-3.5 text-[#A78BFA]" />
              ) : (
                <PhoneIncoming className="h-3.5 w-3.5 animate-pulse text-emerald-300" />
              )}
              Incoming {incomingCall.callType === 'video' ? 'Video' : 'Voice'} Call
            </div>

            <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-[#4B0082]/35" />
              <AvatarBadge
                src={incomingCall.caller?.avatar}
                name={incomingCall.caller?.name}
                sizeClass="relative h-22 w-22 text-2xl"
              />
            </div>

            <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
              {incomingCall.caller?.name || 'Room Member'}
            </h2>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              In <span className="text-[#FFFFFF]">{incomingCall.roomTitle || 'Watch Room'}</span>
            </p>

            <div className="mt-7 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onRejectIncoming}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-red-500/50 bg-[#1c090c] px-4 py-3 text-xs font-bold text-red-200 transition-colors hover:bg-[#2a0d12]"
              >
                <PhoneOff className="h-4 w-4" />
                Reject
              </button>
              <button
                type="button"
                onClick={onAcceptIncoming}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-600 px-4 py-3 text-xs font-bold text-[#FFFFFF] transition-colors hover:bg-emerald-500"
              >
                {incomingCall.callType === 'video' ? (
                  <Video className="h-4 w-4" />
                ) : (
                  <Phone className="h-4 w-4" />
                )}
                Accept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error / Disconnected Notification Toast */}
      {(callState === 'error' || callState === 'disconnected') && (
        <div className="fixed bottom-4 right-4 z-[65] w-[calc(100%-2rem)] max-w-sm pb-[env(safe-area-inset-bottom)]">
          <div
            className={`animate-scale-pop flex items-start gap-3 rounded-2xl border bg-[#0B0B10] p-4 ${
              callState === 'error' ? 'border-red-500/50' : 'border-[#5A189A]'
            }`}
          >
            {callState === 'error' ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            ) : (
              <PhoneOff className="mt-0.5 h-5 w-5 shrink-0 text-[#A78BFA]" />
            )}
            <div className="flex-1 text-xs">
              <p className="font-bold text-[#FFFFFF]">
                {callState === 'error' ? 'Call Unavailable' : 'Call Disconnected'}
              </p>
              <p className="mt-0.5 leading-relaxed text-[#A1A1AA]">
                {callError || statusNote || 'The call has ended.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label="Dismiss call status"
              className="rounded-lg p-1 text-[#A1A1AA] transition-colors hover:bg-[#111118] hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full Video Call Theater Modal (inside the active call's Watch Room when not minimized) */}
      {showTheaterModal && (
        <div
          ref={videoModalRef}
          className={`fixed inset-0 z-[65] flex flex-col bg-[#050507] ${
            isFullscreen ? 'p-0' : 'p-3 sm:p-6'
          }`}
        >
          <div
            className={`relative flex flex-1 flex-col overflow-hidden border border-[#383842] bg-[#0B0B10] ${
              isFullscreen ? 'rounded-none border-0' : 'mx-auto w-full max-w-5xl rounded-2xl'
            }`}
          >
            {/* Video Call Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#383842] bg-[#050507] px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#383842] bg-[#111118] text-[#A78BFA]">
                  <Video className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-display text-sm font-bold text-[#FFFFFF]">
                    {activeCallRoomTitle || 'Live Video Call'}
                  </p>
                  <p className="flex items-center gap-2 text-[11px] text-[#A1A1AA]">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        effectiveStatus === 'connected'
                          ? 'bg-emerald-400'
                          : effectiveStatus === 'reconnecting'
                          ? 'animate-ping bg-amber-400'
                          : 'animate-pulse bg-[#A78BFA]'
                      }`}
                    />
                    <span className="font-mono text-[#FFFFFF]">{statusLabel}</span>
                    {statusNote && effectiveStatus !== 'connected' && (
                      <span className="text-[#A1A1AA]">· {statusNote}</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWidgetCollapsed(false);
                    setTheaterMinimized(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#383842] bg-[#111118] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#5A189A] hover:bg-[#5A189A]"
                  title="Minimize to floating widget"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Minimize</span>
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-[#383842] bg-[#111118] p-2 text-[#FFFFFF] transition-colors hover:border-[#5A189A] hover:bg-[#5A189A]"
                  title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                >
                  {isFullscreen ? (
                    <Minimize className="h-4 w-4" />
                  ) : (
                    <Maximize className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Network Warning inside Video Call */}
            {callError && (
              <div className="flex items-center gap-2 border-b border-red-500/40 bg-[#1c090c] px-4 py-2 text-xs text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{callError}</span>
              </div>
            )}

            {/* Remote Participants Stage */}
            <div className="relative flex-1 overflow-hidden p-3 sm:p-5">
              {remoteParticipants.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="relative flex h-24 w-24 items-center justify-center">
                    <span className="absolute inset-0 animate-ping rounded-full bg-[#4B0082]/30" />
                    <AvatarBadge
                      src={user?.avatar}
                      name={user?.name}
                      sizeClass="relative h-20 w-20 text-xl"
                    />
                  </div>
                  <p className="font-display mt-4 text-base font-bold text-[#FFFFFF]">
                    {statusNote || 'Waiting for participant to answer...'}
                  </p>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    Your camera and microphone are active.
                  </p>
                </div>
              ) : (
                <div
                  className={`grid h-full gap-3 ${
                    remoteParticipants.length === 1
                      ? 'grid-cols-1'
                      : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {remoteParticipants.map((peer) => {
                    const peerStream = remoteStreams[peer.id];
                    const hasLiveVideo =
                      peerStream &&
                      peerStream.getVideoTracks().some((t) => t.readyState === 'live') &&
                      !peer.videoOff;

                    return (
                      <div
                        key={peer.id}
                        className="relative flex h-full min-h-[220px] items-center justify-center overflow-hidden rounded-2xl border border-[#383842] bg-[#050507]"
                      >
                        {hasLiveVideo ? (
                          <StreamVideo
                            stream={peerStream}
                            muted
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center p-6 text-center">
                            <AvatarBadge
                              src={peer.avatar}
                              name={peer.name}
                              sizeClass="h-24 w-24 text-2xl"
                            />
                            <p className="mt-3 text-sm font-bold text-[#FFFFFF]">{peer.name}</p>
                            <p className="mt-1 text-xs text-[#A1A1AA]">
                              {peer.videoOff ? 'Camera Off' : 'Connecting video...'}
                            </p>
                          </div>
                        )}

                        {/* Participant Name & Mute Badge */}
                        <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-[#383842] bg-[#0B0B10]/95 px-3 py-1.5 text-xs font-semibold text-[#FFFFFF]">
                          <AvatarBadge
                            src={peer.avatar}
                            name={peer.name}
                            sizeClass="h-5 w-5 text-[9px]"
                          />
                          <span>{peer.name}</span>
                          {peer.muted && <MicOff className="h-3.5 w-3.5 text-red-400" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Floating Local Self-Preview (PiP) */}
              <div className="absolute bottom-5 right-5 z-20 h-32 w-24 overflow-hidden rounded-2xl border-2 border-[#5A189A] bg-[#050507] sm:h-40 sm:w-56">
                {localStream && !isVideoOff ? (
                  <StreamVideo
                    stream={localStream}
                    muted
                    mirrored={facingMode === 'user'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[#0B0B10] p-2 text-center">
                    <AvatarBadge
                      src={user?.avatar}
                      name={user?.name}
                      sizeClass="h-11 w-11 text-xs"
                    />
                    <span className="mt-1.5 text-[10px] font-semibold text-[#A1A1AA]">
                      Camera Off
                    </span>
                  </div>
                )}
                <div className="absolute bottom-1.5 left-2 flex items-center gap-1 rounded-md border border-[#383842] bg-[#050507]/95 px-1.5 py-0.5 text-[10px] font-semibold text-[#FFFFFF]">
                  <span>You</span>
                  {isMuted && <MicOff className="h-2.5 w-2.5 text-red-400" />}
                </div>
              </div>
            </div>

            {/* Video Call Bottom Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 border-t border-[#383842] bg-[#050507] px-4 py-3.5 sm:gap-3 sm:py-4">
              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
                  isMuted
                    ? 'border-red-500/50 bg-[#1c090c] text-red-200'
                    : 'border-[#383842] bg-[#111118] text-[#FFFFFF] hover:border-[#5A189A] hover:bg-[#5A189A]'
                }`}
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{isMuted ? 'Unmute' : 'Mute'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleVideo}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
                  isVideoOff
                    ? 'border-red-500/50 bg-[#1c090c] text-red-200'
                    : 'border-[#383842] bg-[#111118] text-[#FFFFFF] hover:border-[#5A189A] hover:bg-[#5A189A]'
                }`}
              >
                {isVideoOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                <span>{isVideoOff ? 'Camera On' : 'Camera Off'}</span>
              </button>

              {canSwitchCamera && (
                <button
                  type="button"
                  onClick={onSwitchCamera}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#383842] bg-[#111118] px-4 py-2.5 text-xs font-bold text-[#FFFFFF] transition-colors hover:border-[#5A189A] hover:bg-[#5A189A]"
                  title="Switch Front/Back Camera"
                >
                  <SwitchCamera className="h-4 w-4" />
                  <span className="hidden sm:inline">Flip Camera</span>
                </button>
              )}

              <button
                type="button"
                onClick={onEndCall}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-red-500/50 bg-red-700 px-5 py-2.5 text-xs font-bold text-[#FFFFFF] transition-colors hover:bg-red-600"
              >
                <PhoneOff className="h-4 w-4" />
                <span>End Call</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Floating Call Widget (across Dashboard, Friends, History, Profile & minimized room calls) */}
      {showFloatingWidget && (
        <div className="fixed bottom-3 right-3 z-[65] max-w-[calc(100vw-1.5rem)] pb-[env(safe-area-inset-bottom)] sm:bottom-4 sm:right-4 sm:max-w-sm">
          {widgetCollapsed ? (
            /* Minimized Compact Call Pill */
            <div className="animate-scale-pop flex items-center gap-2 rounded-2xl border border-[#5A189A] bg-[#0B0B10] px-3 py-2.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  effectiveStatus === 'connected'
                    ? 'bg-emerald-400'
                    : effectiveStatus === 'reconnecting'
                    ? 'animate-ping bg-amber-400'
                    : 'animate-pulse bg-[#A78BFA]'
                }`}
              />
              <button
                type="button"
                onClick={() => setWidgetCollapsed(false)}
                className="min-w-0 text-left"
                title="Expand call controls"
              >
                <p className="truncate text-[11px] font-bold text-[#FFFFFF]">
                  {callType === 'video' ? 'Video' : 'Voice'} · {statusLabel}
                </p>
                <p className="truncate text-[10px] text-[#A1A1AA]">
                  {activeCallRoomTitle || 'Active Call'}
                </p>
              </button>

              <div className="ml-1 flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                  title={isMuted ? 'Unmute' : 'Mute'}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                    isMuted
                      ? 'border-red-500/50 bg-[#1c090c] text-red-200'
                      : 'border-[#383842] bg-[#111118] text-[#FFFFFF] hover:border-[#5A189A]'
                  }`}
                >
                  {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                </button>

                {callType === 'video' && (
                  <button
                    type="button"
                    onClick={onToggleVideo}
                    aria-label={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
                    title={isVideoOff ? 'Camera On' : 'Camera Off'}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                      isVideoOff
                        ? 'border-red-500/50 bg-[#1c090c] text-red-200'
                        : 'border-[#383842] bg-[#111118] text-[#FFFFFF] hover:border-[#5A189A]'
                    }`}
                  >
                    {isVideoOff ? (
                      <VideoOff className="h-3.5 w-3.5" />
                    ) : (
                      <Video className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}

                {activeCallRoomId && (!isOnCallRoom || theaterMinimized) && (
                  <button
                    type="button"
                    onClick={handleReturnToCall}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#4B0082] px-2.5 text-[11px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A]"
                    title="Return to Call"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Return</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setWidgetCollapsed(false)}
                  aria-label="Expand call widget"
                  title="Expand"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#383842] bg-[#111118] text-[#A1A1AA] transition-colors hover:border-[#5A189A] hover:text-[#FFFFFF]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onEndCall}
                  aria-label="End Call"
                  title="End Call"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/50 bg-red-700 text-[#FFFFFF] transition-colors hover:bg-red-600"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* Expanded Persistent Floating Call Widget */
            <div className="animate-scale-pop w-[300px] max-w-full overflow-hidden rounded-2xl border border-[#5A189A] bg-[#0B0B10] p-3.5 sm:w-[340px] sm:p-4">
              {/* Top Header */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="relative flex shrink-0 items-center -space-x-2">
                    {(remoteParticipants.length > 0 ? remoteParticipants : [user])
                      .slice(0, 3)
                      .map((p) => (
                        <AvatarBadge
                          key={p?.id || 'me'}
                          src={p?.avatar}
                          name={p?.name}
                          sizeClass="h-9 w-9 text-xs ring-2 ring-[#0B0B10]"
                        />
                      ))}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          effectiveStatus === 'connected'
                            ? 'bg-emerald-400'
                            : effectiveStatus === 'reconnecting'
                            ? 'animate-ping bg-amber-400'
                            : 'animate-pulse bg-[#A78BFA]'
                        }`}
                      />
                      <p className="truncate text-xs font-bold text-[#FFFFFF]">
                        {remoteParticipants.length > 0
                          ? remoteParticipants.map((p) => p.name).join(', ')
                          : 'Calling squad...'}
                      </p>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px] text-[#A78BFA]">
                      {effectiveStatus === 'reconnecting' && (
                        <RefreshCw className="h-3 w-3 shrink-0 animate-spin text-amber-300" />
                      )}
                      <span>{statusLabel}</span>
                      {activeCallRoomTitle && (
                        <span className="truncate font-sans text-[#A1A1AA]">
                          · {activeCallRoomTitle}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setWidgetCollapsed(true)}
                  aria-label="Minimize call widget"
                  title="Minimize"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#383842] bg-[#111118] text-[#A1A1AA] transition-colors hover:border-[#5A189A] hover:text-[#FFFFFF]"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Compact Video Preview for Video Calls */}
              {callType === 'video' && (
                <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-xl border border-[#383842] bg-[#050507]">
                  {primaryRemoteHasVideo ? (
                    <StreamVideo
                      stream={primaryRemoteStream}
                      muted
                      className="h-full w-full object-cover"
                    />
                  ) : localStream && !isVideoOff ? (
                    <StreamVideo
                      stream={localStream}
                      muted
                      mirrored={facingMode === 'user'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center">
                      <AvatarBadge
                        src={primaryRemotePeer?.avatar || user?.avatar}
                        name={primaryRemotePeer?.name || user?.name}
                        sizeClass="h-12 w-12 text-sm"
                      />
                      <span className="mt-1.5 text-[11px] text-[#A1A1AA]">
                        {primaryRemotePeer
                          ? primaryRemotePeer.videoOff
                            ? `${primaryRemotePeer.name}'s camera is off`
                            : 'Video connecting...'
                          : 'Waiting for participant...'}
                      </span>
                    </div>
                  )}

                  {/* Small Local Preview Corner when remote video is shown */}
                  {primaryRemoteHasVideo && (
                    <div className="absolute bottom-2 right-2 h-12 w-16 overflow-hidden rounded-lg border border-[#5A189A] bg-[#050507]">
                      {localStream && !isVideoOff ? (
                        <StreamVideo
                          stream={localStream}
                          muted
                          mirrored={facingMode === 'user'}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[9px] text-[#A1A1AA]">
                          Cam Off
                        </div>
                      )}
                    </div>
                  )}

                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md border border-[#383842] bg-[#050507]/90 px-2 py-0.5 text-[10px] font-semibold text-[#FFFFFF]">
                    {callType === 'video' ? (
                      <Video className="h-2.5 w-2.5 text-[#A78BFA]" />
                    ) : (
                      <Volume2 className="h-2.5 w-2.5 text-emerald-300" />
                    )}
                    {primaryRemotePeer ? primaryRemotePeer.name : 'You'}
                  </span>
                </div>
              )}

              {(callError || (statusNote && effectiveStatus !== 'connected')) && (
                <p className="mt-2.5 rounded-lg border border-[#383842] bg-[#050507] px-2.5 py-1.5 text-[11px] text-[#A1A1AA]">
                  {callError || statusNote}
                </p>
              )}

              {/* Primary Action Controls */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                    isMuted
                      ? 'border-red-500/50 bg-[#1c090c] text-red-200'
                      : 'border-[#383842] bg-[#111118] text-[#FFFFFF] hover:border-[#5A189A] hover:bg-[#5A189A]'
                  }`}
                >
                  {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                </button>

                {callType === 'video' && (
                  <button
                    type="button"
                    onClick={onToggleVideo}
                    className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      isVideoOff
                        ? 'border-red-500/50 bg-[#1c090c] text-red-200'
                        : 'border-[#383842] bg-[#111118] text-[#FFFFFF] hover:border-[#5A189A] hover:bg-[#5A189A]'
                    }`}
                  >
                    {isVideoOff ? (
                      <VideoOff className="h-3.5 w-3.5" />
                    ) : (
                      <Video className="h-3.5 w-3.5" />
                    )}
                    <span>{isVideoOff ? 'Cam On' : 'Cam Off'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onEndCall}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-xl border border-red-500/50 bg-red-700 px-2.5 py-1.5 text-[11px] font-bold text-[#FFFFFF] transition-colors hover:bg-red-600"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>End Call</span>
                </button>
              </div>

              {/* Return to Call Button (navigates back to active Watch Room or restores full call UI) */}
              {activeCallRoomId && (!isOnCallRoom || theaterMinimized) && (
                <button
                  type="button"
                  onClick={handleReturnToCall}
                  className="mt-2 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#4B0082] px-3 py-2 text-xs font-bold text-[#FFFFFF] transition-colors hover:bg-[#5A189A]"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  <span>{isOnCallRoom ? 'Expand Call Screen' : 'Return to Call'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
