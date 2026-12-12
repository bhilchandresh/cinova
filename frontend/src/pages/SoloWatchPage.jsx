import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Clock, RotateCcw } from 'lucide-react';
import api, { getVideoStreamUrl } from '../services/api';
import { formatDuration, getRetentionLabel } from '../utils/format';

export default function SoloWatchPage() {
  const { videoId } = useParams();
  const [searchParams] = useSearchParams();
  const shouldResume = searchParams.get('resume') === '1';

  const videoRef = useRef(null);
  const lastSavedAtRef = useRef(0);
  const lastTickTimeRef = useRef(Date.now());
  const appliedInitialSeekRef = useRef(false);

  const [video, setVideo] = useState(null);
  const [savedPosition, setSavedPosition] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

    if (shouldResume && savedPosition > 0 && !appliedInitialSeekRef.current) {
      appliedInitialSeekRef.current = true;
      el.currentTime = Math.min(savedPosition, el.duration || savedPosition);
    }

    if (video && !video.duration_seconds && Number.isFinite(el.duration) && el.duration > 0) {
      api.patch(`/videos/${video.id}/duration`, { durationSeconds: el.duration }).catch(() => {});
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="mt-4 text-xl font-bold text-white">Video Unavailable</h1>
        <p className="mt-2 text-sm text-slate-400">{error || 'This video cannot be played.'}</p>
        <Link
          to="/history"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/15"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Watch History
        </Link>
      </div>
    );
  }

  const isUnavailable = video.status !== 'available';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/history"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-white">{video.title}</h1>
            <p className="text-xs text-slate-400">
              Replay Mode · From {video.room_title} ·{' '}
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
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Jump to saved ({formatDuration(savedPosition)})
          </button>
        )}
      </div>

      {isUnavailable ? (
        <div className="rounded-2xl border border-white/10 bg-[#111520] p-12 text-center">
          <Clock className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-3 text-lg font-semibold text-white">
            7-Day Retention Period Expired
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            The video file was automatically deleted after retention ended. Your Watch History record
            remains preserved.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
          <video
            ref={videoRef}
            src={getVideoStreamUrl(video.id)}
            controls
            playsInline
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={() => saveProgress(false)}
            onPause={() => saveProgress(true)}
            onEnded={() => saveProgress(true)}
            onPlay={() => {
              lastTickTimeRef.current = Date.now();
            }}
            className="aspect-video w-full bg-black"
          />
        </div>
      )}
    </div>
  );
}
