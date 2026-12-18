import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Clock, RotateCcw, Send, Share2, Trash2, X, Zap } from 'lucide-react';
import AssetSvgIcon from '../components/AssetSvgIcon';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { formatDateTime, formatDuration, getInitials, getRetentionLabel } from '../utils/format';
import { copyToClipboard } from '../utils/clipboard';
import StreamingPlatformHub from '../components/StreamingPlatformHub';
import ShareRoomModal from '../components/ShareRoomModal';
import LottieAnimation from '../components/LottieAnimation';
import heroAnimationData from '../assets/bdFDNhKTy2.json';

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
  const [roomActionNotice, setRoomActionNotice] = useState({ type: '', text: '' });
  const [shareRoomTarget, setShareRoomTarget] = useState(null);
  const [roomToDelete, setRoomToDelete] = useState(null);
  const [deletingRoom, setDeletingRoom] = useState(false);
  const [rejoiningRoomId, setRejoiningRoomId] = useState(null);
  const [launchingPlatformRoom, setLaunchingPlatformRoom] = useState(false);
  const [platformLaunchError, setPlatformLaunchError] = useState('');
  const [roomFilter, setRoomFilter] = useState('all'); // 'all' | 'active' | 'past'
  const [activeDropdown, setActiveDropdown] = useState(null); // null | 'create' | 'join'
  const [hubUploadFile, setHubUploadFile] = useState(null);
  const [hubUploadTitle, setHubUploadTitle] = useState('');
  const [hubUploading, setHubUploading] = useState(false);
  const [hubUploadProgress, setHubUploadProgress] = useState(0);
  const [hubUploadError, setHubUploadError] = useState('');

  const handleDashboardVideoUpload = async (e) => {
    e.preventDefault();
    if (!hubUploadFile) {
      setHubUploadError('Please choose a video file first.');
      return;
    }

    setHubUploadError('');
    setHubUploading(true);
    setHubUploadProgress(0);

    try {
      const roomName =
        hubUploadTitle.trim() || `${user?.name || 'Squad'}'s Watch Party`;
      const { data: roomData } = await api.post('/rooms', {
        title: roomName.slice(0, 150),
        maxMembers: 5,
      });

      const createdRoomId = roomData.room.id;
      const formData = new FormData();
      formData.append('video', hubUploadFile);
      if (hubUploadTitle.trim()) {
        formData.append('title', hubUploadTitle.trim());
      }

      try {
        await api.post(`/rooms/${createdRoomId}/videos`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setHubUploadProgress(Math.round((evt.loaded / evt.total) * 100));
            }
          },
        });
      } catch (uploadErr) {
        await fetchDashboardData();
        setHubUploadError(
          uploadErr.response?.data?.message ||
            'Room was created, but video upload failed.'
        );
        return;
      }

      setHubUploadFile(null);
      setHubUploadTitle('');
      setHubUploadProgress(0);
      navigate(`/room/${createdRoomId}`);
    } catch (err) {
      setHubUploadError(
        err.response?.data?.message || 'Unable to launch watch room with that video.'
      );
    } finally {
      setHubUploading(false);
    }
  };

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
    const socket = getSocket();
    if (!socket) return undefined;

    const handleRoomDeleted = ({ roomId: deletedId, message }) => {
      setRooms((prev) => prev.filter((r) => Number(r.id) !== Number(deletedId)));
      if (message) {
        setRoomActionNotice({ type: 'info', text: message });
      }
    };

    const handleRejoinReviewed = ({ roomId: revRoomId, roomTitle: revTitle, decision }) => {
      setRooms((prev) =>
        prev.map((r) =>
          Number(r.id) === Number(revRoomId) ? { ...r, my_rejoin_status: decision } : r
        )
      );
      setRoomActionNotice({
        type: decision === 'approved' ? 'success' : 'error',
        text:
          decision === 'approved'
            ? `Host approved your request to rejoin "${revTitle || 'room'}"! You can join now.`
            : `Host rejected your request to rejoin "${revTitle || 'room'}".`,
      });
    };

    socket.on('room:deleted', handleRoomDeleted);
    socket.on('room:rejoin_reviewed', handleRejoinReviewed);
    return () => {
      socket.off('room:deleted', handleRoomDeleted);
      socket.off('room:rejoin_reviewed', handleRejoinReviewed);
    };
  }, []);

  const handleConfirmDeleteRoom = async () => {
    if (!roomToDelete || deletingRoom) return;
    setDeletingRoom(true);
    try {
      await api.delete(`/rooms/${roomToDelete.id}`);
      setRooms((prev) => prev.filter((r) => Number(r.id) !== Number(roomToDelete.id)));
      setRoomActionNotice({
        type: 'success',
        text: `"${roomToDelete.title}" has been permanently deleted.`,
      });
      setRoomToDelete(null);
    } catch (err) {
      setRoomActionNotice({
        type: 'error',
        text: err.response?.data?.message || 'Unable to delete room.',
      });
      setRoomToDelete(null);
    } finally {
      setDeletingRoom(false);
    }
  };

  const handleRejoinRoomCard = async (room) => {
    setRoomActionNotice({ type: '', text: '' });
    setRejoiningRoomId(room.id);
    try {
      await api.post('/rooms/join', { roomCode: room.room_code });
      navigate(`/room/${room.id}`);
    } catch (err) {
      const resp = err.response?.data;
      if (resp?.code === 'REMOVED_REQUIRES_APPROVAL') {
        try {
          await api.post(`/rooms/${room.id}/rejoin-request`);
          setRooms((prev) =>
            prev.map((r) =>
              Number(r.id) === Number(room.id) ? { ...r, my_rejoin_status: 'pending' } : r
            )
          );
          setRoomActionNotice({
            type: 'success',
            text: `Rejoin request sent to ${room.creator_name} for "${room.title}".`,
          });
        } catch (reqErr) {
          setRoomActionNotice({
            type: 'error',
            text: reqErr.response?.data?.message || 'Unable to send rejoin request.',
          });
        }
      } else {
        setRoomActionNotice({
          type: 'error',
          text: resp?.message || 'Unable to rejoin room. It may have ended or been deleted.',
        });
      }
    } finally {
      setRejoiningRoomId(null);
    }
  };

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
    <div className="min-h-full overflow-x-clip bg-black text-white">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        {/* Command Lounge Hero Banner */}
        <section className="mb-7 overflow-visible rounded-2xl border border-[#383842] bg-[#0B0B10] px-5 py-4 sm:px-8 sm:py-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
            {/* Left Section */}
            <div className="min-w-0 flex-1">
              <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-[#383842] bg-[#050507] px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[#FFFFFF]">
                <Zap className="h-3 w-3 fill-current text-[#a78bfa]" />
                CINOVA Command Lounge
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#FFFFFF] sm:text-4xl">
                Welcome back, <span className="text-[#c4b5fd]">{user?.name}</span>
              </h1>
              <p className="mt-2 max-w-xl text-sm text-[#A1A1AA]">
                Create a private watch room, join a friend with a room code, or continue watching
                where you left off.
              </p>

              {/* Quick Stats & Action Buttons Row */}
              <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#383842] bg-[#050507] px-3.5 py-1.5 font-medium text-[#FFFFFF]">
                  <span className="h-2 w-2 rounded-full bg-[#4B0082]" />
                  {activeRoomsCount} Active Room{activeRoomsCount === 1 ? '' : 's'}
                </span>
                {continueWatching.length > 0 && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-[#383842] bg-[#050507] px-3.5 py-1.5 font-medium text-[#FFFFFF]">
                    <AssetSvgIcon name="play" className="h-3.5 w-3.5 text-[#A1A1AA]" />
                    {continueWatching.length} To Resume
                  </span>
                )}
                <Link
                  to="/buddies"
                  className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#383842] bg-[#050507] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] shadow-none transition-colors hover:border-[#4B0082] hover:bg-[#4B0082]"
                >
                  <AssetSvgIcon name="addfriend" className="h-3.5 w-3.5 text-[#FFFFFF]" />
                  <span>Friends ({onlineBuddyCount} online)</span>
                  {incomingRequests.length > 0 && (
                    <span className="rounded-full bg-[#4B0082] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#FFFFFF] group-hover:bg-[#050507]">
                      {incomingRequests.length}
                    </span>
                  )}
                </Link>
                <Link
                  to="/history"
                  className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#383842] bg-[#050507] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] shadow-none transition-colors hover:border-[#4B0082] hover:bg-[#4B0082]"
                >
                  <AssetSvgIcon name="watchhistory" className="h-3.5 w-3.5 text-[#FFFFFF]" />
                  <span>Watch History</span>
                </Link>
              </div>
            </div>

            {/* Right Section: Full-Size Circular Lottie Animation (trimmed transparent canvas margins) */}
            <div className="-my-6 flex shrink-0 items-center justify-center sm:-my-7 md:-my-7 md:justify-end lg:-my-8">
              <LottieAnimation
                animationData={heroAnimationData}
                loop={true}
                autoplay={true}
                ariaLabel="CINOVA watch lounge animation"
                className="aspect-square w-[220px] max-w-full sm:w-[256px] md:w-[210px] lg:w-[240px] xl:w-[256px]"
              />
            </div>
          </div>
        </section>

        {/* Incoming Direct Room Invites from Buddies */}
        {roomInvites.length > 0 && (
          <section className="mb-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
                <AssetSvgIcon name="video" className="h-5 w-5 text-[#a78bfa]" />
                Direct Room Drops ({roomInvites.length})
              </h2>
              <span className="text-xs text-white/60">One-tap entry—no code needed</span>
            </div>

            {inviteError && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-500/45 bg-[#1c090c] p-3 text-xs text-red-200">
                <AssetSvgIcon name="info" className="h-4 w-4 text-red-400" />
                <span>{inviteError}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {roomInvites.map((inv) => {
                const isBusy = busyInviteId === inv.id;
                return (
                  <div
                    key={inv.id}
                    className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-white/15 bg-[#0a0a0d] p-5 transition-colors hover:border-white/30"
                  >
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-[#6d28d9]" />
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-[#14141a] text-xs font-bold text-white">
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
                        <p className="text-xs font-semibold text-[#c4b5fd]">
                          {inv.sender_name} invited you
                        </p>
                        <h3 className="truncate text-sm font-bold text-white">{inv.room_title}</h3>
                        <p className="mt-0.5 text-[11px] text-white/60">
                          {inv.active_member_count}/{inv.max_members} seats
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRespondRoomInvite(inv.id, 'accept')}
                        disabled={isBusy}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#7c3aed] bg-[#6d28d9] px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#5b21b6] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isBusy ? 'Joining...' : 'Join Room'}
                      </button>
                      <button
                        onClick={() => handleRespondRoomInvite(inv.id, 'decline')}
                        disabled={isBusy}
                        className="rounded-xl border border-white/15 bg-[#121217] px-3 py-2.5 text-xs text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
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

        {/* Create & Join Room Compact Triggers & Dropdowns */}
        <section className="mb-10">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              aria-expanded={activeDropdown === 'create'}
              onClick={() =>
                setActiveDropdown((prev) => (prev === 'create' ? null : 'create'))
              }
              className={`font-display inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-3.5 text-sm font-bold tracking-tight text-white transition-colors sm:gap-2.5 sm:px-5 sm:py-4 sm:text-base ${
                activeDropdown === 'create'
                  ? 'border-[#7c3aed] bg-[#5b21b6]'
                  : 'border-[#7c3aed] bg-[#6d28d9] hover:bg-[#5b21b6]'
              }`}
            >
              <AssetSvgIcon name="add" className="h-4 w-4 text-[#FFFFFF] sm:h-5 sm:w-5" />
              <span>Create Watch Room</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-150 sm:h-5 sm:w-5 ${
                  activeDropdown === 'create' ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              aria-expanded={activeDropdown === 'join'}
              onClick={() =>
                setActiveDropdown((prev) => (prev === 'join' ? null : 'join'))
              }
              className={`font-display inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-3.5 text-sm font-bold tracking-tight text-white transition-colors sm:gap-2.5 sm:px-5 sm:py-4 sm:text-base ${
                activeDropdown === 'join'
                  ? 'border-white/35 bg-[#16161d]'
                  : 'border-white/15 bg-[#0a0a0d] hover:border-white/30 hover:bg-[#121217]'
              }`}
            >
              <AssetSvgIcon name="joinroom" className="h-4 w-4 text-[#a78bfa] sm:h-5 sm:w-5" />
              <span>Join Room</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-white/70 transition-transform duration-150 sm:h-5 sm:w-5 ${
                  activeDropdown === 'join' ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {activeDropdown === 'create' && (
            <div className="mt-3 w-full rounded-2xl border border-[#383842] bg-[#0B0B10] p-5 text-[#FFFFFF] sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3 border-b border-[#383842] pb-3.5">
                <div className="flex items-center gap-3">
                  <AssetSvgIcon name="add" className="h-5 w-5 text-[#a78bfa]" />
                  <div>
                    <h2 className="font-display text-base font-bold tracking-tight text-[#FFFFFF] sm:text-lg">
                      Create a Watch Room
                    </h2>
                    <p className="text-xs text-[#A1A1AA] sm:text-sm">
                      Up to 5 seats (including you as host)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDropdown(null)}
                  className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#FFFFFF]"
                  aria-label="Close Create Watch Room dropdown"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {createError && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/45 bg-[#1c090c] p-3.5 text-xs text-red-200 sm:text-sm">
                  <AssetSvgIcon name="info" className="h-4 w-4 text-red-400" />
                  <span>{createError}</span>
                </div>
              )}

              <form onSubmit={handleCreateRoom} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 md:items-end">
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Room Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      placeholder={`${user?.name || 'Movie'}'s Watch Party`}
                      maxLength={150}
                      className="w-full rounded-xl border border-[#383842] bg-[#050507] px-4 py-3 text-sm text-[#FFFFFF] placeholder:text-white/40 transition-colors focus:border-[#7c3aed] focus:outline-none sm:text-base"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      Max Seats
                    </label>
                    <div className="grid grid-cols-4 gap-2.5">
                      {[2, 3, 4, 5].map((n) => {
                        const selected = maxMembers === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setMaxMembers(n)}
                            className={`font-display rounded-xl border py-3 text-xs font-bold tracking-tight transition-colors sm:text-sm ${
                              selected
                                ? 'border-[#7c3aed] bg-[#6d28d9] text-[#FFFFFF]'
                                : 'border-[#383842] bg-[#050507] text-white/80 hover:border-[#4B0082] hover:text-[#FFFFFF]'
                            }`}
                          >
                            {n} Seats
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="font-display inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#7c3aed] bg-[#6d28d9] py-3.5 text-sm font-bold tracking-tight text-[#FFFFFF] transition-colors hover:bg-[#5b21b6] active:bg-[#4c1d95] disabled:opacity-60 sm:text-base"
                >
                  <AssetSvgIcon name="add" className="h-4 w-4 text-[#FFFFFF] sm:h-5 sm:w-5" />
                  {creating ? 'Creating Room...' : 'Create Watch Room'}
                </button>
              </form>
            </div>
          )}

          {activeDropdown === 'join' && (
            <div className="mt-3 w-full rounded-2xl border border-[#383842] bg-[#0B0B10] p-5 text-[#FFFFFF] sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3 border-b border-[#383842] pb-3.5">
                <div className="flex items-center gap-3">
                  <AssetSvgIcon name="joinroom" className="h-5 w-5 text-[#a78bfa]" />
                  <div>
                    <h2 className="font-display text-base font-bold tracking-tight text-[#FFFFFF] sm:text-lg">
                      Join a Room
                    </h2>
                    <p className="text-xs text-[#A1A1AA] sm:text-sm">
                      Enter a room code or paste an invite link from a friend
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDropdown(null)}
                  className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#FFFFFF]"
                  aria-label="Close Join Room dropdown"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {joinError && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-500/45 bg-[#1c090c] p-3.5 text-xs text-red-200 sm:text-sm">
                  <AssetSvgIcon name="info" className="h-4 w-4 text-red-400" />
                  <span>{joinError}</span>
                </div>
              )}

              {removedPrompt && (
                <div className="mb-4 rounded-xl border border-[#383842] bg-[#050507] p-4 text-xs text-[#FFFFFF] sm:text-sm">
                  <p>{removedPrompt.message}</p>
                  {rejoinRequested ? (
                    <p className="mt-2 font-semibold text-emerald-300">
                      Rejoin request sent! Try joining again once the host approves.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSendRejoinRequest}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#383842] bg-[#0B0B10] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#4B0082] hover:bg-[#4B0082]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Request Host Approval
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleJoinRoom} className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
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
                      className="w-full rounded-xl border border-[#383842] bg-[#050507] py-3 pl-4 pr-24 text-sm text-[#FFFFFF] placeholder:text-white/40 transition-colors focus:border-[#7c3aed] focus:outline-none sm:text-base"
                    />
                    {joinInput ? (
                      <button
                        type="button"
                        onClick={() => setJoinInput('')}
                        className="absolute right-3 rounded-lg p-1 text-[#A1A1AA] transition-colors hover:bg-white/10 hover:text-[#FFFFFF]"
                        title="Clear"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handlePasteJoin}
                        className="absolute right-3 inline-flex items-center gap-1.5 rounded-lg border border-[#383842] bg-[#0B0B10] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#4B0082] hover:bg-[#4B0082]"
                      >
                        <AssetSvgIcon name="paste" className="h-3.5 w-3.5 text-[#FFFFFF]" />
                        Paste
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#A1A1AA]">
                  Private rooms strictly allow up to 5 members and block unauthorized entry.
                </p>

                <button
                  type="submit"
                  disabled={joining}
                  className="font-display inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#7c3aed] bg-[#6d28d9] py-3.5 text-sm font-bold tracking-tight text-[#FFFFFF] transition-colors hover:bg-[#5b21b6] active:bg-[#4c1d95] disabled:opacity-60 sm:text-base"
                >
                  <AssetSvgIcon name="joinroom" className="h-4 w-4 text-[#FFFFFF] sm:h-5 sm:w-5" />
                  {joining ? 'Joining...' : 'Join Private Room'}
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Continue Watching Section */}
        {continueWatching.length > 0 && (
          <section className="mb-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold text-white">
                <AssetSvgIcon name="video" className="h-5 w-5 text-[#a78bfa]" />
                Pick Up Where You Left Off
              </h2>
              <span className="text-xs text-white/60">Your personal unfinished queue</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {continueWatching.map((item) => {
                const duration = Number(item.duration_seconds || 0);
                const pos = Number(item.last_position_seconds || 0);
                const pct = duration > 0 ? Math.min(100, Math.round((pos / duration) * 100)) : 0;

                return (
                  <div
                    key={item.id}
                    className="group flex flex-col justify-between rounded-2xl border border-white/12 bg-[#0a0a0d] p-5 transition-colors hover:border-white/25"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-1 font-semibold text-white">
                          {item.video_title}
                        </h3>
                        <span className="shrink-0 rounded-full border border-white/15 bg-[#14141a] px-2.5 py-0.5 text-[11px] font-bold text-white">
                          {pct}%
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-white/60">
                        From <span className="text-white/90">{item.room_title}</span>
                      </p>

                      <div className="mt-4">
                        <div className="mb-1.5 flex justify-between font-mono text-[11px] text-white/60">
                          <span>Paused at {formatDuration(pos)}</span>
                          <span>{duration ? formatDuration(duration) : '—'}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-[#6d28d9]"
                            style={{ width: `${pct || 5}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                      <span className="text-[11px] text-white/55">
                        {item.room_status === 'active'
                          ? 'Room Active'
                          : getRetentionLabel(item.retention_expires_at)}
                      </span>
                      <Link
                        to={`/watch/${item.video_id}?resume=1`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#7c3aed] bg-[#6d28d9] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#5b21b6]"
                      >
                        <AssetSvgIcon name="play" className="h-3.5 w-3.5 text-[#FFFFFF]" />
                        Resume
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* My Rooms List */}
        <section>
          {roomActionNotice.text && (
            <div
              role="status"
              className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
                roomActionNotice.type === 'error'
                  ? 'border-red-500/45 bg-[#1c090c] text-red-200'
                  : roomActionNotice.type === 'success'
                  ? 'border-emerald-500/45 bg-[#071f17] text-emerald-200'
                  : 'border-[#5A189A] bg-[#140a24] text-[#c4b5fd]'
              }`}
            >
              <span>{roomActionNotice.text}</span>
              <button
                type="button"
                onClick={() => setRoomActionNotice({ type: '', text: '' })}
                className="rounded p-1 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#383842] bg-black px-5 py-3">
            <h2 className="font-display text-lg font-bold text-white">Your Rooms</h2>
            <span className="inline-flex items-center gap-2 rounded-lg bg-[#6d28d9] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF]">
              <AssetSvgIcon name="movie" className="h-3.5 w-3.5 text-white" />
              {rooms.length} Total Room{rooms.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="mb-5 flex justify-center">
            <div className="grid w-full max-w-md grid-cols-3 gap-1 rounded-xl border border-[#383842] bg-[#0B0B10] p-1">
              {[
                { id: 'all', label: `All (${rooms.length})` },
                { id: 'active', label: `Active (${activeRoomsCount})` },
                { id: 'past', label: `Past (${pastRoomsCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoomFilter(tab.id)}
                  className={`font-display rounded-lg px-3 py-1.5 text-center text-xs font-bold tracking-tight transition-colors sm:py-2 sm:text-[13px] ${
                    roomFilter === tab.id
                      ? 'bg-[#6d28d9] text-[#FFFFFF]'
                      : 'text-[#A1A1AA] hover:bg-[#050507] hover:text-[#FFFFFF]'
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
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-2xl border border-white/10 bg-[#0a0a0d]"
                />
              ))}
            </div>
          ) : filteredRooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/20 bg-[#0a0a0d] p-12 text-center">
              <AssetSvgIcon name="movie" className="mx-auto h-10 w-10 text-white/50" />
              <p className="mt-3 text-sm font-semibold text-white">
                {rooms.length === 0 ? 'No rooms yet' : `No ${roomFilter} rooms`}
              </p>
              <p className="mt-1 text-xs text-white/60">
                {rooms.length === 0
                  ? "Create your first private room or enter a friend's room code above."
                  : 'Switch tabs above to view your other rooms.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredRooms.map((room) => {
                const isActive = room.status === 'active';
                const isHost = Number(room.creator_id) === Number(user?.id) || room.my_role === 'host';
                const isRemoved = room.my_membership_status === 'removed';
                const rejoinStatus = room.my_rejoin_status;
                const isBusyRejoin = rejoiningRoomId === room.id;

                return (
                  <div
                    key={room.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/12 bg-[#0a0a0d] p-5 transition-colors hover:border-white/30"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display line-clamp-1 text-base font-bold text-white">
                          {room.title}
                        </h3>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            isRemoved && isActive
                              ? 'border border-amber-500/45 bg-[#291b06] text-amber-200'
                              : isActive
                              ? 'border border-[#7c3aed] bg-[#2e1065] text-white'
                              : 'border border-white/10 bg-[#14141a] text-white/60'
                          }`}
                        >
                          {isActive && !isRemoved && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#c4b5fd]" />
                          )}
                          {isRemoved && isActive ? 'Removed' : room.status}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-white/65">
                        <span className="inline-flex items-center gap-1">
                          {isHost && (
                            <AssetSvgIcon name="host" className="h-3.5 w-3.5 text-[#a78bfa]" />
                          )}
                          Host: <span className="text-white">{room.creator_name}</span>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <AssetSvgIcon name="twopeople" className="h-3.5 w-3.5 text-white/70" />
                          {room.active_member_count}/{room.max_members}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <AssetSvgIcon name="movie" className="h-3.5 w-3.5 text-white/70" />
                          {room.available_video_count} videos
                        </span>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black px-3.5 py-2 text-xs">
                        <span className="font-mono font-semibold text-white">
                          {room.room_code}
                        </span>
                        {isActive && !isRemoved && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyInvite(room)}
                              className="inline-flex items-center gap-1 font-semibold text-[#c4b5fd] transition-colors hover:text-white"
                            >
                              {copiedId === room.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                  <span className="text-emerald-300">Copied</span>
                                </>
                              ) : (
                                <>
                                  <AssetSvgIcon name="paste" className="h-3.5 w-3.5" />
                                  Link
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareRoomTarget(room)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#383842] bg-[#111118] px-2 py-0.5 font-semibold text-white/90 transition-colors hover:border-[#7c3aed]"
                              title="Share Room"
                            >
                              <Share2 className="h-3 w-3 text-[#c4b5fd]" />
                              Share
                            </button>
                          </div>
                        )}
                      </div>

                      {isActive && isRemoved && (
                        <p className="mt-2.5 rounded-lg border border-amber-500/30 bg-[#1a1204] px-2.5 py-1.5 text-[11px] text-amber-200">
                          {rejoinStatus === 'pending'
                            ? 'Rejoin request pending host approval.'
                            : rejoinStatus === 'approved'
                            ? 'Host approved your rejoin! Click below to enter.'
                            : rejoinStatus === 'rejected'
                            ? 'Host rejected your previous rejoin request.'
                            : 'You were removed by the host. Request approval to rejoin.'}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
                      <span className="text-[11px] text-white/55">
                        {isActive
                          ? `Created ${formatDateTime(room.created_at)}`
                          : getRetentionLabel(room.retention_expires_at)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {isHost && (
                          <button
                            type="button"
                            onClick={() => setRoomToDelete(room)}
                            title="Delete Room"
                            aria-label={`Delete ${room.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-500/40 bg-[#1c090c] text-red-300 transition-colors hover:bg-[#2a0d12]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {isActive ? (
                          isRemoved && rejoinStatus === 'pending' ? (
                            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-[#291b06] px-3 py-1.5 text-xs font-semibold text-amber-200">
                              <Clock className="h-3.5 w-3.5" />
                              Pending
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusyRejoin}
                              onClick={() => handleRejoinRoomCard(room)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#7c3aed] bg-[#6d28d9] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#5b21b6] disabled:opacity-50"
                            >
                              {isRemoved && rejoinStatus !== 'approved' ? (
                                <>
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>{isBusyRejoin ? 'Sending...' : 'Request Rejoin'}</span>
                                </>
                              ) : (
                                <>
                                  <span>{room.my_membership_status === 'left' || rejoinStatus === 'approved' ? 'Rejoin Room' : 'Enter'}</span>
                                  <AssetSvgIcon name="sitenavigate" className="h-3.5 w-3.5 text-[#FFFFFF]" />
                                </>
                              )}
                            </button>
                          )
                        ) : (
                          <Link
                            to="/history"
                            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#121217] px-3 py-1.5 text-xs font-medium text-white/85 transition-colors hover:border-white/30 hover:text-white"
                          >
                            Replay Vault
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Choose How You Want to Watch */}
        <div className="mt-10">
          <StreamingPlatformHub
            mode="dashboard"
            isHost
            submitting={launchingPlatformRoom}
            serverError={platformLaunchError}
            uploadState={{
              onSubmit: handleDashboardVideoUpload,
              title: hubUploadTitle,
              onTitleChange: setHubUploadTitle,
              file: hubUploadFile,
              onFileSelect: (selectedFile) => {
                setHubUploadError('');
                setHubUploadFile(selectedFile);
              },
              uploading: hubUploading,
              uploadProgress: hubUploadProgress,
              error: hubUploadError,
            }}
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

      {/* Share Room Modal */}
      <ShareRoomModal
        open={Boolean(shareRoomTarget)}
        room={shareRoomTarget}
        onClose={() => setShareRoomTarget(null)}
      />

      {/* Delete Room Confirmation Dialog */}
      {roomToDelete && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingRoom) setRoomToDelete(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            className="animate-scale-pop w-full max-w-md rounded-2xl border border-[#383842] bg-[#0B0B10] p-6"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/45 bg-[#1c090c] text-red-300">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-white">Delete Watch Room?</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                  Permanently delete <span className="font-semibold text-white">{roomToDelete.title}</span>?
                  All participants will be notified and disconnected, and room videos/chat will be removed.
                </p>
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deletingRoom}
                onClick={() => setRoomToDelete(null)}
                className="rounded-xl border border-[#383842] px-4 py-2 text-xs font-semibold text-white hover:bg-[#111118] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingRoom}
                onClick={handleConfirmDeleteRoom}
                className="rounded-xl border border-red-500/50 bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50"
              >
                {deletingRoom ? 'Deleting...' : 'Delete Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
