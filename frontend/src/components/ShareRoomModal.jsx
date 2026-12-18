import { useEffect, useState } from 'react';
import { Check, Copy, Link2, MessageCircle, Send, Share2, X } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';

export default function ShareRoomModal({ open, room, onClose }) {
  const [copiedKey, setCopiedKey] = useState(''); // 'code' | 'link' | 'message'

  useEffect(() => {
    if (!open) {
      setCopiedKey('');
      return undefined;
    }
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open || !room) return null;

  const inviteUrl = `${window.location.origin}/join/${room.invite_token || room.room_code}`;
  const shareMessage = `Join my Cinova Watch Party!\nRoom: ${room.title}\nRoom Code: ${room.room_code}\nJoin Link: ${inviteUrl}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const markCopied = (key) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2200);
  };

  const handleCopy = async (text, key) => {
    const ok = await copyToClipboard(text);
    if (ok) markCopied(key);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopy(shareMessage, 'message');
      return;
    }
    try {
      await navigator.share({
        title: `Cinova: ${room.title}`,
        text: `Join my Cinova Watch Party "${room.title}"! Room Code: ${room.room_code}`,
        url: inviteUrl,
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        await handleCopy(shareMessage, 'message');
      }
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(`Join my Cinova Watch Party "${room.title}"! Room Code: ${room.room_code}`)}`;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-room-modal-title"
        className="animate-scale-pop w-full max-w-md overflow-hidden rounded-2xl border border-[#383842] bg-[#0B0B10]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#27272F] bg-[#050507] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#5A189A] bg-[#1b1033] text-[#c4b5fd]">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h2 id="share-room-modal-title" className="font-display text-base font-bold text-white">
                Share Watch Room
              </h2>
              <p className="max-w-[240px] truncate text-xs text-[#A1A1AA]">{room.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors hover:bg-[#111118] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Room Code Display */}
          <div className="rounded-xl border border-[#383842] bg-[#050507] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Unique Room Code
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="font-mono text-2xl font-bold tracking-widest text-[#c4b5fd]">
                {room.room_code}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(room.room_code, 'code')}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                  copiedKey === 'code'
                    ? 'border-emerald-500/45 bg-[#071f17] text-emerald-300'
                    : 'border-[#7c3aed] bg-[#6d28d9] text-white hover:bg-[#5b21b6]'
                }`}
              >
                {copiedKey === 'code' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Code
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Shareable Link */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Invitation Link
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.target.select()}
                className="min-w-0 flex-1 rounded-xl border border-[#383842] bg-[#050507] px-3 py-2.5 font-mono text-xs text-white/90 focus:border-[#7c3aed] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleCopy(inviteUrl, 'link')}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors ${
                  copiedKey === 'link'
                    ? 'border-emerald-500/45 bg-[#071f17] text-emerald-300'
                    : 'border-[#383842] bg-[#111118] text-white hover:border-[#5A189A] hover:bg-[#5A189A]'
                }`}
              >
                {copiedKey === 'link' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedKey === 'link' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Quick Share Targets */}
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-[#071f17] px-3.5 py-2.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-[#0b2e22]"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-[#071929] px-3.5 py-2.5 text-xs font-bold text-sky-200 transition-colors hover:bg-[#0b263d]"
            >
              <Send className="h-4 w-4" />
              Telegram
            </a>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#4B0082] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#5A189A]"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share via App
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCopy(shareMessage, 'message')}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors ${
                copiedKey === 'message'
                  ? 'border-emerald-500/45 bg-[#071f17] text-emerald-300'
                  : 'border-[#383842] bg-[#111118] text-white hover:border-[#5A189A]'
              }`}
            >
              {copiedKey === 'message' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'message' ? 'Invite Copied!' : 'Copy Full Invite'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
