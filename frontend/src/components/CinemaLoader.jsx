import { CINEMA_IMAGES } from '../assets/images';

export default function CinemaLoader({
  label = 'Charging your CINOVA theater...',
  minHeight = 'min-h-[70vh]',
}) {
  return (
    <div className={`flex ${minHeight} items-center justify-center px-4`}>
      <div className="surface-panel animate-scale-pop flex flex-col items-center gap-5 rounded-3xl px-10 py-9 text-center">
        <div className="relative flex h-24 w-24 items-center justify-center">
          {/* Outer spinning Electric Blue arc */}
          <svg
            viewBox="0 0 96 96"
            className="animate-reel-spin absolute inset-0 h-full w-full"
            fill="none"
          >
            <circle
              cx="48"
              cy="48"
              r="44"
              stroke="url(#electricBlueLoaderRing)"
              strokeWidth="2.5"
              strokeDasharray="54 20 14 20"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient
                id="electricBlueLoaderRing"
                x1="0"
                y1="0"
                x2="96"
                y2="96"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#00D4FF" />
                <stop offset="0.5" stopColor="#008CFF" />
                <stop offset="1" stopColor="#0066FF" />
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
              stroke="rgba(0, 183, 255, 0.35)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
          </svg>

          {/* CINOVA Logo Core */}
          <img
            src={CINEMA_IMAGES.cinovaLogo}
            alt="CINOVA"
            className="relative h-14 w-14 rounded-full object-contain"
          />
        </div>

        <div className="space-y-1">
          <p className="font-display text-sm font-bold tracking-wide text-white">{label}</p>
          <p className="text-xs text-[#A1AAB8]">Locking real-time sync channels</p>
        </div>
      </div>
    </div>
  );
}
