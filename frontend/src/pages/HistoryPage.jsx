import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  Play,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Film,
} from 'lucide-react';
import api from '../services/api';
import {
  formatDateTime,
  formatDuration,
  getRetentionLabel,
} from '../utils/format';
import { CINEMA_IMAGES } from '../assets/images';

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);

  const loadHistory = async () => {
    try {
      const { data } = await api.get('/history');
      setHistory(data.history || []);
    } catch (err) {
      console.error('Failed to load watch history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleRemoveItem = async (historyId) => {
    try {
      await api.delete(`/history/${historyId}`);
      setHistory((prev) => prev.filter((item) => item.id !== historyId));
    } catch (err) {
      console.error('Delete history item failed:', err);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear your entire personal Watch History? This cannot be undone.')) {
      return;
    }
    setClearing(true);
    try {
      await api.delete('/history');
      setHistory([]);
    } catch (err) {
      console.error('Clear history failed:', err);
    } finally {
      setClearing(false);
    }
  };

  const completedCount = history.filter((item) => item.is_completed).length;
  const replayableCount = history.filter((item) => item.can_watch_again).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <div className="glass-panel animate-fade-up relative mb-8 overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: `url(${CINEMA_IMAGES.electricLightning})` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#02050f]/94 via-[#030b20]/84 to-[#02050f]/70"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
              <History className="h-7 w-7 text-cyan-400" />
              The{' '}
              <span className="bg-gradient-to-r from-sky-300 to-blue-400 bg-clip-text text-transparent">
                Replay Vault
              </span>
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Videos stay streamable for 7 days after a room closes or expires. Your personal
              history logs stay saved even after video files expire.
            </p>
            {history.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
                <span className="rounded-full border border-cyan-400/25 bg-[#030c22]/80 px-3 py-1 text-slate-200">
                  {history.length} Watched
                </span>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-emerald-300">
                  {completedCount} Completed
                </span>
                <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3 py-1 text-cyan-200">
                  {replayableCount} Replayable
                </span>
              </div>
            )}
          </div>

          {history.length > 0 && (
            <button
              onClick={handleClearAll}
              disabled={clearing}
              className="inline-flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-950/40 px-4 py-2.5 text-xs font-semibold text-red-200 transition hover:bg-red-900/50 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {clearing ? 'Clearing...' : 'Clear All History'}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-28 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : history.length === 0 ? (
        <div className="glass-card rounded-3xl border-dashed border-cyan-400/25 p-12 text-center">
          <Film className="mx-auto h-11 w-11 text-cyan-400/70" />
          <h2 className="font-display mt-3 text-lg font-bold text-slate-100">
            No Watch History Yet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Videos you watch inside CINOVA rooms will automatically lock in here.
          </p>
          <Link
            to="/dashboard"
            className="btn-electric-primary mt-6 inline-block rounded-xl px-6 py-2.5 text-sm font-bold text-white"
          >
            Explore Rooms
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((item) => {
            const dur = Number(item.duration_seconds || 0);
            const pos = Number(item.last_position_seconds || 0);
            const pct = dur > 0 ? Math.min(100, Math.round((pos / dur) * 100)) : 0;

            return (
              <div
                key={item.id}
                className="glass-card glass-card-hover flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display truncate text-base font-bold text-white">
                      {item.video_title}
                    </h3>
                    {item.is_completed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 ring-1 ring-sky-400/35">
                        <Clock className="h-3 w-3" />
                        In Progress ({pct}%)
                      </span>
                    )}

                    {item.is_available ? (
                      <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200 ring-1 ring-cyan-400/30">
                        {item.room_status === 'active'
                          ? 'Available (Room Active)'
                          : getRetentionLabel(item.retention_expires_at)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
                        <AlertTriangle className="h-3 w-3" />
                        Unavailable (Expired)
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                    <span>
                      Room: <span className="text-slate-200">{item.room_title || 'Private Room'}</span>
                    </span>
                    <span>Last watched: {formatDateTime(item.last_watched_at)}</span>
                    <span className="font-mono text-cyan-200/80">
                      Position: {formatDuration(pos)}
                      {dur > 0 ? ` / ${formatDuration(dur)}` : ''}
                    </span>
                  </div>

                  <div className="mt-3 h-2 max-w-md overflow-hidden rounded-full bg-blue-950/70">
                    <div
                      className={`h-full rounded-full ${
                        item.is_completed
                          ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.7)]'
                          : 'bg-gradient-to-r from-blue-500 to-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.75)]'
                      }`}
                      style={{ width: `${item.is_completed ? 100 : pct || 4}%` }}
                    />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.can_watch_again ? (
                    <Link
                      to={`/watch/${item.video_id}${!item.is_completed && pos > 0 ? '?resume=1' : ''}`}
                      className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {!item.is_completed && pos > 0 ? 'Resume' : 'Watch Again'}
                    </Link>
                  ) : (
                    <span
                      title="Video file was deleted after the 7-day retention period"
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-500"
                    >
                      File Deleted
                    </span>
                  )}

                  <button
                    onClick={() => handleRemoveItem(item.id)}
                    title="Remove from Watch History"
                    className="rounded-xl border border-cyan-400/20 bg-white/[0.03] p-2.5 text-slate-400 transition hover:border-red-400/45 hover:bg-red-950/40 hover:text-red-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
