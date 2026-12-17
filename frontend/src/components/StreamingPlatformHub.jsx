import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Info,
  Link2,
  Lock,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import {
  PLATFORM_BY_ID,
  STREAMING_PLATFORMS,
  detectPlatformFromUrl,
  validatePlatformUrl,
} from '../utils/streamingPlatforms';
import { copyToClipboard } from '../utils/clipboard';
import PlatformLogo from './PlatformLogo';

export default function StreamingPlatformHub({
  mode = 'room', // 'room' | 'dashboard' | 'showcase'
  isHost = true,
  activeStream = null,
  onSubmitLink,
  submitting = false,
  serverError = '',
  serverSuccess = '',
  onPlatformOpen,
}) {
  const [selectedId, setSelectedId] = useState(
    activeStream?.platform_id && PLATFORM_BY_ID[activeStream.platform_id]
      ? activeStream.platform_id
      : 'youtube'
  );
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [validationError, setValidationError] = useState('');
  const [copiedActive, setCopiedActive] = useState(false);
  const [autoDetectedNotice, setAutoDetectedNotice] = useState('');

  useEffect(() => {
    if (activeStream?.platform_id && PLATFORM_BY_ID[activeStream.platform_id]) {
      setSelectedId(activeStream.platform_id);
    }
  }, [activeStream?.platform_id]);

  const selectedPlatform = PLATFORM_BY_ID[selectedId] || STREAMING_PLATFORMS[0];
  const detectedFromInput = urlInput.trim() ? detectPlatformFromUrl(urlInput) : null;
  const activePlatformMeta = activeStream?.platform_id
    ? PLATFORM_BY_ID[activeStream.platform_id]
    : null;

  const handlePlatformSelect = (platform) => {
    setSelectedId(platform.id);
    setValidationError('');
    setAutoDetectedNotice('');
    onPlatformOpen?.(platform);
  };

  const handleUrlChange = (val) => {
    setUrlInput(val);
    setValidationError('');
    const detected = val.trim() ? detectPlatformFromUrl(val) : null;
    if (detected && detected.id !== selectedId) {
      setSelectedId(detected.id);
      setAutoDetectedNotice(`Auto-selected ${detected.name}`);
    } else if (!val.trim()) {
      setAutoDetectedNotice('');
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      if (navigator?.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          handleUrlChange(text.trim());
        }
      }
    } catch {
      // Clipboard read denied by browser; user can paste manually with Ctrl+V
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (mode === 'showcase') {
      onSubmitLink?.({ platformId: selectedPlatform.id, url: urlInput.trim(), title: titleInput.trim() });
      return;
    }

    const result = validatePlatformUrl(urlInput, selectedPlatform.id);
    if (!result.valid) {
      setValidationError(result.error);
      return;
    }

    const ok = await onSubmitLink?.({
      platformId: result.platform.id,
      url: result.normalizedUrl,
      title: titleInput.trim(),
      platform: result.platform,
    });

    if (ok !== false) {
      setUrlInput('');
      setTitleInput('');
      setAutoDetectedNotice('');
    }
  };

  const handleCopyActiveLink = async () => {
    if (!activeStream?.external_url) return;
    const ok = await copyToClipboard(activeStream.external_url);
    if (ok) {
      setCopiedActive(true);
      setTimeout(() => setCopiedActive(false), 2000);
    }
  };

  return (
    <section className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cyan-500/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent"
      />

      {/* Section Header */}
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-blue-950/55 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-200">
            <Tv className="h-3.5 w-3.5 text-cyan-300" />
            Watch From Your Favourite Platform
          </div>
          <h2 className="font-display text-lg font-bold text-white sm:text-xl">
            {mode === 'dashboard'
              ? 'Start a Room From Any Streaming Link'
              : mode === 'showcase'
              ? 'Supported Streaming Platforms'
              : 'Share a YouTube or Streaming Link'}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
            Choose a platform below or paste any supported link directly — we&apos;ll detect it
            automatically. YouTube plays inside the room in sync; other platforms open on their
            official site.
          </p>
        </div>

        {activeStream?.source_type === 'external' && activePlatformMeta && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-cyan-400/35 bg-[#030b1f]/90 px-3.5 py-2">
            <PlatformLogo platformId={activePlatformMeta.id} compact />
            <a
              href={activeStream.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-blue-600/25 px-2.5 py-1 text-[11px] font-bold text-cyan-100 transition hover:bg-blue-600/45"
            >
              <ExternalLink className="h-3 w-3" />
              Open
            </a>
            <button
              type="button"
              onClick={handleCopyActiveLink}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10"
            >
              {copiedActive ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedActive ? 'Copied!' : 'Copy'}
            </button>
          </div>
        )}
      </div>

      {/* Clickable Streaming Platform Logo Grid */}
      <div className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STREAMING_PLATFORMS.map((platform) => {
          const isSelected = selectedId === platform.id;
          return (
            <button
              key={platform.id}
              type="button"
              onClick={() => handlePlatformSelect(platform)}
              aria-pressed={isSelected}
              className={`group relative flex flex-col items-center justify-between gap-2.5 rounded-2xl border px-3 py-4 text-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                isSelected
                  ? platform.selectedRing
                  : `border-cyan-400/15 bg-[#04091a]/85 ${platform.accentRing}`
              }`}
            >
              {isSelected && (
                <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                </span>
              )}

              <div className="flex min-h-[40px] items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <PlatformLogo platformId={platform.id} compact />
              </div>

              <div>
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${platform.badgeClass}`}
                >
                  {platform.embedSupported ? 'Plays In-Room' : 'Official Site'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Platform Details + URL Submission */}
      <div className="glass-inset relative mt-5 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-400/15 pb-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <PlatformLogo platformId={selectedPlatform.id} compact />
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${selectedPlatform.badgeClass}`}
            >
              {selectedPlatform.syncBadge}
            </span>
          </div>

          <a
            href={selectedPlatform.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-electric-cyan inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-cyan-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Browse {selectedPlatform.name}
          </a>
        </div>

        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
          <span>{selectedPlatform.limitationMessage}</span>
        </p>

        {mode !== 'showcase' && (
          <>
            {!isHost && mode === 'room' ? (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-cyan-400/20 bg-blue-950/35 px-3.5 py-3 text-xs text-slate-300">
                <Lock className="h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  Only the room host can load or change the shared streaming link. You can still
                  click any platform above to browse its official site.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {(validationError || serverError) && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/45 p-3 text-xs text-red-200">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                    <div className="flex-1">
                      <p>{validationError || serverError}</p>
                      {detectedFromInput && detectedFromInput.id !== selectedPlatform.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(detectedFromInput.id);
                            setValidationError('');
                          }}
                          className="mt-1.5 inline-flex items-center gap-1 font-bold text-cyan-300 underline hover:text-cyan-200"
                        >
                          Switch to {detectedFromInput.name}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {serverSuccess && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{serverSuccess}</span>
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <label className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-cyan-200/80">
                      <span>Paste {selectedPlatform.name} Link</span>
                      {(autoDetectedNotice || detectedFromInput) && (
                        <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold normal-case text-cyan-300">
                          {autoDetectedNotice || `Detected: ${detectedFromInput.name}`}
                        </span>
                      )}
                    </label>
                    <div className="relative flex items-center">
                      <Link2 className="pointer-events-none absolute left-3.5 h-4 w-4 text-cyan-400/75" />
                      <input
                        type="text"
                        inputMode="url"
                        value={urlInput}
                        onChange={(e) => handleUrlChange(e.target.value)}
                        placeholder={selectedPlatform.placeholder}
                        className="input-electric w-full rounded-xl py-2.5 pl-10 pr-20 text-xs placeholder-slate-500 outline-none"
                      />
                      <div className="absolute right-2 flex items-center gap-1">
                        {urlInput ? (
                          <button
                            type="button"
                            onClick={() => handleUrlChange('')}
                            title="Clear URL"
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handlePasteFromClipboard}
                            title="Paste link from clipboard"
                            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/25 bg-blue-950/60 px-2 py-1 text-[10px] font-semibold text-cyan-200 transition hover:border-cyan-400/60 hover:bg-blue-900/60"
                          >
                            <ClipboardPaste className="h-3 w-3" />
                            Paste
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-cyan-200/80">
                      Title (Optional)
                    </label>
                    <input
                      type="text"
                      value={titleInput}
                      onChange={(e) => setTitleInput(e.target.value)}
                      placeholder="e.g. Movie night"
                      maxLength={150}
                      className="input-electric w-full rounded-xl px-3.5 py-2.5 text-xs placeholder-slate-500 outline-none"
                    />
                  </div>

                  <div className="flex items-end md:col-span-2">
                    <button
                      type="submit"
                      disabled={submitting || !urlInput.trim()}
                      className="btn-electric-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {submitting
                        ? 'Loading...'
                        : mode === 'dashboard'
                        ? 'Watch in Room'
                        : 'Share Link'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </section>
  );
}
