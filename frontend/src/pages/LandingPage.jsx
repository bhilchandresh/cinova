import { Link } from 'react-router-dom';
import {
  Film,
  History,
  MessageSquare,
  Play,
  ShieldCheck,
  Users,
  Clock,
  ArrowRight,
  Zap,
  Wifi,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CINEMA_IMAGES } from '../assets/images';
import BrandLogo from '../components/BrandLogo';
import StreamingPlatformHub from '../components/StreamingPlatformHub';

const FEATURES = [
  {
    icon: Play,
    title: 'Frame-Locked Sync',
    desc: 'Play, pause, and seek stay locked across every screen with built-in member readiness.',
    accent: 'from-blue-500/30 to-cyan-500/10 text-cyan-300 ring-cyan-400/40',
  },
  {
    icon: Users,
    title: '5-Seat Squad Rooms',
    desc: 'Create private invite-only rooms for up to 5 people with a custom code or instant link.',
    accent: 'from-cyan-500/30 to-blue-600/10 text-sky-300 ring-sky-400/40',
  },
  {
    icon: MessageSquare,
    title: 'Live Reaction Chatboard',
    desc: 'Drop unfiltered reactions beside the screen with instant join, leave, and room alerts.',
    accent: 'from-sky-500/30 to-indigo-600/10 text-cyan-200 ring-cyan-300/40',
  },
  {
    icon: Film,
    title: 'Any-Member Uploads',
    desc: 'Anyone in the room can upload supported videos straight into the shared theater queue.',
    accent: 'from-indigo-500/30 to-blue-500/10 text-blue-300 ring-blue-400/40',
  },
  {
    icon: History,
    title: 'Personal Watch History',
    desc: 'Every viewer keeps their own Watch History and Continue Watching progress—never mixed.',
    accent: 'from-blue-600/30 to-cyan-400/10 text-cyan-300 ring-cyan-400/40',
  },
  {
    icon: Clock,
    title: '7-Day Replay Vault',
    desc: 'Rewatch uploaded videos for 7 days after a room closes. After expiration, history logs stay safe.',
    accent: 'from-cyan-600/30 to-sky-500/10 text-sky-300 ring-sky-400/40',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Spin Up a Private Room',
    desc: 'Name your screening, lock capacity up to 5 seats, and generate an instant room code.',
  },
  {
    step: '02',
    title: 'Drop One-Tap Invites',
    desc: 'Summon online squad buddies directly or share your private invite link—zero randoms.',
  },
  {
    step: '03',
    title: 'Press Play & React Live',
    desc: 'Upload your video, tap Ready, and watch every frame in real-time sync with live chat.',
  },
];

