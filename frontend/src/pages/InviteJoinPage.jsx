import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Users, AlertCircle, Send, Ticket, Zap } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CINEMA_IMAGES } from '../assets/images';
import CinemaLoader from '../components/CinemaLoader';
import BrandLogo from '../components/BrandLogo';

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
    return <CinemaLoader label="Decrypting your VIP invite pass..." />;
  }

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 bg-cover bg-center opacity-45"
        style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-[#02040a]/90 via-[#030a1e]/75 to-[#02040a]"
      />

      <div className="glass-panel animate-scale-pop relative w-full max-w-lg overflow-hidden rounded-3xl p-8 text-center">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 via-cyan-400 to-sky-300" />

        <div className="mb-5 flex justify-center">
          <BrandLogo size="lg" showWordmark={false} />
        </div>

        {error && !roomPreview ? (
          <>
            <h1 className="font-display text-2xl font-bold text-white">Invitation Unavailable</h1>
            <p className="mt-2 text-sm text-red-300">{error}</p>
            <Link
              to="/dashboard"
              className="mt-6 inline-block rounded-xl border border-cyan-400/25 bg-blue-950/40 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-900/50"
            >
              Back to Dashboard
            </Link>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-blue-950/60 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-200">
              <Ticket className="h-3.5 w-3.5 text-cyan-300" />
              Private Room Pass
            </span>

            <h1 className="font-display mt-3 text-2xl font-bold text-white sm:text-3xl">
              {roomPreview.title}
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Hosted by{' '}
              <span className="font-semibold text-cyan-200">{roomPreview.creator_name}</span>
            </p>

            <div className="glass-inset mt-6 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs text-slate-200">
              <Users className="h-3.5 w-3.5 text-cyan-400" />
              <span className="font-medium">
                {roomPreview.active_member_count} / {roomPreview.max_members} Seats
              </span>
              <span className="text-slate-600">•</span>
              <span className="font-cyber font-bold text-cyan-300">{roomPreview.room_code}</span>
            </div>

            {error && (
              <div className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-3 text-sm text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {removedInfo ? (
              <div className="mt-6 rounded-2xl border border-cyan-400/35 bg-blue-950/45 p-4 text-sm text-cyan-100">
                <p>{removedInfo.message}</p>
                {rejoinSent ? (
                  <p className="mt-2 font-semibold text-emerald-300">
                    Rejoin request sent! Waiting for host approval.
                  </p>
                ) : (
                  <button
                    onClick={handleRequestRejoin}
                    className="btn-electric-cyan mt-3 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-cyan-100"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Request Host Approval
                  </button>
                )}
              </div>
            ) : roomPreview.status !== 'active' ? (
              <p className="mt-6 rounded-2xl border border-cyan-400/15 bg-blue-950/25 p-3.5 text-sm text-slate-400">
                This room is {roomPreview.status} and is no longer accepting joins.
              </p>
            ) : (
              <div className="mt-7 flex flex-col gap-3">
                <button
                  onClick={handleJoin}
                  disabled={joining}
                  className="btn-electric-primary inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  <Zap className="h-4 w-4 fill-current text-cyan-200" />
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
                    className="text-xs font-medium text-slate-400 transition hover:text-cyan-200"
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
