import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  LogIn,
  Play,
  Users,
  Film,
  Clock,
  Crown,
  Copy,
  Check,
  AlertCircle,
  Send,
  ArrowRight,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatDuration, getRetentionLabel } from '../utils/format';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState([]);
  const [continueWatching, setContinueWatching] = useState([]);
  const [loading, setLoading] = useState(true);

  // Create room form
  const [roomTitle, setRoomTitle] = useState('');
  const [maxMembers, setMaxMembers] = useState(5);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Join room form
  const [joinInput, setJoinInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [removedPrompt, setRemovedPrompt] = useState(null);
  const [rejoinRequested, setRejoinRequested] = useState(false);

  const [copiedId, setCopiedId] = useState(null);

  const fetchDashboardData = async () => {
    try {
      const [roomsRes, cwRes] = await Promise.all([
        api.get('/rooms'),
        api.get('/history/continue-watching'),
      ]);
      setRooms(roomsRes.data.rooms || []);
      setContinueWatching(cwRes.data.items || []);
    } catch (err) {
      console.error('Dashboard load failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const { data } = await api.post('/rooms', {
        title: roomTitle.trim() || `${user.name}'s Watch Party`,
        maxMembers,
      });
      navigate(`/room/${data.room.id}`);
    } catch (err) {
      setCreateError(
        err.response?.data?.message ||
          'Cannot reach the backend server. Make sure the backend is running on port 5000.'
      );
    } finally {
      setCreating(false);
    }
  };

  const extractRoomIdentifier = (raw) => {
    const trimmed = raw.trim();
    const inviteMatch = trimmed.match(/\/join\/([a-zA-Z0-9_-]+)/);
    if (inviteMatch) return inviteMatch[1];
    return trimmed;
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    setJoinError('');
    setRemovedPrompt(null);

    const identifier = extractRoomIdentifier(joinInput);
    if (!identifier) {
      setJoinError('Enter a room code or paste an invitation link.');
      return;
    }

    setJoining(true);
    try {
      const { data } = await api.post('/rooms/join', { roomCode: identifier });
      navigate(`/room/${data.room.id}`);
    } catch (err) {
      const resp = err.response?.data;
      if (resp?.code === 'REMOVED_REQUIRES_APPROVAL') {
        setRemovedPrompt(resp);
        setRejoinRequested(Boolean(resp.hasPendingRequest));
      } else {
        setJoinError(
          resp?.message ||
            'Cannot reach the backend server. Make sure the backend is running on port 5000.'
        );
      }
    } finally {
      setJoining(false);
    }
  };

  const handleSendRejoinRequest = async () => {
    if (!removedPrompt?.roomId) return;
    try {
      await api.post(`/rooms/${removedPrompt.roomId}/rejoin-request`);
      setRejoinRequested(true);
    } catch (err) {
      setJoinError(err.response?.data?.message || 'Failed to request approval.');
    }
  };

  const handleCopyInvite = async (room) => {
    const url = `${window.location.origin}/join/${room.invite_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(room.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Greeting Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            Welcome back, <span className="text-rose-400">{user?.name}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Start a private movie room, join friends with a code, or pick up where you left off.
          </p>
        </div>
        <Link
          to="/history"
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10"
        >
          <Clock className="h-4 w-4 text-rose-400" />
          View Watch History
        </Link>
      </div>

      {/* Continue Watching Section */}
      {continueWatching.length > 0 && (
        <section className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              <Play className="h-5 w-5 text-rose-500" />
              Continue Watching
            </h2>
            <span className="text-xs text-slate-400">
              Your personal unfinished videos
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {continueWatching.map((item) => {
              const duration = Number(item.duration_seconds || 0);
              const pos = Number(item.last_position_seconds || 0);
              const pct = duration > 0 ? Math.min(100, Math.round((pos / duration) * 100)) : 0;

              return (
                <div
                  key={item.id}
                  className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111520] p-5 transition hover:border-rose-500/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 font-semibold text-white">
                        {item.video_title}
                      </h3>
                      <span className="shrink-0 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                        {pct}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      From <span className="text-slate-300">{item.room_title}</span>
                    </p>

                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between text-xs text-slate-400">
                        <span>Stopped at {formatDuration(pos)}</span>
                        <span>{duration ? formatDuration(duration) : '—'}</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400"
                          style={{ width: `${pct || 5}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-400">
                      {item.room_status === 'active'
                        ? 'Room Active'
                        : getRetentionLabel(item.retention_expires_at)}
                    </span>
                    <Link
                      to={`/watch/${item.video_id}?resume=1`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Resume
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Create & Join Room Cards */}
      <section className="mb-10 grid gap-6 lg:grid-cols-2">
        {/* Create Room */}
        <div className="rounded-2xl border border-white/10 bg-[#111520] p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Create Private Room</h2>
              <p className="text-xs text-slate-400">
                Up to 5 members (including you as the host)
              </p>
            </div>
          </div>

          {createError && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          <form onSubmit={handleCreateRoom} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Room Title
              </label>
              <input
                type="text"
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                placeholder="Friday Movie Night"
                maxLength={150}
                className="w-full rounded-xl border border-white/10 bg-[#090b10] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Max Room Capacity (1–5)
              </label>
              <select
                value={maxMembers}
                onChange={(e) => setMaxMembers(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-[#090b10] px-4 py-2.5 text-sm text-white outline-none focus:border-rose-500"
              >
                {[2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} Members {n === 5 ? '(Recommended Max)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:bg-rose-500 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              {creating ? 'Creating Room...' : 'Create Watching Room'}
            </button>
          </form>
        </div>

        {/* Join Room */}
        <div className="rounded-2xl border border-white/10 bg-[#111520] p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <LogIn className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Join a Room</h2>
              <p className="text-xs text-slate-400">
                Enter a unique room code or paste an invitation link
              </p>
            </div>
          </div>

          {joinError && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{joinError}</span>
            </div>
          )}

          {removedPrompt && (
            <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <p>{removedPrompt.message}</p>
              {rejoinRequested ? (
                <p className="mt-2 font-semibold text-emerald-300">
                  Rejoin request sent! Try joining again once the host approves.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleSendRejoinRequest}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
                >
                  <Send className="h-3.5 w-3.5" />
                  Request Host Approval
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleJoinRoom} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Room Code or Invite Link
              </label>
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="e.g. ABCD-EF23 or http://localhost:5173/join/..."
                className="w-full rounded-xl border border-white/10 bg-[#090b10] px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-500"
              />
            </div>

            <div className="rounded-xl border border-white/5 bg-[#090b10]/70 p-3 text-xs text-slate-400">
              Private rooms strictly enforce a maximum capacity of 5 members and reject
              unauthorized access.
            </div>

            <button
              type="submit"
              disabled={joining}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 py-3 text-sm font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {joining ? 'Joining...' : 'Join Private Room'}
            </button>
          </form>
        </div>
      </section>

      {/* My Rooms List */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Your Watching Rooms</h2>
          <span className="text-xs text-slate-400">{rooms.length} room(s)</span>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-40 animate-pulse rounded-2xl border border-white/5 bg-[#111520]"
              />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-[#111520]/50 p-10 text-center">
            <Film className="mx-auto h-9 w-9 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-slate-300">No rooms yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first private room or enter a friend&apos;s room code above.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => {
              const isActive = room.status === 'active';
              return (
                <div
                  key={room.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111520] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 font-semibold text-white">{room.title}</h3>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-500/20 text-slate-400'
                        }`}
                      >
                        {room.status}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        {room.my_role === 'host' && (
                          <Crown className="h-3.5 w-3.5 text-amber-400" />
                        )}
                        Host: {room.creator_name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {room.active_member_count}/{room.max_members}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Film className="h-3.5 w-3.5" />
                        {room.available_video_count} videos
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-lg border border-white/5 bg-[#090b10] px-3 py-2 text-xs">
                      <span className="font-mono text-slate-300">{room.room_code}</span>
                      {isActive && (
                        <button
                          onClick={() => handleCopyInvite(room)}
                          className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
                        >
                          {copiedId === room.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Invite Link
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/5 pt-3">
                    <span className="text-[11px] text-slate-500">
                      {isActive
                        ? `Created ${formatDateTime(room.created_at)}`
                        : getRetentionLabel(room.retention_expires_at)}
                    </span>
                    {isActive ? (
                      <button
                        onClick={async () => {
                          try {
                            await api.post('/rooms/join', { roomCode: room.room_code });
                            navigate(`/room/${room.id}`);
                          } catch (err) {
                            setJoinError(
                              err.response?.data?.message || 'Unable to enter room.'
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-600"
                      >
                        Enter
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <Link
                        to="/history"
                        className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
                      >
                        Watch History
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
