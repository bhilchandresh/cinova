import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Users, Clapperboard, AlertCircle, Send } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function InviteJoinPage() {
  const { inviteToken } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [roomPreview, setRoomPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [removedInfo, setRemovedInfo] = useState(null);
  const [rejoinSent, setRejoinSent] = useState(false);

  useEffect(() => {
    const fetchInvite = async () => {
      try {
        const { data } = await api.get(`/rooms/invite/${inviteToken}`);
        setRoomPreview(data.room);
      } catch (err) {
        setError(err.response?.data?.message || 'Invalid or expired invitation link.');
      } finally {
        setLoading(false);
      }
    };
    fetchInvite();
  }, [inviteToken]);

  const handleJoin = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/join/${inviteToken}` } });
      return;
    }

    setJoining(true);
    setError('');
    try {
      const { data } = await api.post('/rooms/join', { inviteToken });
      navigate(`/room/${data.room.id}`, { replace: true });
    } catch (err) {
      const resp = err.response?.data;
      if (resp?.code === 'REMOVED_REQUIRES_APPROVAL') {
        setRemovedInfo(resp);
        setRejoinSent(Boolean(resp.hasPendingRequest));
      } else {
        setError(resp?.message || 'Unable to join room.');
      }
    } finally {
      setJoining(false);
    }
  };

  const handleRequestRejoin = async () => {
    if (!removedInfo?.roomId) return;
    try {
      await api.post(`/rooms/${removedInfo.roomId}/rejoin-request`);
      setRejoinSent(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send rejoin request.');
    }
  };

  if (loading || authLoading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-lg items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-white/10 bg-[#111520] p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
          <Clapperboard className="h-7 w-7" />
        </div>

        {error && !roomPreview ? (
          <>
            <h1 className="text-xl font-bold text-white">Invitation Unavailable</h1>
            <p className="mt-2 text-sm text-rose-300">{error}</p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/15"
            >
              Back to Dashboard
            </Link>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
              Private Room Invitation
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">{roomPreview.title}</h1>
            <p className="mt-2 text-sm text-slate-400">
              Hosted by <span className="font-medium text-slate-200">{roomPreview.creator_name}</span>
            </p>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#090b10] px-4 py-1.5 text-xs text-slate-300">
              <Users className="h-3.5 w-3.5 text-rose-400" />
              <span>
                {roomPreview.active_member_count} / {roomPreview.max_members} Members
              </span>
              <span className="text-slate-600">•</span>
              <span className="font-mono text-slate-400">{roomPreview.room_code}</span>
            </div>

            {error && (
              <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {removedInfo ? (
              <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                <p>{removedInfo.message}</p>
                {rejoinSent ? (
                  <p className="mt-2 font-medium text-emerald-300">
                    Rejoin request sent! Waiting for host approval.
                  </p>
                ) : (
                  <button
                    onClick={handleRequestRejoin}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Request Host Approval
                  </button>
                )}
              </div>
            ) : roomPreview.status !== 'active' ? (
              <p className="mt-6 rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-slate-400">
                This room is {roomPreview.status} and is no longer accepting joins.
              </p>
            ) : (
              <div className="mt-7 flex flex-col gap-3">
                <button
                  onClick={handleJoin}
                  disabled={joining}
                  className="w-full rounded-xl bg-rose-600 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-600/25 transition hover:bg-rose-500 disabled:opacity-60"
                >
                  {!user
                    ? 'Sign In to Join Room'
                    : joining
                    ? 'Joining Room...'
                    : 'Join Watching Room'}
                </button>
                {!user && (
                  <Link
                    to="/register"
                    state={{ from: `/join/${inviteToken}` }}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Need an account? Register here
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
