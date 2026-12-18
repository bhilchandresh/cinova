import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, Check, Clapperboard, UserPlus, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBuddies } from '../context/BuddyContext';
import { useNotifications } from '../context/NotificationContext';
import { getInitials } from '../utils/format';

export default function BuddyToastOverlay() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    visiblePopupInvites,
    toasts,
    respondRoomInvite,
    dismissInvitePopup,
    dismissToast,
  } = useBuddies();
  const { liveAlert, dismissLiveAlert, openNotification } = useNotifications();

  const [busyInviteId, setBusyInviteId] = useState(null);
  const [inviteError, setInviteError] = useState('');

  if (!user || (visiblePopupInvites.length === 0 && toasts.length === 0 && !liveAlert)) {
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
            className="surface-panel animate-scale-pop pointer-events-auto relative overflow-hidden rounded-2xl border-white/18 p-4"
          >
            <div className="absolute inset-x-0 top-0 h-0.5 bg-[#6d28d9]" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-[#121217] text-xs font-bold text-white">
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
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#a78bfa]">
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
                className="rounded-lg p-1 text-white/60 transition hover:bg-[#121217] hover:text-white"
                title="Minimize"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="surface-inset mt-3 rounded-xl px-3 py-2.5">
              <p className="truncate text-xs font-semibold text-white">{invite.room_title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/60">
                <Users className="h-3 w-3 text-[#a78bfa]" />
                {invite.active_member_count}/{invite.max_members} seats · Instant entry
              </p>
            </div>

            {inviteError && <p className="mt-2 text-xs text-red-300">{inviteError}</p>}

            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => handleInviteAction(invite.id, 'accept')}
                disabled={isBusy}
                className="btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {isBusy ? 'Joining...' : 'Join Room'}
              </button>
              <button
                onClick={() => handleInviteAction(invite.id, 'decline')}
                disabled={isBusy}
                className="btn-ghost rounded-xl px-3 py-2 text-xs font-medium disabled:opacity-50"
              >
                Decline
              </button>
            </div>
          </div>
        );
      })}

      {/* Real-time Notification Alert Popup */}
      {liveAlert &&
        !['room_invite', 'voice_call_incoming', 'video_call_incoming'].includes(liveAlert.type) && (
          <div
            onClick={() => {
              dismissLiveAlert();
              openNotification(liveAlert);
            }}
            className="surface-panel animate-scale-pop pointer-events-auto flex cursor-pointer items-start justify-between gap-3 rounded-2xl border-[#5A189A]/60 p-3.5 transition-colors hover:border-[#7c3aed]"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#7c3aed]/50 bg-[#6d28d9]/20 text-[#c4b5fd]">
                <Bell className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">{liveAlert.title}</p>
                <p className="mt-0.5 text-xs text-white/75">{liveAlert.message}</p>
                <span className="mt-1 inline-block text-[11px] font-semibold text-[#c4b5fd]">
                  Tap to view →
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissLiveAlert();
              }}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-white/60 transition hover:bg-[#121217] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

      {/* Buddy Activity Toasts */}
      {toasts.map((toast) => (
        <div
          key={`toast-${toast.id}`}
          className="surface-panel animate-scale-pop pointer-events-auto flex items-start justify-between gap-3 rounded-2xl p-3.5"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-[#7c3aed]/50 bg-[#6d28d9]/20 text-[#c4b5fd]">
              {toast.type === 'buddy_request' ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-xs font-semibold text-white">{toast.title}</p>
              <p className="mt-0.5 text-xs text-white/75">{toast.message}</p>
              {toast.type === 'buddy_request' && (
                <Link
                  to="/buddies"
                  onClick={() => dismissToast(toast.id)}
                  className="mt-1.5 inline-block text-[11px] font-semibold text-[#c4b5fd] hover:text-white"
                >
                  Review in Squad →
                </Link>
              )}
            </div>
          </div>
          <button
            onClick={() => dismissToast(toast.id)}
            className="rounded-lg p-1 text-white/60 transition hover:bg-[#121217] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
