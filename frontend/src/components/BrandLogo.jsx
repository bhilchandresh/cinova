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
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border border-[#263449] bg-[#050B18]"
        />
        <img
          src={CINEMA_IMAGES.cinovaLogo}
          alt="CINOVA SyncWorld Logo"
          className="relative h-full w-full rounded-full object-contain p-0.5"
        />
      </span>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`font-display ${s.title} font-bold tracking-wider text-white`}>
            CIN
            <span className="text-[#00B7FF]">OVA</span>
          </span>
          {showTagline && (
            <span
              className={`mt-1 ${s.sub} font-semibold uppercase tracking-[0.26em] text-[#A1AAB8]`}
            >
              SyncWorld
            </span>
          )}
        </span>
      )}
    </span>
  );
}
