import {
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  WifiOff,
} from 'lucide-react';

const STATUS_META = {
  error: {
    label: 'Playback Error',
    className: 'border-red-500/45 bg-[#1c090c] text-red-200',
    dotClass: 'bg-red-400',
    icon: AlertTriangle,
    spin: false,
  },
  reconnecting: {
    label: 'Reconnecting',
    className: 'border-amber-500/45 bg-[#291b06] text-amber-200',
    dotClass: 'bg-amber-400',
    icon: WifiOff,
    spin: false,
  },
  loading: {
    label: 'Loading Media',
    className: 'border-[#263449] bg-[#131D2D] text-[#00B7FF]',
    dotClass: 'bg-[#00B7FF]',
    icon: Loader2,
    spin: true,
  },
  blocked: {
    label: 'Tap Play to Sync',
    className: 'border-amber-500/45 bg-[#291b06] text-amber-200',
    dotClass: 'bg-amber-400',
    icon: Play,
    spin: false,
  },
  buffering: {
    label: 'Buffering',
    className: 'border-[#008CFF] bg-[#0B1A33] text-[#00D4FF]',
    dotClass: 'bg-[#00D4FF]',
    icon: Loader2,
    spin: true,
  },
  syncing: {
    label: 'Syncing',
    className: 'border-[#008CFF] bg-[#0B1A33] text-[#00D4FF]',
    dotClass: 'bg-[#00D4FF]',
    icon: RefreshCw,
    spin: true,
  },
  synced: {
    label: 'Synced Live',
    className: 'border-emerald-500/45 bg-[#071f17] text-emerald-300',
    dotClass: 'bg-emerald-400',
    icon: Radio,
    spin: false,
  },
  paused: {
    label: 'Paused • In Sync',
    className: 'border-[#263449] bg-[#131D2D] text-[#FFFFFF]',
    dotClass: 'bg-[#00B7FF]',
    icon: Pause,
    spin: false,
  },
  idle: {
    label: 'Room Ready',
    className: 'border-[#263449] bg-[#131D2D] text-[#A1AAB8]',
    dotClass: 'bg-[#00B7FF]',
    icon: Radio,
    spin: false,
  },
};

/**
 * Compute real playback synchronization status without faking Synced state.
 */
export function resolvePlaybackSyncStatus({
  hasMedia = false,
  socketConnected = false,
  hasError = false,
  isLoading = false,
  autoplayBlocked = false,
  isBuffering = false,
  isSyncing = false,
  isPlaying = false,
}) {
  if (!hasMedia) return socketConnected ? 'idle' : 'reconnecting';
  if (hasError) return 'error';
  if (!socketConnected) return 'reconnecting';
  if (isLoading) return 'loading';
  if (autoplayBlocked) return 'blocked';
  if (isBuffering) return 'buffering';
  if (isSyncing) return 'syncing';
  return isPlaying ? 'synced' : 'paused';
}

/**
 * Shared real-time playback synchronization status pill.
 * Only renders 'Synced Live' when Socket.IO is connected, media is ready,
 * playback is active, and drift is within tolerance.
 */
export default function PlayerSyncBadge({ status = 'idle', labelOverride = '' }) {
  const meta = STATUS_META[status] || STATUS_META.idle;
  const Icon = meta.icon;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      <Icon className={`h-3 w-3 shrink-0 ${meta.spin ? 'animate-spin' : ''}`} />
      <span>{labelOverride || meta.label}</span>
    </span>
  );
}
