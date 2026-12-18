import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  DoorClosed,
  DoorOpen,
  MessageSquare,
  PhoneCall,
  PhoneMissed,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { formatRelativeTime, getInitials } from '../utils/format';

const getNotificationMeta = (type) => {
  switch (type) {
    case 'buddy_request':
      return { Icon: UserPlus, color: 'text-[#A78BFA] bg-[#1b1033] border-[#5A189A]' };
    case 'buddy_accepted':
      return { Icon: UserCheck, color: 'text-emerald-300 bg-[#071f17] border-emerald-500/40' };
    case 'voice_call_incoming':
      return { Icon: PhoneCall, color: 'text-emerald-300 bg-[#071f17] border-emerald-500/40' };
    case 'video_call_incoming':
      return { Icon: Video, color: 'text-[#A78BFA] bg-[#1b1033] border-[#5A189A]' };
    case 'missed_voice_call':
    case 'missed_video_call':
      return { Icon: PhoneMissed, color: 'text-red-300 bg-[#1c090c] border-red-500/40' };
    case 'room_invite':
      return { Icon: DoorOpen, color: 'text-[#c4b5fd] bg-[#1b1033] border-[#7c3aed]' };
    case 'rejoin_request':
      return { Icon: ShieldAlert, color: 'text-amber-200 bg-[#291b06] border-amber-500/45' };
    case 'rejoin_approved':
      return { Icon: Check, color: 'text-emerald-300 bg-[#071f17] border-emerald-500/40' };
    case 'rejoin_rejected':
    case 'room_removed':
    case 'room_deleted':
    case 'room_closed':
      return { Icon: DoorClosed, color: 'text-red-300 bg-[#1c090c] border-red-500/40' };
    case 'chat_message':
      return { Icon: MessageSquare, color: 'text-[#A78BFA] bg-[#140a24] border-[#383842]' };
    default:
      return { Icon: Bell, color: 'text-[#A78BFA] bg-[#111118] border-[#383842]' };
  }
};

