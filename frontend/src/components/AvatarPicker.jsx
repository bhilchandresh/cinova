import { useState } from 'react';
import { Check, Shuffle, Sparkles, X } from 'lucide-react';
import { FEMALE_AVATARS, GENZ_AVATARS, MALE_AVATARS } from '../utils/genZAvatars';

export default function AvatarPicker({
  value = '',
  onChange,
  compact = false,
  allowCustomUrl = true,
}) {
  const [tab, setTab] = useState('all'); // 'all' | 'female' | 'male'

  const visibleAvatars =
    tab === 'female' ? FEMALE_AVATARS : tab === 'male' ? MALE_AVATARS : GENZ_AVATARS;

  const handleRandom = () => {
    const pool = visibleAvatars.length > 0 ? visibleAvatars : GENZ_AVATARS;
    const candidates = pool.filter((a) => a.url !== value);
    const pickFrom = candidates.length > 0 ? candidates : pool;
    const picked = pickFrom[Math.floor(Math.random() * pickFrom.length)];
    if (picked) onChange?.(picked.url);
  };

  return (
    <div className="space-y-3">
      {/* Header & Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/20 bg-[#03091a]/85 p-1 text-[11px]">
          {[
            { id: 'all', label: `All (${GENZ_AVATARS.length})` },
            { id: 'female', label: `Female (${FEMALE_AVATARS.length})` },
            { id: 'male', label: `Male (${MALE_AVATARS.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                tab === item.id
                  ? 'bg-blue-600/40 text-cyan-100 ring-1 ring-cyan-400/50'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRandom}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-blue-950/60 px-3 py-1.5 text-[11px] font-bold text-cyan-200 transition hover:border-cyan-400/60 hover:bg-blue-900/60"
          >
            <Shuffle className="h-3 w-3" />
            Surprise Me
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange?.('')}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-white/10"
              title="Clear avatar"
            >
              <X className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Avatar Grid */}
      <div
        className={`grid gap-2.5 overflow-y-auto pr-1 ${
          compact
            ? 'max-h-56 grid-cols-4 sm:grid-cols-5'
            : 'max-h-80 grid-cols-3 sm:grid-cols-4 md:grid-cols-5'
        }`}
      >
        {visibleAvatars.map((avatar) => {
          const isSelected = value === avatar.url;
          return (
            <button
              key={avatar.id}
              type="button"
              onClick={() => onChange?.(avatar.url)}
              aria-pressed={isSelected}
              className={`group relative flex flex-col items-center rounded-2xl border p-2 text-center transition-all duration-200 hover:-translate-y-0.5 ${
                isSelected
                  ? 'border-cyan-400 bg-blue-600/25 shadow-[0_0_24px_-6px_rgba(34,211,238,0.7)] ring-1 ring-cyan-300/60'
                  : 'border-cyan-400/15 bg-[#04091b]/80 hover:border-cyan-400/45 hover:bg-blue-950/40'
              }`}
            >
              {isSelected && (
                <span className="absolute right-1.5 top-1.5 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400 text-slate-950 shadow">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}

              <div className="relative h-14 w-14 overflow-hidden rounded-full ring-2 ring-white/10 transition-transform duration-200 group-hover:scale-105 sm:h-16 sm:w-16">
                <img
                  src={avatar.url}
                  alt={`${avatar.name} - ${avatar.style}`}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>

              <span className="mt-1.5 truncate text-[11px] font-bold text-white">
                {avatar.name}
              </span>
              {!compact && (
                <span className="line-clamp-1 text-[10px] text-slate-400">
                  {avatar.style}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Optional Custom URL Input */}
      {allowCustomUrl && (
        <div className="pt-1">
          <label className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3 w-3 text-cyan-400" />
            Selected Path or Custom Image URL
          </label>
          <input
            type="text"
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder="/avatars/female-01.png or https://example.com/avatar.jpg"
            className="input-electric w-full rounded-xl px-3.5 py-2 text-xs placeholder-slate-500 outline-none"
          />
        </div>
      )}
    </div>
  );
}
