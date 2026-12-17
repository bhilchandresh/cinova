import { FastForward, Pause, Play, Rewind } from 'lucide-react';

/**
 * YouTube-style overlay displayed over the video screen:
 * - Animated -10s (left) and +10s (right) skip badges on double-tap
 * - Center Play / Pause button
 */
export default function VideoOverlayControls({
  isPlaying,
  controlsVisible,
  skipFeedback,
  onTogglePlay,
  disabled = false,
}) {
  return (
    <>
      {/* Left -10s Double-Tap Animation */}
      {skipFeedback?.direction === 'left' && (
        <div
          key={`skip-l-${skipFeedback.key}`}
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex w-[42%] items-center justify-center rounded-r-full bg-gradient-to-r from-blue-600/30 via-cyan-500/15 to-transparent backdrop-blur-[1px]"
        >
          <div className="animate-scale-pop flex flex-col items-center gap-1.5 rounded-full border border-cyan-400/40 bg-black/70 px-5 py-3 text-white shadow-[0_0_28px_rgba(34,211,238,0.5)]">
            <Rewind className="h-6 w-6 fill-current text-cyan-300" />
            <span className="font-cyber text-xs font-bold tracking-wider text-cyan-100">
              -{skipFeedback.seconds}s
            </span>
          </div>
        </div>
      )}

      {/* Right +10s Double-Tap Animation */}
      {skipFeedback?.direction === 'right' && (
        <div
          key={`skip-r-${skipFeedback.key}`}
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-[42%] items-center justify-center rounded-l-full bg-gradient-to-l from-blue-600/30 via-cyan-500/15 to-transparent backdrop-blur-[1px]"
        >
          <div className="animate-scale-pop flex flex-col items-center gap-1.5 rounded-full border border-cyan-400/40 bg-black/70 px-5 py-3 text-white shadow-[0_0_28px_rgba(34,211,238,0.5)]">
            <FastForward className="h-6 w-6 fill-current text-cyan-300" />
            <span className="font-cyber text-xs font-bold tracking-wider text-cyan-100">
              +{skipFeedback.seconds}s
            </span>
          </div>
        </div>
      )}

      {/* Center Play / Pause Button */}
      {!disabled && (
        <div
          className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center transition-opacity duration-300 ${
            controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            aria-label={isPlaying ? 'Pause video' : 'Play video'}
            className="pointer-events-auto flex h-16 w-16 items-center justify-center rounded-full border border-cyan-300/50 bg-[#030a1c]/80 text-white shadow-[0_0_32px_rgba(37,99,235,0.75)] backdrop-blur-md transition duration-200 hover:scale-110 hover:border-cyan-300 hover:bg-blue-600/80 active:scale-95 sm:h-18 sm:w-18"
          >
            {isPlaying ? (
              <Pause className="h-7 w-7 fill-current text-white" />
            ) : (
              <Play className="ml-1 h-7 w-7 fill-current text-white" />
            )}
          </button>
        </div>
      )}
    </>
  );
}
