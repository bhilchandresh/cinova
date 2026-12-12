import { Link } from 'react-router-dom';
import {
  Clapperboard,
  Film,
  History,
  MessageSquare,
  Play,
  ShieldCheck,
  Users,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Play,
    title: 'Synchronized Playback',
    desc: 'Play, pause, and seek stay aligned across every member’s screen with built-in playback readiness.',
  },
  {
    icon: Users,
    title: 'Intimate Private Rooms',
    desc: 'Create private rooms for up to 5 members using a unique room code or shareable invitation link.',
  },
  {
    icon: MessageSquare,
    title: 'Real-Time Chatboard',
    desc: 'React and chat live beside the theater screen with instant join, leave, and room notifications.',
  },
  {
    icon: Film,
    title: 'Any-Member Uploads',
    desc: 'Anyone in the room can upload supported videos directly to the shared theater library.',
  },
  {
    icon: History,
    title: 'Personal Watch History',
    desc: 'Each viewer keeps their own Watch History and Continue Watching progress—never mixed.',
  },
  {
    icon: Clock,
    title: '7-Day Replay Retention',
    desc: 'Replay uploaded videos for 7 days after a room closes. After expiration, history records stay safe.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="relative overflow-hidden">
      {/* Ambient cinematic glow */}
      <div className="pointer-events-none absolute inset-x-0 -top-40 -z-10 flex justify-center blur-3xl">
        <div className="h-[420px] w-[720px] rounded-full bg-gradient-to-r from-rose-600/25 via-amber-500/15 to-indigo-600/20" />
      </div>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
            <Clapperboard className="h-3.5 w-3.5" />
            Private Social Theater · Up to 5 Members
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Watch Together.{' '}
            <span className="bg-gradient-to-r from-rose-400 via-rose-500 to-amber-400 bg-clip-text text-transparent">
              Chat Together.
            </span>{' '}
            Stay Together.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-slate-300">
            CineCrew brings friends, couples, and families together across any distance with
            synchronized movie playback, live chat, private invite-only rooms, and personal
            Continue Watching history.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-rose-600/30 transition hover:bg-rose-500"
              >
                Open Home Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-rose-600/30 transition hover:bg-rose-500"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-7 py-3.5 text-base font-semibold text-slate-200 transition hover:bg-white/10"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Theater Preview Card */}
        <div className="mx-auto mt-14 max-w-4xl rounded-2xl border border-white/10 bg-[#111520]/90 p-3 shadow-2xl shadow-black/60">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-xl border border-white/5 bg-gradient-to-br from-slate-900 to-[#0c0f18] p-6 md:col-span-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Synced at 00:42:18
                </span>
                <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-slate-300">
                  ROOM: CREW-8F2K
                </span>
              </div>
              <div className="my-10 flex flex-col items-center justify-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-600/20 text-rose-400 ring-1 ring-rose-500/40">
                  <Play className="ml-1 h-7 w-7 fill-current" />
                </div>
                <p className="mt-4 text-sm font-medium text-slate-200">
                  Movie Night — Family Screening
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  4/5 members ready · Low-latency Socket.IO sync
                </p>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-rose-500 to-amber-400" />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-white/5 bg-[#0d111a] p-4">
              <div>
                <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span>Live Chatboard</span>
                  <ShieldCheck className="h-4 w-4 text-rose-400" />
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-lg bg-white/5 p-2 text-slate-300">
                    <span className="font-semibold text-amber-400">Host:</span> Everyone ready?
                  </div>
                  <div className="rounded-lg bg-white/5 p-2 text-slate-300">
                    <span className="font-semibold text-sky-400">Maya:</span> Popcorn is set!
                  </div>
                  <div className="rounded-lg bg-rose-500/10 p-2 text-rose-200">
                    <span className="font-semibold text-rose-400">Sam:</span> Pressing play now
                  </div>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-500">
                Type a message to the room...
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-6xl border-t border-white/10 px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Built for Seamless Group Watching
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Everything you need for private watch parties, without messy screen shares.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-white/10 bg-[#111520] p-6 transition hover:border-rose-500/30 hover:bg-[#151a28]"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
