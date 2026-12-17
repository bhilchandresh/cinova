import { CINEMA_IMAGES } from '../assets/images';

export default function CinemaLoader({
  label = 'Charging your CINOVA theater...',
  minHeight = 'min-h-[70vh]',
}) {
  return (
    <div className={`flex ${minHeight} items-center justify-center px-4`}>
      <div className="glass-panel animate-scale-pop flex flex-col items-center gap-5 rounded-3xl px-10 py-9 text-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Outer electric-blue plasma aura */}
          <div className="animate-pulse-electric absolute inset-0 rounded-full bg-gradient-to-tr from-blue-600/45 via-cyan-400/35 to-indigo-500/45 blur-xl" />

          {/* Outer spinning electric arc */}
          <svg
            viewBox="0 0 96 96"
            className="animate-reel-spin absolute inset-0 h-full w-full"
            fill="none"
          >
            <circle
              cx="48"
              cy="48"
              r="44"
              stroke="url(#electricLoaderRing)"
              strokeWidth="2.5"
              strokeDasharray="54 20 14 20"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient
                id="electricLoaderRing"
                x1="0"
                y1="0"
                x2="96"
                y2="96"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#38bdf8" />
                <stop offset="0.5" stopColor="#2563eb" />
                <stop offset="1" stopColor="#22d3ee" />
              </linearGradient>
            </defs>
          </svg>

          {/* Counter-spinning dashed orbital */}
          <svg
            viewBox="0 0 72 72"
            className="animate-reel-spin-reverse absolute h-[76px] w-[76px]"
            fill="none"
          >
            <circle
              cx="36"
              cy="36"
              r="32"
              stroke="rgba(56,189,248,0.28)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
          </svg>

          {/* Original CINOVA Logo Core */}
          <img
            src={CINEMA_IMAGES.cinovaLogo}
            alt="CINOVA"
            className="relative h-14 w-14 rounded-full object-contain drop-shadow-[0_0_12px_rgba(34,211,238,0.9)]"
          />
        </div>

        <div className="space-y-1">
          <p className="font-display text-sm font-bold tracking-wide text-white">{label}</p>
          <p className="text-xs text-cyan-300/75">Locking real-time sync channels</p>
        </div>
      </div>
    </div>
  );
}
