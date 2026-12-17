import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  Clock,
  RotateCcw,
  Film,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
} from 'lucide-react';
import api, { getVideoStreamUrl } from '../services/api';
import { formatDuration, getRetentionLabel } from '../utils/format';
import { CINEMA_IMAGES } from '../assets/images';
import CinemaLoader from '../components/CinemaLoader';
import VideoOverlayControls from '../components/VideoOverlayControls';
import { useFullscreenPlayer } from '../hooks/useFullscreenPlayer';

export default function SoloWatchPage() {
  const { videoId } = useParams();
  const [searchParams] = useSearchParams();
  const shouldResume = searchParams.get('resume') === '1';

  const videoRef = useRef(null);
  const playerContainerRef = useRef(null);
  const lastSavedAtRef = useRef(0);
  const lastTickTimeRef = useRef(Date.now());
  const appliedInitialSeekRef = useRef(false);

  const [video, setVideo] = useState(null);
  const [savedPosition, setSavedPosition] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Custom player UI state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);

  const {
    isFullscreen,
    controlsVisible,
    skipFeedback,
    toggleFullscreen,
    showControlsTemporarily,
    handleVideoSurfaceTap,
  } = useFullscreenPlayer(playerContainerRef, isPlaying);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const { data } = await api.get(`/videos/${videoId}`);
        setVideo(data.video);
        setSavedPosition(Number(data.progress?.last_position_seconds || 0));
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load video.');
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [videoId]);

  const saveProgress = async (force = false) => {
    const el = videoRef.current;
    if (!el || !video || video.status !== 'available') return;

    const now = Date.now();
    if (!force && now - lastSavedAtRef.current < 8000) return;

    const delta = !el.paused
      ? Math.max(0, Math.round((now - lastTickTimeRef.current) / 1000))
      : 0;
    lastSavedAtRef.current = now;
    lastTickTimeRef.current = now;

    try {
      await api.post('/history/progress', {
        videoId: video.id,
        roomId: video.room_id,
        positionSeconds: el.currentTime || 0,
        durationSeconds: Number.isFinite(el.duration) ? el.duration : video.duration_seconds,
        watchedDeltaSeconds: delta,
        isCompleted:
          Number.isFinite(el.duration) &&
          el.duration > 5 &&
          el.currentTime / el.duration >= 0.95,
      });
    } catch {
      // Non-blocking progress save
    }
  };

  useEffect(() => {
    return () => {
      saveProgress(true);
    };
  }, [video]);

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    setDuration(el.duration || 0);

    if (shouldResume && savedPosition > 0 && !appliedInitialSeekRef.current) {
      appliedInitialSeekRef.current = true;
      const resumeAt = Math.min(savedPosition, el.duration || savedPosition);
      el.currentTime = resumeAt;
      setCurrentTime(resumeAt);
    }

    if (video && !video.duration_seconds && Number.isFinite(el.duration) && el.duration > 0) {
      api.patch(`/videos/${video.id}/duration`, { durationSeconds: el.duration }).catch(() => {});
    }
  };

  const togglePlayPause = () => {
    const el = videoRef.current;
    if (!el) return;
    showControlsTemporarily();
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleRelativeSeek = (deltaSeconds) => {
    const el = videoRef.current;
    if (!el) return;
    const maxDur =
      Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration || 0;
    const rawTarget = (el.currentTime || 0) + deltaSeconds;
    const clampedTarget =
      maxDur > 0 ? Math.min(maxDur, Math.max(0, rawTarget)) : Math.max(0, rawTarget);
    el.currentTime = clampedTarget;
    setCurrentTime(clampedTarget);
    saveProgress(true);
  };

  if (loading) {
    return <CinemaLoader label="Charging Replay Vault stream..." />;
  }

  if (error || !video) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 text-center">
          <AlertTriangle className="mx-auto h-11 w-11 text-cyan-400" />
          <h1 className="font-display mt-4 text-xl font-bold text-white">Video Unavailable</h1>
          <p className="mt-2 text-sm text-slate-400">{error || 'This video cannot be played.'}</p>
          <Link
            to="/history"
            className="btn-electric-cyan mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-cyan-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Replay Vault
          </Link>
        </div>
      </div>
    );
  }

  const isUnavailable = video.status !== 'available';

  return (
    <div className="relative overflow-hidden">
      {/* Electric-blue cinema backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-cover bg-center opacity-30 blur-sm"
        style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-gradient-to-b from-[#02040a]/60 to-[#02040a]"
      />

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="glass-panel mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
          <div className="flex items-center gap-3.5">
            <Link
              to="/history"
              className="rounded-xl border border-cyan-400/25 bg-blue-950/40 p-2.5 text-cyan-200 transition hover:border-cyan-400/60 hover:bg-blue-900/50 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-cyan-400" />
                <h1 className="font-display text-lg font-bold text-white sm:text-xl">
                  {video.title}
                </h1>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Replay Mode · From <span className="text-cyan-200">{video.room_title}</span> ·{' '}
                {video.room_status === 'active'
                  ? 'Room Active'
                  : getRetentionLabel(video.retention_expires_at)}
              </p>
            </div>
          </div>

          {savedPosition > 0 && !shouldResume && !isUnavailable && (
            <button
              onClick={() => {
                if (videoRef.current) {
                  videoRef.current.currentTime = savedPosition;
                  setCurrentTime(savedPosition);
                }
              }}
              className="btn-electric-cyan inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-cyan-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Jump to saved ({formatDuration(savedPosition)})
            </button>
          )}
        </div>

        {isUnavailable ? (
          <div className="glass-panel rounded-3xl p-12 text-center">
            <Clock className="mx-auto h-11 w-11 text-cyan-400/70" />
            <h2 className="font-display mt-3 text-lg font-bold text-white">
              7-Day Retention Period Expired
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-400">
              The video file was automatically deleted after retention ended. Your Watch History
              record remains preserved.
            </p>
          </div>
        ) : (
          <div
            ref={playerContainerRef}
            onMouseMove={showControlsTemporarily}
            onTouchStart={showControlsTemporarily}
            className={`cinema-player-container overflow-hidden bg-black ${
              isFullscreen
                ? 'fixed inset-0 z-[100] m-0 flex h-[100dvh] w-screen items-center justify-center rounded-none border-0'
                : 'glass-panel rounded-3xl border border-cyan-400/30 shadow-[0_25px_75px_-15px_rgba(37,99,235,0.45)]'
            }`}
          >
            <div
              className={
                isFullscreen
                  ? 'relative flex h-full w-full items-center justify-center bg-black'
                  : 'relative'
              }
            >
              <video
                ref={videoRef}
                src={getVideoStreamUrl(video.id)}
                playsInline
                muted={isMuted}
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={() => {
                  if (videoRef.current) {
                    setCurrentTime(videoRef.current.currentTime);
                  }
                  saveProgress(false);
                }}
                onPause={() => {
                  setIsPlaying(false);
                  saveProgress(true);
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  saveProgress(true);
                }}
                onPlay={() => {
                  setIsPlaying(true);
                  lastTickTimeRef.current = Date.now();
                }}
                onClick={(e) =>
                  handleVideoSurfaceTap(e, {
                    onSeekDelta: handleRelativeSeek,
                    onTogglePlay: togglePlayPause,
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
                isPlaying={isPlaying}
                controlsVisible={controlsVisible}
                skipFeedback={skipFeedback}
                onTogglePlay={togglePlayPause}
              />

              {/* Fullscreen Top Overlay (Title + Exit Full Screen) */}
              {isFullscreen && (
                <div
                  className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 py-3.5 transition-opacity duration-300 ${
                    controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{video.title}</p>
                    <p className="text-[11px] text-cyan-200/80">{video.room_title}</p>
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

              {/* YouTube-Style Player Controls Bar (Auto-Hides When Playing) */}
              <div
                onMouseEnter={showControlsTemporarily}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  showControlsTemporarily();
                }}
                onClick={(e) => e.stopPropagation()}
                className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/95 via-black/80 to-transparent px-3 pb-2.5 pt-6 transition-opacity duration-300 sm:px-5 sm:pb-4 sm:pt-10 ${
                  controlsVisible || !isPlaying
                    ? 'opacity-100'
                    : 'pointer-events-none opacity-0'
                }`}
              >
                {/* Progress Bar */}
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
                    className="cinema-slider flex-1 cursor-pointer"
                  />
                  <span className="w-12 font-mono text-xs text-slate-400">
                    {formatDuration(duration)}
                  </span>
                </div>

                {/* Controls Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4 fill-current" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 fill-current" />
                          <span>Play</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        showControlsTemporarily();
                        setIsMuted((m) => !m);
                      }}
                      className="rounded-xl p-2 text-slate-300 transition hover:bg-blue-500/15 hover:text-cyan-200"
                      title={isMuted ? 'Unmute' : 'Mute'}
                    >
                      {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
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
        )}
      </div>
    </div>
  );
}
