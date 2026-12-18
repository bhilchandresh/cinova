import { useEffect, useId, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';

/**
 * Reusable flat-dark confirmation dialog guarding all CINOVA logout/sign-out actions.
 */
export default function LogoutConfirmModal({ open, onCancel, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);
  const cancelBtnRef = useRef(null);
  const logoutBtnRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;

    submittingRef.current = false;
    setSubmitting(false);
    previousFocusRef.current = document.activeElement;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frameId = requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!submittingRef.current) {
          onCancelRef.current();
        }
        return;
      }

      if (e.key === 'Tab') {
        const focusable = [cancelBtnRef.current, logoutBtnRef.current].filter(
          (el) => el && !el.disabled
        );
        if (!focusable.length) return;

        const currentIndex = focusable.indexOf(document.activeElement);
        if (e.shiftKey) {
          e.preventDefault();
          const prevIndex = currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1;
          focusable[prevIndex]?.focus();
        } else {
          e.preventDefault();
          const nextIndex = currentIndex >= focusable.length - 1 ? 0 : currentIndex + 1;
          focusable[nextIndex]?.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frameId);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === 'function' &&
        document.contains(previousFocusRef.current)
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget && !submittingRef.current) {
      onCancelRef.current();
    }
  };

  const handleConfirm = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);

    try {
      await onConfirm();
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
        onCancelRef.current();
      }
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-sm rounded-[14px] border border-[#383842] bg-[#0B0B10] p-6 text-center"
      >
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#383842] bg-[#050507] text-[#FFFFFF]">
          <LogOut className="h-4 w-4" />
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A1A1AA]">
          Logout Confirmation
        </p>

        <h2
          id={titleId}
          className="font-display mt-2 text-lg font-bold leading-snug text-[#FFFFFF]"
        >
          Are you sure you want to logout?
        </h2>

        <p id={descId} className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
          You will need to sign in again to access your CINOVA account.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-center">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={() => {
              if (!submittingRef.current) onCancel();
            }}
            disabled={submitting}
            className="w-full rounded-xl border border-white/20 bg-transparent px-5 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors duration-150 hover:border-white/35 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4B0082] disabled:opacity-50 sm:w-auto sm:min-w-[112px]"
          >
            Cancel
          </button>

          <button
            ref={logoutBtnRef}
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="w-full rounded-xl bg-[#4B0082] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-none transition-colors duration-150 hover:bg-[#5f0aa3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[112px]"
          >
            {submitting ? 'Logging out...' : 'Logout'}
          </button>
        </div>
      </div>
    </div>
  );
}
