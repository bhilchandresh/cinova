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

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
            <History className="h-7 w-7 text-rose-500" />
            Personal Watch History
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Videos remain replayable for 7 days after a room closes or expires. History records stay
            saved even after video files are deleted.
          </p>
        </div>

        {history.length > 0 && (
          <button
            onClick={handleClearAll}
            disabled={clearing}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" />
            {clearing ? 'Clearing...' : 'Clear All History'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-white/5 bg-[#111520]"
            />
          ))}
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#111520]/60 p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-slate-500" />
          <h2 className="mt-3 text-base font-semibold text-slate-200">
            No Watch History Yet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Videos you watch inside CineCrew rooms will automatically appear here.
          </p>
          <Link
            to="/dashboard"
            className="mt-5 inline-block rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-500"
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
                className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#111520] p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-base font-semibold text-white">
                      {item.video_title}
                    </h3>
                    {item.is_completed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                        <Clock className="h-3 w-3" />
                        Partially Watched ({pct}%)
                      </span>
                    )}

                    {item.is_available ? (
                      <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                        {item.room_status === 'active'
                          ? 'Available (Room Active)'
                          : getRetentionLabel(item.retention_expires_at)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/20 px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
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
                    <span>
                      Position: {formatDuration(pos)}
                      {dur > 0 ? ` / ${formatDuration(dur)}` : ''}
                    </span>
                  </div>

                  <div className="mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        item.is_completed
                          ? 'bg-emerald-500'
                          : 'bg-gradient-to-r from-rose-500 to-amber-400'
                      }`}
                      style={{ width: `${item.is_completed ? 100 : pct || 4}%` }}
                    />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.can_watch_again ? (
                    <Link
                      to={`/watch/${item.video_id}${!item.is_completed && pos > 0 ? '?resume=1' : ''}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {!item.is_completed && pos > 0 ? 'Resume' : 'Watch Again'}
                    </Link>
                  ) : (
                    <span
                      title="Video file was deleted after the 7-day retention period"
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-slate-500"
                    >
                      File Deleted
                    </span>
                  )}

                  <button
                    onClick={() => handleRemoveItem(item.id)}
                    title="Remove from Watch History"
                    className="rounded-xl border border-white/10 p-2 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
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
