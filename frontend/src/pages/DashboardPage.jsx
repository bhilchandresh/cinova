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
  ClipboardPaste,
  AlertCircle,
  Send,
  ArrowRight,
  Clapperboard,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { formatDateTime, formatDuration, getInitials, getRetentionLabel } from '../utils/format';
import { copyToClipboard } from '../utils/clipboard';
import { CINEMA_IMAGES } from '../assets/images';
import StreamingPlatformHub from '../components/StreamingPlatformHub';

export default function DashboardPage() {
  const { user } = useAuth();
  const { buddies, incomingRequests, roomInvites, respondRoomInvite } = useBuddies();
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
  const [busyInviteId, setBusyInviteId] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [launchingPlatformRoom, setLaunchingPlatformRoom] = useState(false);
  const [platformLaunchError, setPlatformLaunchError] = useState('');
  const [roomFilter, setRoomFilter] = useState('all'); // 'all' | 'active' | 'past'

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
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(room.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleRespondRoomInvite = async (inviteId, action) => {
    setInviteError('');
    setBusyInviteId(inviteId);
    try {
      await respondRoomInvite(inviteId, action);
    } catch (err) {
      setInviteError(err.response?.data?.message || 'Unable to respond to room invite.');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handlePasteJoin = async () => {
    try {
      if (navigator?.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setJoinInput(text.trim());
          setJoinError('');
        }
      }
    } catch {
      // Clipboard read denied by browser
    }
  };

  const onlineBuddyCount = buddies.filter((b) => b.is_online).length;
  const activeRoomsCount = rooms.filter((r) => r.status === 'active').length;
  const pastRoomsCount = rooms.length - activeRoomsCount;
  const filteredRooms = [...rooms]
    .sort((a, b) => {
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (a.status !== 'active' && b.status === 'active') return 1;
      return 0;
    })
    .filter((r) => {
      if (roomFilter === 'active') return r.status === 'active';
      if (roomFilter === 'past') return r.status !== 'active';
      return true;
    });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Electric Command Lounge Hero Banner */}
      <section className="glass-panel animate-fade-up relative mb-9 overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-50"
          style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#02050f]/95 via-[#030b20]/84 to-[#02050f]/65"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/75 to-transparent"
        />

        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/40 bg-[#020a1c]/80 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-200 backdrop-blur-md">
              <Zap className="h-3 w-3 fill-current text-cyan-300" />
              CINOVA Command Lounge
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Welcome back,{' '}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
                {user?.name}
              </span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300">
              Create a private watch room, join a friend with a room code, or continue watching
              where you left off.
            </p>

            {/* Quick Stats Strip */}
            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-[#030c22]/75 px-3 py-1.5 text-cyan-100 backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                {activeRoomsCount} Active Room{activeRoomsCount === 1 ? '' : 's'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-[#030c22]/75 px-3 py-1.5 text-slate-200 backdrop-blur-md">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                {onlineBuddyCount} Friend{onlineBuddyCount === 1 ? '' : 's'} Online
              </span>
              {continueWatching.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-[#030c22]/75 px-3 py-1.5 text-slate-200 backdrop-blur-md">
                  <Play className="h-3 w-3 text-cyan-300" />
                  {continueWatching.length} To Resume
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/buddies"
              className="btn-electric-cyan inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-cyan-100"
            >
              <UserPlus className="h-4 w-4 text-cyan-300" />
              <span>Friends ({onlineBuddyCount} online)</span>
              {incomingRequests.length > 0 && (
                <span className="rounded-full bg-cyan-400 px-1.5 py-0.5 text-[11px] font-bold text-slate-950">
                  {incomingRequests.length}
                </span>
              )}
            </Link>
            <Link
              to="/history"
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/25 bg-[#030b1f]/80 px-4 py-2.5 text-sm font-medium text-slate-100 backdrop-blur-md transition hover:border-cyan-400/55 hover:bg-blue-900/40"
            >
              <Clock className="h-4 w-4 text-sky-400" />
              Watch History
            </Link>
          </div>
        </div>
      </section>

      {/* Incoming Direct Room Invites from Buddies */}
      {roomInvites.length > 0 && (
        <section className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
              <Clapperboard className="h-5 w-5 text-cyan-400" />
              Direct Room Drops ({roomInvites.length})
            </h2>
            <span className="text-xs text-slate-400">One-tap entry—no code needed</span>
          </div>

          {inviteError && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{inviteError}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roomInvites.map((inv) => {
              const isBusy = busyInviteId === inv.id;
              return (
                <div
                  key={inv.id}
                  className="glass-card glass-card-hover relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border-cyan-400/45 p-5 shadow-[0_12px_35px_-12px_rgba(37,99,235,0.45)]"
                >
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-blue-500 to-cyan-300" />
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-500/40 to-cyan-400/30 text-xs font-bold text-cyan-100 ring-2 ring-cyan-400/45">
                      {inv.sender_avatar ? (
                        <img
                          src={inv.sender_avatar}
                          alt={inv.sender_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(inv.sender_name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-cyan-300">
                        {inv.sender_name} invited you
                      </p>
                      <h3 className="truncate text-sm font-bold text-white">{inv.room_title}</h3>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {inv.active_member_count}/{inv.max_members} seats
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRespondRoomInvite(inv.id, 'accept')}
                      disabled={isBusy}
                      className="btn-electric-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isBusy ? 'Joining...' : 'Join Room'}
                    </button>
                    <button
                      onClick={() => handleRespondRoomInvite(inv.id, 'decline')}
                      disabled={isBusy}
                      className="rounded-xl border border-cyan-400/20 bg-white/5 px-3 py-2.5 text-xs text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Continue Watching Section */}
      {continueWatching.length > 0 && (
        <section className="mb-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
              <Play className="h-5 w-5 text-cyan-400" />
              Pick Up Where You Left Off
            </h2>
            <span className="text-xs text-slate-400">Your personal unfinished queue</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {continueWatching.map((item) => {
              const duration = Number(item.duration_seconds || 0);
              const pos = Number(item.last_position_seconds || 0);
              const pct = duration > 0 ? Math.min(100, Math.round((pos / duration) * 100)) : 0;

              return (
                <div
                  key={item.id}
                  className="glass-card glass-card-hover group flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-1 font-semibold text-white">
                        {item.video_title}
                      </h3>
                      <span className="shrink-0 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300 ring-1 ring-cyan-400/35">
                        {pct}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      From <span className="text-slate-200">{item.room_title}</span>
                    </p>

                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between font-mono text-[11px] text-slate-400">
                        <span>Paused at {formatDuration(pos)}</span>
                        <span>{duration ? formatDuration(duration) : '—'}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-blue-950/70">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.8)]"
                          style={{ width: `${pct || 5}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-cyan-400/15 pt-3.5">
                    <span className="text-[11px] text-slate-400">
                      {item.room_status === 'active'
                        ? 'Room Active'
                        : getRetentionLabel(item.retention_expires_at)}
                    </span>
                    <Link
                      to={`/watch/${item.video_id}?resume=1`}
                      className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white"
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

      {/* Create & Join Room Command Decks */}
      <section className="mb-10 grid gap-6 lg:grid-cols-2">
        {/* Create Room */}
        <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-blue-600/20 blur-3xl"
          />
          <div className="relative mb-5 flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/35 to-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40">
              <PlusCircle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">Create a Watch Room</h2>
              <p className="text-xs text-slate-400">
                Up to 5 seats (including you as host)
              </p>
            </div>
          </div>

          {createError && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{createError}</span>
            </div>
          )}

          <form onSubmit={handleCreateRoom} className="relative space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Room Name (Optional)
              </label>
              <input
                type="text"
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                placeholder={`${user?.name || 'Movie'}'s Watch Party`}
                maxLength={150}
                className="input-electric w-full rounded-xl px-4 py-3 text-sm placeholder-slate-500 outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Max Seats
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[2, 3, 4, 5].map((n) => {
                  const selected = maxMembers === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setMaxMembers(n)}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        selected
                          ? 'border-cyan-400/70 bg-blue-600/35 text-white shadow-[0_0_16px_-4px_rgba(34,211,238,0.6)]'
                          : 'border-cyan-400/15 bg-[#030712]/80 text-slate-300 hover:border-cyan-400/40 hover:text-white'
                      }`}
                    >
                      {n} Seats
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={creating}
              className="btn-electric-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              {creating ? 'Creating Room...' : 'Create Watch Room'}
            </button>
          </form>
        </div>

        {/* Join Room */}
        <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-cyan-500/20 blur-3xl"
          />
          <div className="relative mb-5 flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/30 to-blue-600/20 text-sky-300 ring-1 ring-sky-400/40">
              <LogIn className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">Join a Room</h2>
              <p className="text-xs text-slate-400">
                Enter a room code or paste an invite link from a friend
              </p>
            </div>
          </div>

          {joinError && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-3 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{joinError}</span>
            </div>
          )}

          {removedPrompt && (
            <div className="mb-4 rounded-xl border border-cyan-400/35 bg-blue-950/45 p-3.5 text-xs text-cyan-100">
              <p>{removedPrompt.message}</p>
              {rejoinRequested ? (
                <p className="mt-2 font-semibold text-emerald-300">
                  Rejoin request sent! Try joining again once the host approves.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleSendRejoinRequest}
                  className="btn-electric-cyan mt-2.5 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold text-cyan-100"
                >
                  <Send className="h-3.5 w-3.5" />
                  Request Host Approval
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleJoinRoom} className="relative space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                Room Code or Invite Link
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value);
                    setJoinError('');
                  }}
                  placeholder="e.g. ABCD-EF23 or invite link"
                  className="input-electric w-full rounded-xl py-3 pl-4 pr-20 text-sm placeholder-slate-500 outline-none"
                />
                {joinInput ? (
                  <button
                    type="button"
                    onClick={() => setJoinInput('')}
                    className="absolute right-2.5 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    title="Clear"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePasteJoin}
                    className="absolute right-2.5 inline-flex items-center gap-1 rounded-lg border border-cyan-400/25 bg-blue-950/60 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 transition hover:border-cyan-400/60 hover:bg-blue-900/60"
                  >
                    <ClipboardPaste className="h-3 w-3" />
                    Paste
                  </button>
                )}
              </div>
            </div>

            <div className="glass-inset rounded-xl p-3.5 text-xs leading-relaxed text-slate-400">
              Private rooms strictly allow up to 5 members and block unauthorized entry.
            </div>

            <button
              type="submit"
              disabled={joining}
              className="btn-electric-cyan inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-cyan-100 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {joining ? 'Joining...' : 'Join Private Room'}
            </button>
          </form>
        </div>
      </section>

      {/* My Rooms List */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-white">Your Rooms</h2>
          <div className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/20 bg-[#03091a]/80 p-1 text-xs">
            {[
              { id: 'all', label: `All (${rooms.length})` },
              { id: 'active', label: `Active (${activeRoomsCount})` },
              { id: 'past', label: `Past (${pastRoomsCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoomFilter(tab.id)}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  roomFilter === tab.id
                    ? 'bg-blue-600/35 text-cyan-100 ring-1 ring-cyan-400/45'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card h-44 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="glass-card rounded-3xl border-dashed border-cyan-400/25 p-12 text-center">
            <Film className="mx-auto h-10 w-10 text-cyan-400/70" />
            <p className="mt-3 text-sm font-semibold text-slate-200">
              {rooms.length === 0 ? 'No rooms yet' : `No ${roomFilter} rooms`}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {rooms.length === 0
                ? "Create your first private room or enter a friend's room code above."
                : 'Switch tabs above to view your other rooms.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map((room) => {
              const isActive = room.status === 'active';
              return (
                <div
                  key={room.id}
                  className="glass-card glass-card-hover flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display line-clamp-1 text-base font-bold text-white">
                        {room.title}
                      </h3>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isActive
                            ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/40'
                            : 'bg-slate-800/70 text-slate-400'
                        }`}
                      >
                        {isActive && (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.95)]" />
                        )}
                        {room.status}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        {room.my_role === 'host' && <Crown className="h-3.5 w-3.5 text-cyan-300" />}
                        Host: <span className="text-slate-200">{room.creator_name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-sky-400" />
                        {room.active_member_count}/{room.max_members}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Film className="h-3.5 w-3.5 text-blue-400" />
                        {room.available_video_count} videos
                      </span>
                    </div>

                    <div className="glass-inset mt-3.5 flex items-center justify-between rounded-xl px-3.5 py-2 text-xs">
                      <span className="font-mono font-semibold text-cyan-200">
                        {room.room_code}
                      </span>
                      {isActive && (
                        <button
                          onClick={() => handleCopyInvite(room)}
                          className="inline-flex items-center gap-1 font-semibold text-cyan-300 transition hover:text-cyan-200"
                        >
                          {copiedId === room.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span className="text-emerald-300">Copied</span>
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

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-cyan-400/15 pt-3.5">
                    <span className="text-[11px] text-slate-400">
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
                        className="btn-electric-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Enter
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <Link
                        to="/history"
                        className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-blue-500/15"
                      >
                        Replay Vault
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Watch From Your Favourite Platform */}
      <div className="mt-10">
        <StreamingPlatformHub
          mode="dashboard"
          isHost
          submitting={launchingPlatformRoom}
          serverError={platformLaunchError}
          onSubmitLink={async ({ platformId, url, title, platform }) => {
            setPlatformLaunchError('');
            setLaunchingPlatformRoom(true);
            try {
              const roomName = title
                ? `${title} (${platform.name})`
                : `${user?.name || 'Squad'}'s ${platform.name} Watch Party`;
              const { data } = await api.post('/rooms', {
                title: roomName.slice(0, 150),
                maxMembers: 5,
                platformId,
                platformUrl: url,
                platformTitle: title,
              });
              navigate(`/room/${data.room.id}`);
              return true;
            } catch (err) {
              setPlatformLaunchError(
                err.response?.data?.message || 'Unable to launch watch room with that platform link.'
              );
              return false;
            } finally {
              setLaunchingPlatformRoom(false);
            }
          }}
        />
      </div>
    </div>
  );
}
