import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from './AuthContext';

const BuddyContext = createContext(null);

export const BuddyProvider = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [buddies, setBuddies] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [roomInvites, setRoomInvites] = useState([]);
  const [loading, setLoading] = useState(false);

  // Dismissed invite popups (still visible in Dashboard/Buddies, just hides floating popup)
  const [dismissedPopupIds, setDismissedPopupIds] = useState(() => new Set());
  const [toasts, setToasts] = useState([]);
  const toastCounterRef = useRef(0);

  const pushToast = useCallback((toast) => {
    const id = ++toastCounterRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, ...toast }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissInvitePopup = useCallback((inviteId) => {
    setDismissedPopupIds((prev) => {
      const next = new Set(prev);
      next.add(inviteId);
      return next;
    });
  }, []);

  const refreshBuddies = useCallback(async () => {
    if (!user) {
      setBuddies([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setRoomInvites([]);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.get('/buddies');
      setBuddies(data.buddies || []);
      setIncomingRequests(data.incomingRequests || []);
      setOutgoingRequests(data.outgoingRequests || []);
      setRoomInvites(data.roomInvites || []);
    } catch (err) {
      console.error('[BuddyContext] Failed to load buddies:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setBuddies([]);
      setIncomingRequests([]);
      setOutgoingRequests([]);
      setRoomInvites([]);
      setDismissedPopupIds(new Set());
      setToasts([]);
      return;
    }

    refreshBuddies();
    const socket = getSocket();
    if (!socket) return;

    const handleBuddyUpdated = () => {
      refreshBuddies();
    };

    const handleRequestReceived = (payload) => {
      refreshBuddies();
      if (payload?.requester?.name) {
        pushToast({
          type: 'buddy_request',
          title: 'New Buddy Request',
          message: `${payload.requester.name} wants to be your buddy.`,
        });
      }
    };

    const handleRequestAccepted = (payload) => {
      refreshBuddies();
      if (payload?.buddy?.name) {
        pushToast({
          type: 'buddy_accepted',
          title: 'Buddy Request Accepted',
          message: `${payload.buddy.name} accepted your request. You can now invite them directly!`,
        });
      }
    };

    const handlePresenceUpdated = ({ userId, isOnline, lastSeenAt }) => {
      setBuddies((prev) => {
        const updated = prev.map((b) =>
          Number(b.user_id) === Number(userId)
            ? {
                ...b,
                is_online: Boolean(isOnline),
                last_seen_at: lastSeenAt || b.last_seen_at || new Date().toISOString(),
              }
            : b
        );
        return updated.sort((a, b) => {
          if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
          return String(a.name).localeCompare(String(b.name));
        });
      });
    };

    const handleRoomInvite = (invite) => {
      if (!invite?.id) return;
      setRoomInvites((prev) => {
        const filtered = prev.filter((item) => item.id !== invite.id);
        return [invite, ...filtered];
      });
      setDismissedPopupIds((prev) => {
        if (!prev.has(invite.id)) return prev;
        const next = new Set(prev);
        next.delete(invite.id);
        return next;
      });
    };

    const handleRoomInviteExpired = ({ inviteId, roomId }) => {
      setRoomInvites((prev) =>
        prev.filter((item) => item.id !== inviteId && Number(item.room_id) !== Number(roomId))
      );
    };

    const handleRoomInviteResponded = ({ action, buddyName }) => {
      if (!buddyName) return;
      pushToast({
        type: action === 'accept' ? 'invite_accepted' : 'invite_declined',
        title: action === 'accept' ? 'Buddy Joined!' : 'Invite Declined',
        message:
          action === 'accept'
            ? `${buddyName} accepted your invite and joined the room.`
            : `${buddyName} declined your room invite.`,
      });
    };

    socket.on('buddy:updated', handleBuddyUpdated);
    socket.on('buddy:request_received', handleRequestReceived);
    socket.on('buddy:request_accepted', handleRequestAccepted);
    socket.on('buddy:presence_updated', handlePresenceUpdated);
    socket.on('room:buddy_invite', handleRoomInvite);
    socket.on('room:buddy_invite_expired', handleRoomInviteExpired);
    socket.on('room:buddy_invite_responded', handleRoomInviteResponded);

    return () => {
      socket.off('buddy:updated', handleBuddyUpdated);
      socket.off('buddy:request_received', handleRequestReceived);
      socket.off('buddy:request_accepted', handleRequestAccepted);
      socket.off('buddy:presence_updated', handlePresenceUpdated);
      socket.off('room:buddy_invite', handleRoomInvite);
      socket.off('room:buddy_invite_expired', handleRoomInviteExpired);
      socket.off('room:buddy_invite_responded', handleRoomInviteResponded);
    };
  }, [user, refreshBuddies, pushToast]);

  const sendBuddyRequest = useCallback(
    async (userId) => {
      const { data } = await api.post('/buddies/request', { userId });
      await refreshBuddies();
      return data;
    },
    [refreshBuddies]
  );

  const respondBuddyRequest = useCallback(
    async (friendshipId, action) => {
      const { data } = await api.post(`/buddies/requests/${friendshipId}/respond`, { action });
      await refreshBuddies();
      return data;
    },
    [refreshBuddies]
  );

  const cancelBuddyRequest = useCallback(
    async (friendshipId) => {
      const { data } = await api.delete(`/buddies/requests/${friendshipId}`);
      await refreshBuddies();
      return data;
    },
    [refreshBuddies]
  );

  const removeBuddy = useCallback(
    async (buddyUserId) => {
      const { data } = await api.delete(`/buddies/${buddyUserId}`);
      await refreshBuddies();
      return data;
    },
    [refreshBuddies]
  );

  const inviteBuddyToRoom = useCallback(async (roomId, buddyId) => {
    const { data } = await api.post(`/rooms/${roomId}/invite-buddy`, { buddyId });
    return data;
  }, []);

  const respondRoomInvite = useCallback(
    async (inviteId, action) => {
      const { data } = await api.post(`/buddies/invites/${inviteId}/respond`, { action });
      setRoomInvites((prev) => prev.filter((item) => item.id !== inviteId));
      if (action === 'accept' && data?.roomId) {
        navigate(`/room/${data.roomId}`);
      }
      return data;
    },
    [navigate]
  );

  const getRelationshipWith = useCallback(
    (targetUserId) => {
      const uid = Number(targetUserId);
      const buddy = buddies.find((b) => Number(b.user_id) === uid);
      if (buddy) return { status: 'accepted', friendshipId: buddy.friendship_id };

      const incoming = incomingRequests.find((r) => Number(r.user_id) === uid);
      if (incoming) return { status: 'pending_incoming', friendshipId: incoming.friendship_id };

      const outgoing = outgoingRequests.find((r) => Number(r.user_id) === uid);
      if (outgoing) return { status: 'pending_outgoing', friendshipId: outgoing.friendship_id };

      return { status: 'none', friendshipId: null };
    },
    [buddies, incomingRequests, outgoingRequests]
  );

  const visiblePopupInvites = useMemo(
    () => roomInvites.filter((inv) => !dismissedPopupIds.has(inv.id)),
    [roomInvites, dismissedPopupIds]
  );

  const totalNotifications = incomingRequests.length + roomInvites.length;

  return (
    <BuddyContext.Provider
      value={{
        buddies,
        incomingRequests,
        outgoingRequests,
        roomInvites,
        visiblePopupInvites,
        toasts,
        loading,
        totalNotifications,
        refreshBuddies,
        sendBuddyRequest,
        respondBuddyRequest,
        cancelBuddyRequest,
        removeBuddy,
        inviteBuddyToRoom,
        respondRoomInvite,
        getRelationshipWith,
        dismissInvitePopup,
        dismissToast,
        pushToast,
      }}
    >
      {children}
    </BuddyContext.Provider>
  );
};

export const useBuddies = () => {
  const ctx = useContext(BuddyContext);
  if (!ctx) {
    throw new Error('useBuddies must be used inside BuddyProvider');
  }
  return ctx;
};
