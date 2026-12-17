import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  FastForward,
  Maximize,
  Minimize,
  Pause,
  Play,
  RefreshCw,
  Rewind,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDuration } from '../utils/format';
import { copyToClipboard } from '../utils/clipboard';
import PlatformLogo from './PlatformLogo';

let youtubeApiPromise = null;

function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') prevCallback();
      resolve(window.YT);
    };

    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => reject(new Error('Failed to load YouTube IFrame API'));
      document.head.appendChild(tag);
    }
  });

  return youtubeApiPromise;
}

export default function YouTubeSyncPlayer({
  videoId,
  externalUrl,
  title,
  playbackState,
  onPlaybackAction,
  onSyncRequest,
  isFullscreen,
  onToggleFullscreen,
  syncNotice,
}) {
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const playbackStateRef = useRef(playbackState);
  const suppressLocalEventRef = useRef(false);
  const autoplayCheckTimerRef = useRef(null);

  const [playerReady, setPlayerReady] = useState(false);
  const [embedError, setEmbedError] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    playbackStateRef.current = playbackState;
  }, [playbackState]);

  const applyPlaybackToYouTube = (state) => {
    const player = playerRef.current;
    if (!player || typeof player.getCurrentTime !== 'function' || !state) return;

    const basePos =
      state.computed_position_seconds !== undefined
        ? Number(state.computed_position_seconds)
        : Number(state.position_seconds || 0);
    const serverTs = Number(state.server_timestamp || Date.now());
    const lag = state.is_playing ? Math.max(0, (Date.now() - serverTs) / 1000) : 0;
    const targetPos = Math.max(0, basePos + lag);

    const ytDuration = typeof player.getDuration === 'function' ? Number(player.getDuration() || 0) : 0;
    if (ytDuration > 0) setDuration(ytDuration);

    const clampedTarget = ytDuration > 0 ? Math.min(targetPos, ytDuration) : targetPos;
    const ytCurrent = Number(player.getCurrentTime() || 0);

    suppressLocalEventRef.current = true;

    if (Number.isFinite(clampedTarget) && Math.abs(ytCurrent - clampedTarget) > 1.25) {
      player.seekTo(clampedTarget, true);
      setCurrentTime(clampedTarget);
    }

    const ytState = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
    if (state.is_playing) {
      if (ytState !== 1 && ytState !== 3) {
        player.playVideo();
        if (autoplayCheckTimerRef.current) clearTimeout(autoplayCheckTimerRef.current);
        autoplayCheckTimerRef.current = setTimeout(() => {
          const stNow = playerRef.current?.getPlayerState?.();
          if (playbackStateRef.current?.is_playing && stNow !== 1 && stNow !== 3) {
            setAutoplayBlocked(true);
          }
        }, 1200);
      }
    } else if (ytState === 1 || ytState === 3) {
      player.pauseVideo();
      setAutoplayBlocked(false);
    }

    setTimeout(() => {
      suppressLocalEventRef.current = false;
    }, 350);
  };

  // Initialize / re-initialize YouTube Player when videoId changes
  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;

    setPlayerReady(false);
    setEmbedError('');
    setAutoplayBlocked(false);
    setCurrentTime(0);
    setDuration(0);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;

        if (playerRef.current && typeof playerRef.current.destroy === 'function') {
          playerRef.current.destroy();
          playerRef.current = null;
        }

        hostRef.current.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.className = 'h-full w-full';
        hostRef.current.appendChild(mountNode);

        playerRef.current = new YT.Player(mountNode, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0,
            controls: 1,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              setPlayerReady(true);
              const dur = Number(event.target.getDuration() || 0);
              if (dur > 0) setDuration(dur);
              applyPlaybackToYouTube(playbackStateRef.current);
            },
            onStateChange: (event) => {
              if (cancelled || suppressLocalEventRef.current) return;
              const YTState = window.YT?.PlayerState;
              if (!YTState) return;

              const currentPos = Number(event.target.getCurrentTime?.() || 0);
              if (event.data === YTState.PLAYING) {
                setAutoplayBlocked(false);
                if (!playbackStateRef.current?.is_playing) {
                  onPlaybackAction('play', currentPos);
                }
              } else if (event.data === YTState.PAUSED) {
                if (playbackStateRef.current?.is_playing) {
                  onPlaybackAction('pause', currentPos);
                }
              }
            },
            onError: (event) => {
              if (cancelled) return;
              const code = Number(event.data);
              if (code === 101 || code === 150) {
                setEmbedError(
                  'The video owner has disabled external embedding for this YouTube video. Use "Open on YouTube" below to watch it officially.'
                );
              } else if (code === 100) {
                setEmbedError(
                  'This YouTube video is private or unavailable. Check the link or open it directly on YouTube.'
                );
              } else {
                setEmbedError(
                  'YouTube could not load embedded playback for this video. You can still open it directly on YouTube.'
                );
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setEmbedError(
            'Unable to load the YouTube IFrame Player API (check internet connection or ad-blocker). Use "Open on YouTube" instead.'
          );
        }
      });

    return () => {
      cancelled = true;
      if (autoplayCheckTimerRef.current) clearTimeout(autoplayCheckTimerRef.current);
      if (playerRef.current && typeof playerRef.current.destroy === 'function') {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [videoId]);

  // Apply incoming Socket.IO playback updates
  useEffect(() => {
    if (!playerReady || !playbackState) return;
    applyPlaybackToYouTube(playbackState);
  }, [playerReady, playbackState]);

  // Keep UI progress bar & periodic drift check updated
  useEffect(() => {
    if (!playerReady) return;
    const timer = setInterval(() => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;

      const t = Number(player.getCurrentTime() || 0);
      const d = Number(player.getDuration?.() || 0);
      setCurrentTime(t);
      if (d > 0) setDuration(d);

      const st = playbackStateRef.current;
      if (st?.is_playing) {
        const basePos =
          st.computed_position_seconds !== undefined
            ? Number(st.computed_position_seconds)
            : Number(st.position_seconds || 0);
        const elapsed = Math.max(0, (Date.now() - Number(st.server_timestamp || Date.now())) / 1000);
        const expected = basePos + elapsed;
        if (Math.abs(t - expected) > 1.8) {
          suppressLocalEventRef.current = true;
          player.seekTo(d > 0 ? Math.min(expected, d) : expected, true);
          setTimeout(() => {
            suppressLocalEventRef.current = false;
          }, 300);
        }
      }
    }, 500);
    return () => clearInterval(timer);
  }, [playerReady]);

  const handleSeekTo = (targetSec) => {
    const player = playerRef.current;
    const clamped = duration > 0 ? Math.min(duration, Math.max(0, targetSec)) : Math.max(0, targetSec);
    setCurrentTime(clamped);
    if (player && typeof player.seekTo === 'function') {
      suppressLocalEventRef.current = true;
      player.seekTo(clamped, true);
      setTimeout(() => {
        suppressLocalEventRef.current = false;
      }, 300);
    }
    onPlaybackAction('seek', clamped);
  };

  const handleRelativeSkip = (deltaSeconds) => {
    const player = playerRef.current;
    const nowPos = player?.getCurrentTime ? Number(player.getCurrentTime() || 0) : currentTime;
    handleSeekTo(nowPos + deltaSeconds);
  };

  const handleManualPlay = () => {
    const player = playerRef.current;
    if (!player) return;
    setAutoplayBlocked(false);
    player.playVideo?.();
    onSyncRequest?.();
  };

  const handleCopyUrl = async () => {
    if (!externalUrl) return;
    const ok = await copyToClipboard(externalUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className={
        isFullscreen
          ? 'relative flex h-full w-full flex-col bg-black'
          : 'relative flex w-full flex-col bg-black'
      }
    >
      {/* Top Platform Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/20 bg-[#040919]/95 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <PlatformLogo platformId="youtube" compact />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-white">
              {title || 'YouTube Watch Party'}
            </p>
            <p className="truncate text-[11px] text-emerald-300/90">
              Official YouTube IFrame Sync Active
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-1.5 text-[11px] font-semibold text-red-200 transition hover:bg-red-500/25"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Platform</span>
          </a>
          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-blue-950/50 px-3 py-1.5 text-[11px] font-semibold text-cyan-100 transition hover:border-cyan-400/60"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Link'}</span>
          </button>
        </div>
      </div>

      {/* Video Surface */}
      <div className={isFullscreen ? 'relative flex-1 bg-black' : 'relative aspect-video w-full bg-black'}>
        <div ref={hostRef} className="h-full w-full" />

        {syncNotice && (
          <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-full border border-cyan-400/40 bg-[#020818]/90 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 shadow-lg backdrop-blur-md">
            {syncNotice}
          </div>
        )}

        {autoplayBlocked && !embedError && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#02050f]/85 p-4 text-center backdrop-blur-md">
            <p className="mb-4 max-w-sm text-sm text-slate-200">
              Your browser blocked automatic YouTube playback. Tap below to play and lock sync with the room.
            </p>
            <button
              type="button"
              onClick={handleManualPlay}
              className="btn-electric-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white"
            >
              <Play className="h-4 w-4 fill-current" />
              Play &amp; Sync YouTube
            </button>
          </div>
        )}

        {embedError && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#030714]/95 p-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h3 className="font-display text-base font-bold text-white">
              Embedded Playback Not Permitted
            </h3>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-300">{embedError}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-electric-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open on YouTube
              </a>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="btn-electric-cyan inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-cyan-100"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Synchronized Room Controls Bar */}
      {!embedError && (
        <div className="border-t border-cyan-400/15 bg-[#030714]/95 px-4 py-3">
          <div className="mb-2.5 flex items-center gap-3">
            <span className="w-12 text-right font-mono text-xs text-cyan-200">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              onMouseUp={(e) => handleSeekTo(Number(e.currentTarget.value))}
              onTouchEnd={(e) => handleSeekTo(Number(e.currentTarget.value))}
              className="cinema-slider flex-1 cursor-pointer"
            />
            <span className="w-12 font-mono text-xs text-slate-400">
              {formatDuration(duration)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onPlaybackAction(playbackState?.is_playing ? 'pause' : 'play', currentTime)
                }
                className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
              >
                {playbackState?.is_playing ? (
                  <>
                    <Pause className="h-3.5 w-3.5 fill-current" />
                    <span>Pause All</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Play All</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleRelativeSkip(-10)}
                title="Backward 10 seconds for all"
                className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/25 bg-blue-950/45 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
              >
                <Rewind className="h-3.5 w-3.5 text-cyan-300" />
                <span>-10s</span>
              </button>

              <button
                type="button"
                onClick={() => handleRelativeSkip(10)}
                title="Forward 10 seconds for all"
                className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/25 bg-blue-950/45 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
              >
                <span>+10s</span>
                <FastForward className="h-3.5 w-3.5 text-cyan-300" />
              </button>

              <button
                type="button"
                onClick={() => onSyncRequest?.()}
                title="Resync with room"
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-blue-950/45 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:border-cyan-400/60 hover:bg-blue-900/50"
              >
                <RefreshCw className="h-3.5 w-3.5 text-cyan-300" />
                <span className="hidden sm:inline">Sync</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const player = playerRef.current;
                  const nextMuted = !isMuted;
                  setIsMuted(nextMuted);
                  if (nextMuted) player?.mute?.();
                  else {
                    player?.unMute?.();
                    player?.setVolume?.(volume || 100);
                  }
                }}
                className="rounded-xl p-2 text-slate-300 transition hover:bg-blue-500/15 hover:text-cyan-200"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setIsMuted(v === 0);
                  const player = playerRef.current;
                  if (v === 0) player?.mute?.();
                  else {
                    player?.unMute?.();
                    player?.setVolume?.(v);
                  }
                }}
                className="cinema-slider hidden w-20 sm:block"
              />
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-blue-950/45 p-2 text-cyan-200 transition hover:border-cyan-400/60 hover:bg-blue-900/50 hover:text-white"
                title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
              >
                {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
