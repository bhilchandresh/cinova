import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Maximize,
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
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-600/45 to-cyan-500/35 font-bold text-cyan-100 ring-2 ring-cyan-400/50 ${sizeClass}`}
    >
      {src ? (
        <img src={src} alt={name} className="h-full w-full object-cover" />
      ) : (
        getInitials(name)
      )}
    </div>
  );
}

export default function CallOverlay({
  user,
  callState,
  callType,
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
  onAcceptIncoming,
  onRejectIncoming,
  onEndCall,
  onToggleMute,
  onToggleVideo,
  onSwitchCamera,
  onDismissBanner,
}) {
  const [minimized, setMinimized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const videoModalRef = useRef(null);

  useEffect(() => {
    if (callState === 'idle') {
      setMinimized(false);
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

  const remoteParticipants = participants.filter((p) => Number(p.id) !== Number(user?.id));
  const remoteEntries = Object.entries(remoteStreams);

  const statusLabel =
    callState === 'calling'
      ? 'Calling...'
      : callState === 'ringing'
      ? 'Ringing...'
      : callState === 'connecting'
      ? 'Connecting...'
      : callState === 'reconnecting'
      ? 'Reconnecting...'
      : callState === 'connected'
      ? formatDuration(callDuration)
      : callState === 'disconnected'
      ? 'Disconnected'
      : '';

  return (
    <>
      {/* Hidden audio elements so remote audio keeps playing even when minimized */}
      {remoteEntries.map(([uid, stream]) => (
        <RemoteAudioPlayer key={`audio-${uid}`} stream={stream} />
      ))}

      {/* Incoming Call Modal */}
      {incomingCall && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="glass-panel animate-scale-pop relative w-full max-w-sm overflow-hidden rounded-3xl border border-cyan-400/50 p-7 text-center shadow-[0_24px_70px_-12px_rgba(34,211,238,0.45)]">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400" />

            <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-blue-950/60 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-200">
              {incomingCall.callType === 'video' ? (
                <Video className="h-3.5 w-3.5 text-cyan-300" />
              ) : (
                <PhoneIncoming className="h-3.5 w-3.5 animate-pulse text-emerald-300" />
              )}
              Incoming {incomingCall.callType === 'video' ? 'Video' : 'Voice'} Call
            </div>

            <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center">
              <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/25" />
              <AvatarBadge
                src={incomingCall.caller?.avatar}
                name={incomingCall.caller?.name}
                sizeClass="relative h-22 w-22 text-2xl shadow-[0_0_32px_rgba(34,211,238,0.5)]"
              />
            </div>

            <h2 className="font-display text-xl font-bold text-white">
              {incomingCall.caller?.name || 'Room Member'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              In <span className="text-cyan-200">{incomingCall.roomTitle || 'Watch Room'}</span>
            </p>

            <div className="mt-7 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={onRejectIncoming}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-red-400/50 bg-red-600/90 px-4 py-3 text-xs font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-red-500 active:scale-95"
              >
                <PhoneOff className="h-4 w-4" />
                Reject
              </button>
              <button
                type="button"
                onClick={onAcceptIncoming}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-emerald-300/60 bg-emerald-500 px-4 py-3 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/35 transition hover:bg-emerald-400 active:scale-95"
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
        <div className="fixed bottom-5 right-5 z-[65] max-w-sm">
          <div
            className={`glass-panel animate-scale-pop flex items-start gap-3 rounded-2xl border p-4 shadow-2xl ${
              callState === 'error' ? 'border-red-500/50' : 'border-cyan-400/35'
            }`}
          >
            {callState === 'error' ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            ) : (
              <PhoneOff className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
            )}
            <div className="flex-1 text-xs">
              <p className="font-bold text-white">
                {callState === 'error' ? 'Call Unavailable' : 'Call Disconnected'}
              </p>
              <p className="mt-0.5 leading-relaxed text-slate-300">
                {callError || statusNote || 'The call has ended.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissBanner}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full Video Call Theater Modal */}
      {callType === 'video' &&
        !minimized &&
        ['calling', 'ringing', 'connecting', 'connected', 'reconnecting'].includes(callState) && (
          <div
            ref={videoModalRef}
            className={`fixed inset-0 z-[65] flex flex-col bg-[#02050e]/96 backdrop-blur-2xl ${
              isFullscreen ? 'p-0' : 'p-3 sm:p-6'
            }`}
          >
            <div
              className={`relative flex flex-1 flex-col overflow-hidden border border-cyan-400/30 bg-[#030816] shadow-[0_24px_90px_-15px_rgba(37,99,235,0.55)] ${
                isFullscreen ? 'rounded-none border-0' : 'mx-auto w-full max-w-5xl rounded-3xl'
              }`}
            >
              {/* Video Call Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-400/15 bg-[#040a1a]/90 px-4 py-3 sm:px-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40">
                    <Video className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-white">
                      Live Video Call
                    </p>
                    <p className="flex items-center gap-2 text-[11px] text-slate-300">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          callState === 'connected'
                            ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
                            : callState === 'reconnecting'
                            ? 'animate-ping bg-amber-400'
                            : 'animate-pulse bg-cyan-400'
                        }`}
                      />
                      <span className="font-mono">{statusLabel}</span>
                      {statusNote && callState !== 'connected' && (
                        <span className="text-slate-400">· {statusNote}</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMinimized(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-blue-950/50 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60"
                    title="Minimize to chat"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Minimize</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="rounded-xl border border-cyan-400/25 bg-blue-950/50 p-2 text-cyan-100 transition hover:border-cyan-400/60"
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
                <div className="flex items-center gap-2 border-b border-red-500/30 bg-red-950/50 px-4 py-2 text-xs text-red-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                  <span>{callError}</span>
                </div>
              )}

              {/* Remote Participants Stage */}
              <div className="relative flex-1 overflow-hidden p-3 sm:p-5">
                {remoteParticipants.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <div className="relative flex h-24 w-24 items-center justify-center">
                      <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/20" />
                      <AvatarBadge
                        src={user?.avatar}
                        name={user?.name}
                        sizeClass="relative h-20 w-20 text-xl"
                      />
                    </div>
                    <p className="font-display mt-4 text-base font-bold text-white">
                      {statusNote || 'Waiting for participant to answer...'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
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
                          className="relative flex h-full min-h-[220px] items-center justify-center overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#050c20]"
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
                              <p className="mt-3 text-sm font-bold text-white">{peer.name}</p>
                              <p className="mt-1 text-xs text-slate-400">
                                {peer.videoOff ? 'Camera Off' : 'Connecting video...'}
                              </p>
                            </div>
                          )}

                          {/* Participant Name & Mute Badge */}
                          <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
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
                <div className="absolute bottom-5 right-5 z-20 h-32 w-24 overflow-hidden rounded-2xl border-2 border-cyan-400/60 bg-[#04091a] shadow-[0_12px_36px_rgba(0,0,0,0.8)] sm:h-40 sm:w-56">
                  {localStream && !isVideoOff ? (
                    <StreamVideo
                      stream={localStream}
                      muted
                      mirrored={facingMode === 'user'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-[#060d24] p-2 text-center">
                      <AvatarBadge
                        src={user?.avatar}
                        name={user?.name}
                        sizeClass="h-11 w-11 text-xs"
                      />
                      <span className="mt-1.5 text-[10px] font-semibold text-slate-300">
                        Camera Off
                      </span>
                    </div>
                  )}
                  <div className="absolute bottom-1.5 left-2 flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-100">
                    <span>You</span>
                    {isMuted && <MicOff className="h-2.5 w-2.5 text-red-400" />}
                  </div>
                </div>
              </div>

              {/* Video Call Bottom Controls */}
              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-cyan-400/15 bg-[#040a1a]/95 px-4 py-4">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold transition ${
                    isMuted
                      ? 'border border-red-400/50 bg-red-500/20 text-red-200'
                      : 'border border-cyan-400/30 bg-blue-950/60 text-white hover:bg-blue-900/60'
                  }`}
                >
                  {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleVideo}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold transition ${
                    isVideoOff
                      ? 'border border-red-400/50 bg-red-500/20 text-red-200'
                      : 'border border-cyan-400/30 bg-blue-950/60 text-white hover:bg-blue-900/60'
                  }`}
                >
                  {isVideoOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                  <span>{isVideoOff ? 'Camera On' : 'Camera Off'}</span>
                </button>

                {canSwitchCamera && (
                  <button
                    type="button"
                    onClick={onSwitchCamera}
                    className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/30 bg-blue-950/60 px-4 py-3 text-xs font-bold text-cyan-100 transition hover:bg-blue-900/60"
                    title="Switch Front/Back Camera"
                  >
                    <SwitchCamera className="h-4 w-4" />
                    <span className="hidden sm:inline">Flip Camera</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onEndCall}
                  className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-red-600/35 transition hover:bg-red-500 active:scale-95"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>End Call</span>
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Compact Active Voice Call / Minimized Video Call Floating Dock */}
      {(callType === 'voice' || minimized) &&
        ['calling', 'ringing', 'connecting', 'connected', 'reconnecting'].includes(callState) && (
          <div className="fixed bottom-4 right-4 z-[65] w-[calc(100%-2rem)] max-w-sm">
            <div className="glass-panel animate-scale-pop overflow-hidden rounded-2xl border border-cyan-400/45 p-4 shadow-[0_20px_60px_-10px_rgba(37,99,235,0.6)]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative flex items-center -space-x-2">
                    {(remoteParticipants.length > 0 ? remoteParticipants : [user])
                      .slice(0, 3)
                      .map((p) => (
                        <AvatarBadge
                          key={p?.id || 'me'}
                          src={p?.avatar}
                          name={p?.name}
                          sizeClass="h-10 w-10 text-xs ring-2 ring-[#030714]"
                        />
                      ))}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs font-bold text-white">
                      {callType === 'video' ? (
                        <Video className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      )}
                      {remoteParticipants.length > 0
                        ? remoteParticipants.map((p) => p.name).join(', ')
                        : 'Calling room...'}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-cyan-200">
                      {callState === 'reconnecting' && (
                        <RefreshCw className="h-3 w-3 animate-spin text-amber-300" />
                      )}
                      <span>{statusLabel}</span>
                      {statusNote && callState !== 'connected' && (
                        <span className="truncate font-sans text-slate-400">· {statusNote}</span>
                      )}
                    </p>
                  </div>
                </div>

                {minimized && callType === 'video' && (
                  <button
                    type="button"
                    onClick={() => setMinimized(false)}
                    className="rounded-xl border border-cyan-400/35 bg-blue-950/60 p-2 text-cyan-200 transition hover:bg-blue-900/60"
                    title="Expand Video Call"
                  >
                    <Maximize className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {callError && (
                <p className="mt-2 rounded-lg bg-red-950/60 px-2.5 py-1.5 text-[11px] text-red-200">
                  {callError}
                </p>
              )}

              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                    isMuted
                      ? 'border border-red-400/50 bg-red-500/20 text-red-200'
                      : 'border border-cyan-400/25 bg-blue-950/60 text-cyan-100 hover:bg-blue-900/60'
                  }`}
                >
                  {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  {isMuted ? 'Unmute' : 'Mute'}
                </button>

                {callType === 'video' && (
                  <button
                    type="button"
                    onClick={onToggleVideo}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                      isVideoOff
                        ? 'border border-red-400/50 bg-red-500/20 text-red-200'
                        : 'border border-cyan-400/25 bg-blue-950/60 text-cyan-100 hover:bg-blue-900/60'
                    }`}
                  >
                    {isVideoOff ? (
                      <VideoOff className="h-3.5 w-3.5" />
                    ) : (
                      <Video className="h-3.5 w-3.5" />
                    )}
                    {isVideoOff ? 'Cam On' : 'Cam Off'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onEndCall}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2 text-xs font-bold text-white transition hover:bg-red-500"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  End
                </button>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
