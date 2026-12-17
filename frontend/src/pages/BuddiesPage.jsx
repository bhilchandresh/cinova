import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clapperboard,
  Clock,
  Copy,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { formatDateTime, getInitials } from '../utils/format';
import { copyToClipboard } from '../utils/clipboard';
import { CINEMA_IMAGES } from '../assets/images';

export default function BuddiesPage() {
  const { user } = useAuth();
  const {
    buddies,
    incomingRequests,
    outgoingRequests,
    roomInvites,
    loading,
    sendBuddyRequest,
    respondBuddyRequest,
    cancelBuddyRequest,
    removeBuddy,
    respondRoomInvite,
    getRelationshipWith,
  } = useBuddies();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [busyKey, setBusyKey] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev.text === text ? { type: '', text: '' } : prev));
    }, 4000);
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get('/buddies/search', { params: { q: trimmed } });
        if (!cancelled) {
          setSearchResults(data.users || []);
          setHasSearched(true);
        }
      } catch (err) {
        if (!cancelled) {
          showFeedback('error', err.response?.data?.message || 'Search failed.');
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleCopyBuddyId = async () => {
    if (!user?.id) return;
    const ok = await copyToClipboard(`#${user.id}`);
    if (ok) {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleSendRequest = async (targetUser) => {
    setBusyKey(`req-${targetUser.id}`);
    try {
      const res = await sendBuddyRequest(targetUser.id);
      showFeedback('success', res.message || `Friend request sent to ${targetUser.name}.`);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to send friend request.');
    } finally {
      setBusyKey('');
    }
  };

  const handleRespondRequest = async (friendshipId, action) => {
    setBusyKey(`resp-${friendshipId}`);
    try {
      const res = await respondBuddyRequest(friendshipId, action);
      showFeedback('success', res.message || 'Updated friend request.');
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to respond to request.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCancelRequest = async (friendshipId) => {
    setBusyKey(`cancel-${friendshipId}`);
    try {
      await cancelBuddyRequest(friendshipId);
      showFeedback('success', 'Friend request cancelled.');
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to cancel request.');
    } finally {
      setBusyKey('');
    }
  };

  const handleRemoveBuddy = async (buddy) => {
    if (!window.confirm(`Remove ${buddy.name} from your buddy list?`)) return;
    setBusyKey(`remove-${buddy.user_id}`);
    try {
      await removeBuddy(buddy.user_id);
      showFeedback('success', `${buddy.name} removed from your buddies.`);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to remove buddy.');
    } finally {
      setBusyKey('');
    }
  };

  const handleRespondInvite = async (inviteId, action) => {
    setBusyKey(`inv-${inviteId}`);
    try {
      await respondRoomInvite(inviteId, action);
    } catch (err) {
      showFeedback('error', err.response?.data?.message || 'Failed to handle room invite.');
    } finally {
      setBusyKey('');
    }
  };

  const onlineCount = buddies.filter((b) => b.is_online).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Electric Lightning Header Banner */}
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

        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Your{' '}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-400 bg-clip-text text-transparent">
                Inner Circle
              </span>
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-300">
              Add your squad once, then drop one-tap direct invites straight into any watch room.
            </p>
          </div>

          <div className="flex items-center gap-2.5 rounded-2xl border border-cyan-400/30 bg-[#020818]/80 px-4 py-2.5 text-xs backdrop-blur-md">
            <span className="text-slate-400">Your Buddy ID:</span>
            <span className="font-cyber font-bold text-cyan-300">#{user?.id}</span>
            <button
              onClick={handleCopyBuddyId}
              className="ml-1 inline-flex items-center gap-1 rounded-lg bg-blue-500/20 px-2.5 py-1 font-semibold text-cyan-100 transition hover:bg-blue-500/35"
            >
              {copiedId ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`animate-fade-up mb-6 flex items-center gap-2.5 rounded-2xl border p-4 text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/40 bg-red-950/45 text-red-200'
              : 'border-cyan-400/40 bg-blue-950/50 text-cyan-100'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Pending Direct Room Invites */}
      {roomInvites.length > 0 && (
        <section className="mb-8">
          <h2 className="font-display mb-3.5 flex items-center gap-2 text-lg font-bold text-white">
            <Clapperboard className="h-5 w-5 text-cyan-400" />
            Direct Room Drops ({roomInvites.length})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {roomInvites.map((inv) => {
              const isBusy = busyKey === `inv-${inv.id}`;
              return (
                <div
                  key={inv.id}
                  className="glass-card glass-card-hover relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border-cyan-400/40 p-5 shadow-[0_12px_32px_-12px_rgba(37,99,235,0.45)]"
                >
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-blue-500 to-cyan-300" />
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-500/40 to-cyan-400/30 text-sm font-bold text-cyan-100 ring-2 ring-cyan-400/45">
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
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-cyan-300">
                        <span className="font-semibold">{inv.sender_name}</span> summoned you
                      </p>
                      <h3 className="mt-0.5 truncate text-base font-bold text-white">
                        {inv.room_title}
                      </h3>
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-sky-400" />
                          {inv.active_member_count}/{inv.max_members} seats
                        </span>
                        <span>•</span>
                        <span>{formatDateTime(inv.created_at)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRespondInvite(inv.id, 'accept')}
                      disabled={isBusy}
                      className="btn-electric-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      {isBusy ? 'Joining...' : 'Join Directly'}
                    </button>
                    <button
                      onClick={() => handleRespondInvite(inv.id, 'decline')}
                      disabled={isBusy}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-400/20 bg-white/5 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                      Decline
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Find Buddies & Friend Requests */}
        <div className="space-y-6 lg:col-span-5">
          {/* Search Users */}
          <section className="glass-panel rounded-3xl p-5 sm:p-6">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-white">
              <UserPlus className="h-5 w-5 text-cyan-400" />
              Find &amp; Add Squad
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Search by display name, email address, or Buddy ID (e.g. #4).
            </p>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, or #ID..."
                className="input-electric w-full rounded-xl py-2.5 pl-10 pr-9 text-sm placeholder-slate-500 outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2.5">
              {searching ? (
                <p className="py-4 text-center text-xs text-slate-400">Searching users...</p>
              ) : hasSearched && searchResults.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">
                  No users matched &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                searchResults.map((result) => {
                  const rel = getRelationshipWith(result.id);
                  const status = rel.status !== 'none' ? rel.status : result.relationship;
                  const friendshipId = rel.friendshipId || result.friendship_id;

                  return (
                    <div
                      key={result.id}
                      className="glass-inset flex items-center justify-between gap-3 rounded-xl p-3"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500/25 text-xs font-bold text-cyan-200 ring-1 ring-cyan-400/35">
                          {result.avatar ? (
                            <img
                              src={result.avatar}
                              alt={result.name}
                              className="h-full w-full rounded-full object-cover"
                            />
                          ) : (
                            getInitials(result.name)
                          )}
                          {result.is_online && (
                            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-cyan-400 ring-2 ring-[#030610]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-white">
                            {result.name}{' '}
                            <span className="font-mono text-[11px] font-normal text-slate-500">
                              #{result.id}
                            </span>
                          </p>
                          <p className="truncate text-[11px] text-slate-400">{result.email}</p>
                        </div>
                      </div>

                      {status === 'accepted' ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 ring-1 ring-cyan-400/30">
                          <UserCheck className="h-3.5 w-3.5" />
                          Squad
                        </span>
                      ) : status === 'pending_outgoing' ? (
                        <button
                          onClick={() => handleCancelRequest(friendshipId)}
                          disabled={busyKey === `cancel-${friendshipId}`}
                          className="shrink-0 rounded-lg border border-cyan-400/20 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/10"
                        >
                          Cancel
                        </button>
                      ) : status === 'pending_incoming' ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            onClick={() => handleRespondRequest(friendshipId, 'accept')}
                            disabled={busyKey === `resp-${friendshipId}`}
                            className="btn-electric-primary rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handleRespondRequest(friendshipId, 'decline')}
                            disabled={busyKey === `resp-${friendshipId}`}
                            className="rounded-lg bg-white/10 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-white/20"
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleSendRequest(result)}
                          disabled={busyKey === `req-${result.id}`}
                          className="btn-electric-primary inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Incoming Friend Requests */}
          <section className="glass-panel rounded-3xl p-5 sm:p-6">
            <h2 className="font-display flex items-center justify-between text-base font-bold text-white">
              <span className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-sky-400" />
                Friend Requests
              </span>
              {incomingRequests.length > 0 && (
                <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-400/35">
                  {incomingRequests.length} incoming
                </span>
              )}
            </h2>

            {incomingRequests.length === 0 && outgoingRequests.length === 0 ? (
              <p className="mt-4 py-4 text-center text-xs text-slate-500">
                No pending friend requests right now.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {incomingRequests.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Incoming
                    </p>
                    {incomingRequests.map((req) => (
                      <div
                        key={req.friendship_id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-cyan-400/30 bg-blue-950/35 p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-xs font-semibold text-cyan-200">
                            {req.avatar ? (
                              <img
                                src={req.avatar}
                                alt={req.name}
                                className="h-full w-full rounded-full object-cover"
                              />
                            ) : (
                              getInitials(req.name)
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">{req.name}</p>
                            <p className="truncate text-[11px] text-slate-400">{req.email}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            onClick={() => handleRespondRequest(req.friendship_id, 'accept')}
                            disabled={busyKey === `resp-${req.friendship_id}`}
                            className="btn-electric-primary rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handleRespondRequest(req.friendship_id, 'decline')}
                            disabled={busyKey === `resp-${req.friendship_id}`}
                            className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] text-slate-300 transition hover:bg-white/20"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {outgoingRequests.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Sent Requests
                    </p>
                    {outgoingRequests.map((req) => (
                      <div
                        key={req.friendship_id}
                        className="glass-inset flex items-center justify-between gap-3 rounded-xl p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-xs font-semibold text-cyan-200">
                            {getInitials(req.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">{req.name}</p>
                            <p className="text-[11px] text-slate-500">Awaiting acceptance</p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleCancelRequest(req.friendship_id)}
                          disabled={busyKey === `cancel-${req.friendship_id}`}
                          className="shrink-0 rounded-lg border border-cyan-400/20 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 transition hover:bg-white/10"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Accepted Buddy List */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
              <Users className="h-5 w-5 text-cyan-400" />
              My Squad ({buddies.length})
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-400/35">
              <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.95)]" />
              {onlineCount} online
            </span>
          </div>

          {loading && buddies.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="glass-inset h-16 animate-pulse rounded-xl" />
              ))}
            </div>
          ) : buddies.length === 0 ? (
            <div className="glass-inset rounded-2xl border-dashed border-cyan-400/25 p-12 text-center">
              <Users className="mx-auto h-10 w-10 text-cyan-400/70" />
              <p className="mt-3 text-sm font-semibold text-slate-200">No squad members yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                Search for friends on the left and send a request. Once accepted, you can invite
                them directly into any watch room!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {buddies.map((buddy) => (
                <div
                  key={buddy.user_id}
                  className="glass-inset flex items-center justify-between gap-3 rounded-2xl p-3.5 transition hover:border-cyan-400/40"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/35 to-cyan-400/25 text-xs font-bold text-cyan-100 ring-1 ring-cyan-400/35">
                      {buddy.avatar ? (
                        <img
                          src={buddy.avatar}
                          alt={buddy.name}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        getInitials(buddy.name)
                      )}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[#030610] ${
                          buddy.is_online
                            ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]'
                            : 'bg-slate-600'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-white">{buddy.name}</p>
                        <span className="font-mono text-[11px] text-slate-500">
                          #{buddy.user_id}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-400">
                        <span className={buddy.is_online ? 'text-cyan-300' : 'text-slate-500'}>
                          {buddy.is_online ? 'Online' : 'Offline'}
                        </span>
                        <span className="mx-1.5 text-slate-600">•</span>
                        <span>{buddy.email}</span>
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleRemoveBuddy(buddy)}
                    disabled={busyKey === `remove-${buddy.user_id}`}
                    title="Remove buddy"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-cyan-400/20 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:border-red-400/45 hover:bg-red-950/40 hover:text-red-200"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
