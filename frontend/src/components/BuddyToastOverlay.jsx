import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Clapperboard, UserPlus, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { getInitials } from '../utils/format';

export default function BuddyToastOverlay() {
  const { user } = useAuth();
  const {
    visiblePopupInvites,
    toasts,
    respondRoomInvite,
    dismissInvitePopup,
    dismissToast,
  } = useBuddies();

  const [busyInviteId, setBusyInviteId] = useState(null);
  const [inviteError, setInviteError] = useState('');

  if (!user || (visiblePopupInvites.length === 0 && toasts.length === 0)) {
    return null;
  }

  const handleInviteAction = async (inviteId, action) => {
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

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-3 px-4 sm:px-0">
      {/* Real-time Direct Room Invites */}
      {visiblePopupInvites.slice(0, 2).map((invite) => {
        const isBusy = busyInviteId === invite.id;
        return (
          <div
            key={`invite-${invite.id}`}
            className="glass-panel animate-scale-pop pointer-events-auto relative overflow-hidden rounded-2xl border border-cyan-400/50 p-4 shadow-[0_20px_50px_-10px_rgba(37,99,235,0.55)]"
          >
            <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-blue-500 via-cyan-400 to-sky-300" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-500/40 to-cyan-400/35 text-xs font-bold text-cyan-100 ring-2 ring-cyan-400/50">
                  {invite.sender_avatar ? (
                    <img
                      src={invite.sender_avatar}
                      alt={invite.sender_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    getInitials(invite.sender_name)
                  )}
                </div>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    <Clapperboard className="h-3 w-3" />
                    Squad Room Drop
                  </p>
                  <p className="truncate text-sm font-semibold text-white">
                    {invite.sender_name} summoned you
                  </p>
                </div>
              </div>

              <button
                onClick={() => dismissInvitePopup(invite.id)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-blue-500/15 hover:text-white"
                title="Minimize"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="glass-inset mt-3 rounded-xl px-3 py-2.5">
              <p className="truncate text-xs font-semibold text-slate-100">{invite.room_title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                <Users className="h-3 w-3 text-cyan-400" />
                {invite.active_member_count}/{invite.max_members} seats · Instant entry
              </p>
            </div>

            {inviteError && <p className="mt-2 text-xs text-red-300">{inviteError}</p>}

            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => handleInviteAction(invite.id, 'accept')}
                disabled={isBusy}
                className="btn-electric-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {isBusy ? 'Joining...' : 'Join Room'}
              </button>
              <button
                onClick={() => handleInviteAction(invite.id, 'decline')}
                disabled={isBusy}
                className="rounded-xl border border-cyan-400/20 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
              >
                Decline
              </button>
            </div>
          </div>
        );
      })}

      {/* Buddy Activity Toasts */}
      {toasts.map((toast) => (
        <div
          key={`toast-${toast.id}`}
          className="glass-panel animate-scale-pop pointer-events-auto flex items-start justify-between gap-3 rounded-2xl p-3.5"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/30 to-cyan-400/25 text-cyan-300 ring-1 ring-cyan-400/40">
              {toast.type === 'buddy_request' ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-xs font-semibold text-white">{toast.title}</p>
              <p className="mt-0.5 text-xs text-slate-300">{toast.message}</p>
              {toast.type === 'buddy_request' && (
                <Link
                  to="/buddies"
                  onClick={() => dismissToast(toast.id)}
                  className="mt-1.5 inline-block text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  Review in Squad →
                </Link>
              )}
            </div>
          </div>
          <button
            onClick={() => dismissToast(toast.id)}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-blue-500/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
