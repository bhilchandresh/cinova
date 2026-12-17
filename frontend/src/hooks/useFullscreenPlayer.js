import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reusable YouTube-style player hook:
 * - Native Fullscreen API + CSS full-viewport fallback.
 * - Mobile landscape orientation lock on enter and unlock on exit (with graceful fallback).
 * - Auto-hiding controls after 3s of inactivity while playing (normal & fullscreen).
 * - Double-tap left (-10s) / right (+10s) and center Play/Pause gesture detection.
 */
export function useFullscreenPlayer(containerRef, isPlaying = false) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [skipFeedback, setSkipFeedback] = useState(null); // { direction: 'left' | 'right', seconds: number, key: number }

  const hideTimerRef = useRef(null);
  const tapTimerRef = useRef(null);
  const lastTapRef = useRef({ time: 0, zone: null });
  const skipAccumRef = useRef({ direction: null, seconds: 0, timer: null });

  const isFullscreen = isNativeFullscreen || isCssFullscreen;

  const isMobileOrTouchDevice = () => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth <= 900
    );
  };

  const lockLandscapeIfSupported = useCallback(async () => {
    if (!isMobileOrTouchDevice()) return;
    try {
      if (window.screen?.orientation && typeof window.screen.orientation.lock === 'function') {
        await window.screen.orientation.lock('landscape');
      }
    } catch {
      // Gracefully ignore when browser/device disallows orientation locking
    }
  }, []);

  const unlockOrientationIfSupported = useCallback(() => {
    try {
      if (window.screen?.orientation && typeof window.screen.orientation.unlock === 'function') {
        window.screen.orientation.unlock();
      }
    } catch {
      // Ignore if unsupported
    }
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const showControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    if (isPlaying) {
      hideTimerRef.current = setTimeout(() => {
        setControlsVisible(false);
      }, 3000);
    }
  }, [clearHideTimer, isPlaying]);

  // Auto-hide controls after 3s while playing; keep visible while paused
  useEffect(() => {
    if (!isPlaying) {
      clearHideTimer();
      setControlsVisible(true);
      return;
    }
    showControlsTemporarily();
    return clearHideTimer;
  }, [isPlaying, isFullscreen, clearHideTimer, showControlsTemporarily]);

  // Sync with browser fullscreenchange events (handles Escape key & browser exit button)
  useEffect(() => {
    const getFullscreenElement = () =>
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement ||
      null;

    const handleFullscreenChange = () => {
      const active = Boolean(getFullscreenElement());
      setIsNativeFullscreen(active);
      if (active) {
        lockLandscapeIfSupported();
      } else {
        unlockOrientationIfSupported();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [lockLandscapeIfSupported, unlockOrientationIfSupported]);

  // Handle Escape key & body scroll lock when using CSS full-viewport fallback
  useEffect(() => {
    if (isCssFullscreen) {
      document.body.classList.add('cinema-css-fullscreen');
    } else {
      document.body.classList.remove('cinema-css-fullscreen');
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isCssFullscreen) {
        setIsCssFullscreen(false);
        unlockOrientationIfSupported();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('cinema-css-fullscreen');
    };
  }, [isCssFullscreen, unlockOrientationIfSupported]);

  useEffect(() => {
    return () => {
      clearHideTimer();
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      if (skipAccumRef.current.timer) clearTimeout(skipAccumRef.current.timer);
      unlockOrientationIfSupported();
    };
  }, [clearHideTimer, unlockOrientationIfSupported]);

  const enterFullscreen = useCallback(async () => {
    const container = containerRef?.current;
    if (!container) return;

    const requestFn =
      container.requestFullscreen ||
      container.webkitRequestFullscreen ||
      container.msRequestFullscreen;

    if (typeof requestFn === 'function') {
      try {
        await requestFn.call(container);
        await lockLandscapeIfSupported();
        return;
      } catch {
        // Fallback to CSS full-viewport theater
      }
    }

    setIsCssFullscreen(true);
    await lockLandscapeIfSupported();
  }, [containerRef, lockLandscapeIfSupported]);

  const exitFullscreen = useCallback(async () => {
    const activeEl =
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement;

    if (activeEl) {
      const exitFn =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.msExitFullscreen;
      if (typeof exitFn === 'function') {
        try {
          await exitFn.call(document);
        } catch {
          // Ignore exit errors
        }
      }
    }

    setIsCssFullscreen(false);
    unlockOrientationIfSupported();
  }, [unlockOrientationIfSupported]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  const triggerSkipAnimation = useCallback((direction) => {
    if (skipAccumRef.current.timer) {
      clearTimeout(skipAccumRef.current.timer);
    }
    const nextSeconds =
      skipAccumRef.current.direction === direction ? skipAccumRef.current.seconds + 10 : 10;

    skipAccumRef.current.direction = direction;
    skipAccumRef.current.seconds = nextSeconds;

    setSkipFeedback({
      direction,
      seconds: nextSeconds,
      key: Date.now(),
    });

    skipAccumRef.current.timer = setTimeout(() => {
      skipAccumRef.current.direction = null;
      skipAccumRef.current.seconds = 0;
      setSkipFeedback(null);
    }, 750);
  }, []);

  /**
   * Handles single tap (center play/pause or reveal/toggle controls) and
   * double-tap left (-10s) / right (+10s) seek on the video surface.
   */
  const handleVideoSurfaceTap = useCallback(
    (e, { onSeekDelta, onTogglePlay }) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
      const zone = relX < 0.35 ? 'left' : relX > 0.65 ? 'right' : 'center';
      const now = Date.now();

      const isDoubleTapOnSide =
        zone !== 'center' &&
        lastTapRef.current.zone === zone &&
        now - lastTapRef.current.time < 300;

      if (isDoubleTapOnSide) {
        if (tapTimerRef.current) {
          clearTimeout(tapTimerRef.current);
          tapTimerRef.current = null;
        }
        lastTapRef.current = { time: now, zone };
        const delta = zone === 'left' ? -10 : 10;
        triggerSkipAnimation(zone);
        showControlsTemporarily();
        onSeekDelta?.(delta);
        return;
      }

      lastTapRef.current = { time: now, zone };

      if (zone === 'center') {
        if (tapTimerRef.current) {
          clearTimeout(tapTimerRef.current);
          tapTimerRef.current = null;
        }
        showControlsTemporarily();
        onTogglePlay?.();
        return;
      }

      // Side single tap: wait briefly for a potential second tap; otherwise toggle/show controls
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      tapTimerRef.current = setTimeout(() => {
        tapTimerRef.current = null;
        if (controlsVisible && isPlaying) {
          clearHideTimer();
          setControlsVisible(false);
        } else {
          showControlsTemporarily();
        }
      }, 260);
    },
    [clearHideTimer, controlsVisible, isPlaying, showControlsTemporarily, triggerSkipAnimation]
  );

  return {
    isFullscreen,
    controlsVisible,
    skipFeedback,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
    showControlsTemporarily,
    handleVideoSurfaceTap,
  };
}
