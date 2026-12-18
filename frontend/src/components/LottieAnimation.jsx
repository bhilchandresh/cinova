import { useEffect, useRef } from 'react';
import lottie from 'lottie-web';

function prepareLoopingAnimationData(sourceData) {
  const cloned =
    typeof structuredClone === 'function'
      ? structuredClone(sourceData)
      : JSON.parse(JSON.stringify(sourceData));

  // Clamp trailing empty frames if all top-level layers end before the composition out-point
  if (Array.isArray(cloned?.layers) && cloned.layers.length > 0 && typeof cloned.op === 'number') {
    const maxLayerOp = cloned.layers.reduce((max, layer) => {
      return typeof layer?.op === 'number' && layer.op > max ? layer.op : max;
    }, 0);

    if (maxLayerOp > (cloned.ip || 0) && maxLayerOp < cloned.op) {
      cloned.op = maxLayerOp;
    }
  }

  return cloned;
}

/**
 * Lightweight React wrapper around lottie-web preserving continuous looping and original aspect ratio.
 */
export default function LottieAnimation({
  animationData,
  className = '',
  loop = true,
  autoplay = true,
  ariaLabel = 'Dashboard animation',
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !animationData) return undefined;

    container.replaceChildren();
    const safeAnimationData = prepareLoopingAnimationData(animationData);

    const instance = lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop: Boolean(loop),
      autoplay: Boolean(autoplay),
      animationData: safeAnimationData,
      rendererSettings: {
        preserveAspectRatio: 'xMidYMid meet',
        progressiveLoad: false,
      },
    });

    const handleDomLoaded = () => {
      instance.setLoop(Boolean(loop));
      if (autoplay) {
        instance.play();
      }
    };

    instance.addEventListener('DOMLoaded', handleDomLoaded);

    return () => {
      instance.removeEventListener('DOMLoaded', handleDomLoaded);
      instance.destroy();
    };
  }, [animationData, loop, autoplay]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      className={`overflow-visible bg-transparent ${className}`}
    />
  );
}
