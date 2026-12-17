import { CINEMA_IMAGES } from '../assets/images';

export default function BrandLogo({
  size = 'md',
  showWordmark = true,
  showTagline = false,
}) {
  const sizes = {
    sm: { box: 'h-10 w-10', title: 'text-lg', sub: 'text-[9px]' },
    md: { box: 'h-12 w-12', title: 'text-xl', sub: 'text-[9px]' },
    lg: { box: 'h-16 w-16', title: 'text-2xl', sub: 'text-[10px]' },
    xl: { box: 'h-24 w-24', title: 'text-3xl', sub: 'text-[11px]' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <span className="group inline-flex items-center gap-3 select-none">
      <span className={`relative flex ${s.box} shrink-0 items-center justify-center`}>
        {/* Electric-blue neon aura behind original logo */}
        <span
          aria-hidden="true"
          className="animate-pulse-electric absolute -inset-1.5 rounded-full bg-gradient-to-tr from-blue-600/55 via-cyan-400/40 to-sky-400/55 blur-md transition duration-300 group-hover:blur-lg"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-[#04091a]/80 ring-1 ring-cyan-400/40 shadow-[0_0_20px_rgba(37,99,235,0.6)]"
        />
        <img
          src={CINEMA_IMAGES.cinovaLogo}
          alt="CINOVA SyncWorld Logo"
          className="relative h-full w-full rounded-full object-contain p-0.5 drop-shadow-[0_0_10px_rgba(56,189,248,0.85)] transition-transform duration-300 group-hover:scale-105"
        />
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`font-cyber ${s.title} font-extrabold tracking-wider text-white`}>
            CIN
            <span className="bg-gradient-to-r from-sky-300 via-cyan-300 to-blue-500 bg-clip-text text-transparent">
              OVA
            </span>
          </span>
          {showTagline && (
            <span
              className={`mt-1 ${s.sub} font-semibold uppercase tracking-[0.26em] text-cyan-300/80`}
            >
              SyncWorld
            </span>
          )}
        </span>
      )}
    </span>
  );
}