const PARTICLES = [
  { left: '12%', top: '22%', delay: '0s', size: 'h-1.5 w-1.5' },
  { left: '26%', top: '68%', delay: '1.2s', size: 'h-2 w-2' },
  { left: '44%', top: '16%', delay: '2.1s', size: 'h-1.5 w-1.5' },
  { left: '68%', top: '28%', delay: '0.7s', size: 'h-2 w-2' },
  { left: '84%', top: '62%', delay: '1.8s', size: 'h-1.5 w-1.5' },
  { left: '91%', top: '20%', delay: '2.8s', size: 'h-2 w-2' },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="relative overflow-hidden">
      {/* FULL-SCREEN ELECTRIC-BLUE HERO */}
      <section className="relative isolate overflow-hidden border-b border-cyan-400/20">
        {/* Electric Blue Cinema Auditorium */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-30 scale-105 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
        />
        {/* Animated Electric Lightning Layer */}
        <div
          aria-hidden="true"
          className="animate-lightning-flicker absolute inset-0 -z-20 bg-cover bg-center mix-blend-screen opacity-50"
          style={{ backgroundImage: `url(${CINEMA_IMAGES.electricLightning})` }}
        />
        {/* Midnight Obsidian + Electric Vignettes */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-b from-[#02040a]/90 via-[#03091a]/72 to-[#02040a]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(37,99,235,0.28)_0%,transparent_65%)]"
        />
        {/* Moving Energy Light Beam */}
        <div
          aria-hidden="true"
          className="animate-beam-sweep pointer-events-none absolute -top-24 left-1/2 -z-10 h-[440px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-600/30 via-cyan-400/25 to-indigo-600/25 blur-[120px]"
        />
        {/* Floating Animated Blue Particles */}
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{ left: p.left, top: p.top, animationDelay: p.delay }}
            className={`animate-particle-drift pointer-events-none absolute -z-10 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.95)] ${p.size}`}
          />
        ))}

        <div className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-18 lg:pb-24">
          <div className="animate-fade-up mx-auto max-w-4xl text-center">
            {/* Hero Brand Emblem Showcase */}
            <div className="mb-6 flex justify-center">
              <BrandLogo size="lg" showWordmark={false} />
            </div>

            <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-cyan-400/40 bg-[#030a1c]/80 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.22em] text-cyan-200 shadow-[0_0_28px_-4px_rgba(34,211,238,0.55)] backdrop-blur-xl">
              <Zap className="h-3.5 w-3.5 fill-current text-cyan-300" />
              <span>CINOVA SyncWorld · Up to 5 Seats</span>
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)] sm:text-6xl lg:text-7xl">
              Different Screens.{' '}
              <span className="animate-shimmer-text bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-500 bg-clip-text text-transparent">
                Same Madness.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              Distance? Never heard of it. CINOVA locks your squad into private 5-seat screening
              rooms with zero-lag synchronized playback, live reaction chat, and personal Watch
              History that stays strictly yours.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              {user ? (
                <Link
                  to="/dashboard"
                  className="btn-electric-primary inline-flex items-center gap-2.5 rounded-2xl px-8 py-4 text-base font-bold text-white"
                >
                  Open Command Lounge
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="btn-electric-primary inline-flex items-center gap-2.5 rounded-2xl px-8 py-4 text-base font-bold text-white"
                  >
                    <Zap className="h-4 w-4 fill-current text-cyan-200" />
                    Press Play Free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="btn-electric-cyan inline-flex items-center gap-2 rounded-2xl px-8 py-4 text-base font-semibold text-cyan-100"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Futuristic Electric-Blue Theater Preview Frame */}
          <div className="animate-fade-up glass-panel mx-auto mt-14 max-w-5xl rounded-3xl p-3 sm:p-4">
            <div className="grid gap-3.5 md:grid-cols-12">
              {/* Screening Screen */}
              <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#030712] p-6 md:col-span-8">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-cover bg-center opacity-55"
                  style={{ backgroundImage: `url(${CINEMA_IMAGES.electricCinema})` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#02050e] via-[#02050e]/50 to-[#02050e]/85"
                />

                <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/45 bg-cyan-500/15 px-3 py-1 font-semibold text-cyan-200 backdrop-blur-md">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.95)]" />
                    <Wifi className="h-3 w-3" />
                    Synced · 00:42:18
                  </span>
                  <span className="font-cyber rounded-lg border border-blue-400/35 bg-[#03091a]/80 px-2.5 py-1 text-[11px] font-bold tracking-wider text-sky-300 backdrop-blur-md">
                    ROOM: CNVA-8F2K
                  </span>
                </div>

                <div className="relative my-12 flex flex-col items-center justify-center text-center">
                  <div className="animate-float-slow flex h-18 w-18 items-center justify-center rounded-full border border-cyan-300/60 bg-gradient-to-br from-blue-600/50 to-cyan-500/40 text-white shadow-[0_0_45px_rgba(34,211,238,0.65)] backdrop-blur-md">
                    <Play className="ml-1 h-8 w-8 fill-current" />
                  </div>
                  <p className="font-display mt-4 text-base font-bold text-white sm:text-lg">
                    Midnight Sci-Fi Marathon
                  </p>
                  <p className="mt-1 text-xs text-cyan-200/85">
                    4/5 squad locked in · Low-latency Socket.IO sync
                  </p>
                </div>

                <div className="relative space-y-2">
                  <div className="flex justify-between font-mono text-[11px] text-cyan-200/80">
                    <span>00:42:18</span>
                    <span>01:48:00</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-blue-950/80">
                    <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-sky-300 shadow-[0_0_16px_rgba(34,211,238,0.9)]" />
                  </div>
                </div>
              </div>

              {/* Live Reaction Chatboard */}
              <div className="flex flex-col justify-between rounded-2xl border border-cyan-400/20 bg-[#040816]/95 p-4 md:col-span-4">
                <div>
                  <div className="mb-3 flex items-center justify-between border-b border-cyan-400/15 pb-2.5 text-xs font-bold uppercase tracking-wider text-cyan-200">
                    <span className="flex items-center gap-1.5">
                      <Radio className="h-3.5 w-3.5 animate-pulse text-cyan-400" />
                      Live Chatboard
                    </span>
                    <ShieldCheck className="h-4 w-4 text-blue-400" />
                  </div>
                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-xl border border-blue-500/15 bg-blue-950/35 p-2.5 text-slate-200">
                      <span className="font-bold text-cyan-300">Host:</span> Y&apos;all locked in?
                    </div>
                    <div className="rounded-xl border border-blue-500/15 bg-blue-950/35 p-2.5 text-slate-200">
                      <span className="font-bold text-sky-300">Maya:</span> Snacks ready, zero lag!
                    </div>
                    <div className="rounded-xl border border-cyan-400/35 bg-gradient-to-r from-blue-600/25 to-cyan-500/20 p-2.5 text-cyan-100">
                      <span className="font-bold text-cyan-200">Sam:</span> Hitting Play All now
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between rounded-xl border border-cyan-400/20 bg-[#02050e] px-3 py-2.5 text-xs text-slate-500">
                  <span>Drop a reaction...</span>
                  <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT / GEN-Z STORY SECTION */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="glass-panel group relative overflow-hidden rounded-3xl p-2.5">
              <div className="relative overflow-hidden rounded-2xl">
                <img
                  src={CINEMA_IMAGES.watchTogetherSplit}
                  alt="Friends watching a movie together on different screens in real-time sync"
                  className="aspect-[4/5] w-full object-cover transition duration-700 group-hover:scale-105 sm:aspect-[16/13]"
                />
                {/* Cool electric-blue mood tint overlay */}
                <div className="pointer-events-none absolute inset-0 bg-blue-600/20 mix-blend-color" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#02040a]/95 via-[#02040a]/25 to-blue-950/30" />

                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cyan-400/30 bg-[#030818]/85 px-4 py-3 backdrop-blur-xl">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/30 text-cyan-300 ring-1 ring-cyan-400/40">
                      <Zap className="h-4 w-4 fill-current" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white">
                        Main Character Energy. Shared.
                      </p>
                      <p className="text-[11px] text-cyan-200/80">
                        One movie. Infinite reactions.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-cyan-400/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-200 ring-1 ring-cyan-400/40">
                    Locked Sync
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-blue-950/50 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-cyan-300">
              <span>Why CINOVA Hits Different</span>
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              IRL Distance.{' '}
              <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-500 bg-clip-text text-transparent">
                Zero Digital Distance.
              </span>
            </h2>
            <p className="text-base leading-relaxed text-slate-300">
              Messy screen shares wreck video quality and kill the vibe with audio delay. CINOVA
              streams uploaded videos directly to every member in your private room while Socket.IO
              keeps play, pause, and seek razor-locked in real time.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="glass-card glass-card-hover rounded-2xl p-4">
                <p className="font-cyber text-2xl font-extrabold text-cyan-300">5 SEATS</p>
                <p className="mt-1 text-xs text-slate-400">
                  Your squad, your screen, your rules. Strictly private invite-only capacity.
                </p>
              </div>
              <div className="glass-card glass-card-hover rounded-2xl p-4">
                <p className="font-cyber text-2xl font-extrabold text-blue-400">7 DAYS</p>
                <p className="mt-1 text-xs text-slate-400">
                  Replay Vault window after a room closes—plus permanent personal Watch History.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURE GRID */}
      <section className="mx-auto max-w-6xl border-t border-cyan-400/15 px-4 py-20 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="font-cyber text-xs font-bold uppercase tracking-[0.24em] text-cyan-400">
            Next-Gen Sync Engine
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
            The Watch Party Hits Different Here
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Built from the ground up for crisp playback, fast reactions, and private squad energy.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc, accent }) => (
            <div
              key={title}
              className="glass-card glass-card-hover group relative overflow-hidden rounded-2xl p-6"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-cyan-500/15 opacity-0 blur-2xl transition duration-300 group-hover:opacity-100"
              />
              <div
                className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ring-1 transition-transform duration-300 group-hover:scale-110 ${accent}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* WATCH FROM YOUR FAVOURITE PLATFORM */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <StreamingPlatformHub mode="showcase" />
      </section>

      {/* HOW IT WORKS + ELECTRIC CTA BANNER */}
      <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <div className="mb-8 text-center">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Press Play. Bring Your People.
          </h2>
        </div>

        <div className="mb-12 grid gap-5 md:grid-cols-3">
          {STEPS.map((item) => (
            <div key={item.step} className="glass-card glass-card-hover rounded-2xl p-6">
              <span className="font-cyber text-xs font-bold tracking-widest text-cyan-400">
                PHASE // {item.step}
              </span>
              <h3 className="font-display mt-2 text-lg font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-cyan-400/30 p-8 shadow-[0_0_55px_-18px_rgba(37,99,235,0.65)] sm:p-12">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-50"
            style={{ backgroundImage: `url(${CINEMA_IMAGES.electricLightning})` }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#02050f]/95 via-[#030b21]/85 to-[#02050f]/75"
          />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="font-cyber text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">
                Showtime Loading
              </p>
              <h2 className="font-display mt-2 text-2xl font-bold text-white sm:text-3xl">
                Less Scrolling. More Watching Together.
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Create your free CINOVA account in seconds and launch your private sync theater.
              </p>
            </div>

            <Link
              to={user ? '/dashboard' : '/register'}
              className="btn-electric-primary inline-flex shrink-0 items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-bold text-white"
            >
              {user ? 'Open Dashboard' : 'Start Watching Free'}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