export default function NotificationBell() {
  const {
    notifications,
    unreadCount,
    loading,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearRead,
    openNotification,
    reviewRejoinFromNotification,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [busyId, setBusyId] = useState(null);
  const [actionMsg, setActionMsg] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    refreshNotifications();

    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open, refreshNotifications]);

  const filtered =
    filter === 'unread' ? notifications.filter((n) => !n.is_read) : notifications;

  const handleRejoinDecision = async (e, notification, decision) => {
    e.stopPropagation();
    setBusyId(notification.id);
    setActionMsg('');
    try {
      await reviewRejoinFromNotification(notification, decision);
      setActionMsg(
        decision === 'approved' ? 'Rejoin request approved!' : 'Rejoin request rejected.'
      );
      setTimeout(() => setActionMsg(''), 2500);
    } catch (err) {
      setActionMsg(err.response?.data?.message || 'Unable to process request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={open}
        className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
          open
            ? 'border-[#5A189A] bg-[#4B0082] text-[#FFFFFF]'
            : 'border-[#383842] bg-[#0B0B10] text-[#A1A1AA] hover:border-[#5A189A] hover:text-[#FFFFFF]'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#7c3aed] px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white ring-2 ring-[#050507]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications panel"
          className="animate-scale-pop fixed left-3 right-3 top-[4.25rem] z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-[#383842] bg-[#0B0B10] shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[390px] sm:max-h-[520px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#27272F] bg-[#050507] px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#A78BFA]" />
              <h3 className="font-display text-sm font-bold text-white">Notifications</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#4B0082] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#c4b5fd] transition-colors hover:bg-[#111118] hover:text-white"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="rounded-lg p-1 text-[#A1A1AA] transition-colors hover:bg-[#111118] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Filter & Clear Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-[#27272F] bg-[#050507] px-4 py-2">
            <div className="inline-flex gap-1 rounded-lg border border-[#383842] bg-[#0B0B10] p-0.5">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  filter === 'all' ? 'bg-[#4B0082] text-white' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  filter === 'unread' ? 'bg-[#4B0082] text-white' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            {notifications.some((n) => n.is_read) && (
              <button
                type="button"
                onClick={clearRead}
                className="text-[11px] font-medium text-[#71717A] transition-colors hover:text-red-300"
              >
                Clear read
              </button>
            )}
          </div>

          {actionMsg && (
            <div className="border-b border-[#383842] bg-[#140a24] px-4 py-2 text-[11px] font-semibold text-[#c4b5fd]">
              {actionMsg}
            </div>
          )}

          {/* List */}
          <div className="flex-1 divide-y divide-[#1f1f27] overflow-y-auto">
            {loading && notifications.length === 0 ? (
              <div className="space-y-2 p-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 animate-pulse rounded-xl border border-[#27272F] bg-[#111118]"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <Bell className="h-8 w-8 text-[#52525E]" />
                <p className="mt-3 text-sm font-semibold text-white">
                  {filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  {filter === 'unread'
                    ? 'You have no unread notifications.'
                    : 'Buddy requests, invites, calls, and room alerts appear here.'}
                </p>
              </div>
            ) : (
              filtered.map((n) => {
                const { Icon, color } = getNotificationMeta(n.type);
                const isRejoinPending =
                  n.type === 'rejoin_request' && !n.metadata?.resolvedDecision;
                const isBusy = busyId === n.id;

                return (
                  <div
                    key={n.id}
                    onClick={() => {
                      openNotification(n);
                      setOpen(false);
                    }}
                    className={`group relative flex cursor-pointer items-start gap-3 px-4 py-3.5 transition-colors hover:bg-[#14141d] ${
                      !n.is_read ? 'bg-[#120d22]/60' : ''
                    }`}
                  >
                    {!n.is_read && (
                      <span className="absolute bottom-3 left-1 top-3 w-0.5 rounded-full bg-[#7c3aed]" />
                    )}

                    {/* Avatar or Icon */}
                    <div className="relative shrink-0">
                      {n.actor_avatar ? (
                        <img
                          src={n.actor_avatar}
                          alt={n.actor_name || ''}
                          className="h-9 w-9 rounded-full border border-[#383842] object-cover"
                        />
                      ) : n.actor_name && n.type !== 'room_deleted' ? (
                        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#383842] bg-[#111118] text-[11px] font-bold text-white">
                          {getInitials(n.actor_name)}
                        </div>
                      ) : (
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border ${color}`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                      )}
                      {(n.actor_avatar || n.actor_name) && (
                        <span
                          className={`absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border ${color}`}
                        >
                          <Icon className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-white">{n.title}</p>
                        <span className="shrink-0 font-mono text-[10px] text-[#71717A]">
                          {formatRelativeTime(n.created_at)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
                        {n.message}
                      </p>

                      {n.metadata?.resolvedDecision && (
                        <p className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-[#383842] bg-[#050507] px-2 py-0.5 text-[10px] font-semibold text-[#c4b5fd]">
                          {n.metadata.resolvedDecision === 'approved' ? 'Approved' : 'Rejected'}
                        </p>
                      )}

                      {isRejoinPending && (
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => handleRejoinDecision(e, n, 'approved')}
                            className="rounded-lg bg-[#4B0082] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#5A189A] disabled:opacity-50"
                          >
                            {isBusy ? '...' : 'Accept'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={(e) => handleRejoinDecision(e, n, 'rejected')}
                            className="rounded-lg border border-[#383842] bg-[#111118] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:text-white disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}

                      <div className="mt-1.5 flex items-center gap-3 opacity-90 sm:opacity-0 sm:group-hover:opacity-100">
                        {!n.is_read && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              markAsRead(n.id);
                            }}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#c4b5fd] hover:text-white"
                          >
                            <Check className="h-3 w-3" />
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(n.id);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-[#71717A] hover:text-red-300"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
