/**
 * Real-time browser-based Canvas 2D video filter & playful AR overlay pipeline.
 * Produces a live MediaStream via canvas.captureStream(30) so BOTH local preview
 * and remote WebRTC participants see the exact effect in real time.
 */

export const VIDEO_FILTERS = [
  { id: 'none', label: 'Off', emoji: '🚫', category: 'basic', description: 'Original camera' },
  { id: 'beauty', label: 'Beauty', emoji: '✨', category: 'beauty', description: 'Soft skin glow & lift' },
  { id: 'softlight', label: 'Soft Light', emoji: '💡', category: 'beauty', description: 'Warm ring-light look' },
  { id: 'golden', label: 'Golden', emoji: '🌅', category: 'color', description: 'Sunset warm tint' },
  { id: 'cinova', label: 'Cinema', emoji: '🎬', category: 'color', description: 'Cinova moody glow' },
  { id: 'vivid', label: 'Vivid', emoji: '🌈', category: 'color', description: 'Crisp vibrant pop' },
  { id: 'noir', label: 'Noir', emoji: '🖤', category: 'color', description: 'Classic B&W film' },
  { id: 'glasses', label: 'Shades', emoji: '😎', category: 'fun', description: 'Cool sunglasses' },
  { id: 'cat', label: 'Cute Cat', emoji: '🐱', category: 'fun', description: 'Cat ears & whiskers' },
  { id: 'hearts', label: 'Hearts', emoji: '💖', category: 'fun', description: 'Sparkling heart crown' },
  { id: 'neon', label: 'Neon Visor', emoji: '🕶️', category: 'fun', description: 'Cyber purple shades' },
];

const getCanvasFilterCss = (filterId, intensity = 0.8) => {
  const t = Math.max(0.15, Math.min(1, intensity));
  switch (filterId) {
    case 'beauty':
      return `brightness(${(1 + 0.1 * t).toFixed(2)}) contrast(${(1 - 0.04 * t).toFixed(2)}) saturate(${(1 + 0.12 * t).toFixed(2)})`;
    case 'softlight':
      return `brightness(${(1 + 0.14 * t).toFixed(2)}) contrast(${(1 + 0.02 * t).toFixed(2)}) sepia(${(0.1 * t).toFixed(2)})`;
    case 'golden':
      return `sepia(${(0.32 * t).toFixed(2)}) saturate(${(1 + 0.35 * t).toFixed(2)}) brightness(${(1 + 0.06 * t).toFixed(2)})`;
    case 'cinova':
      return `contrast(${(1 + 0.16 * t).toFixed(2)}) saturate(${(1 + 0.18 * t).toFixed(2)}) brightness(${(0.95 + 0.03 * t).toFixed(2)})`;
    case 'vivid':
      return `saturate(${(1 + 0.55 * t).toFixed(2)}) contrast(${(1 + 0.12 * t).toFixed(2)}) brightness(${(1 + 0.04 * t).toFixed(2)})`;
    case 'noir':
      return `grayscale(${Math.min(1, t).toFixed(2)}) contrast(${(1 + 0.25 * t).toFixed(2)}) brightness(${(1 + 0.02 * t).toFixed(2)})`;
    case 'glasses':
    case 'cat':
    case 'hearts':
    case 'neon':
      return `brightness(${(1 + 0.05 * t).toFixed(2)}) saturate(${(1 + 0.1 * t).toFixed(2)})`;
    default:
      return 'none';
  }
};

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
};

const drawSunglasses = (ctx, cx, cy, faceW, faceH) => {
  const lensW = faceW * 0.28;
  const lensH = faceH * 0.14;
  const bridgeW = faceW * 0.08;
  const eyeY = cy - faceH * 0.08;
  const leftX = cx - bridgeW / 2 - lensW;
  const rightX = cx + bridgeW / 2;

  ctx.save();
  // Frame shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  drawRoundedRect(ctx, leftX + 2, eyeY + 4, lensW, lensH, lensH * 0.36);
  ctx.fill();
  drawRoundedRect(ctx, rightX + 2, eyeY + 4, lensW, lensH, lensH * 0.36);
  ctx.fill();

  // Lenses
  const grad = ctx.createLinearGradient(0, eyeY, 0, eyeY + lensH);
  grad.addColorStop(0, 'rgba(20, 20, 32, 0.94)');
  grad.addColorStop(1, 'rgba(55, 25, 85, 0.88)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#111118';
  ctx.lineWidth = Math.max(2, faceW * 0.018);

  drawRoundedRect(ctx, leftX, eyeY, lensW, lensH, lensH * 0.36);
  ctx.fill();
  ctx.stroke();

  drawRoundedRect(ctx, rightX, eyeY, lensW, lensH, lensH * 0.36);
  ctx.fill();
  ctx.stroke();

  // Bridge & arms
  ctx.beginPath();
  ctx.moveTo(leftX + lensW, eyeY + lensH * 0.25);
  ctx.lineTo(rightX, eyeY + lensH * 0.25);
  ctx.moveTo(leftX, eyeY + lensH * 0.28);
  ctx.lineTo(leftX - lensW * 0.32, eyeY + lensH * 0.18);
  ctx.moveTo(rightX + lensW, eyeY + lensH * 0.28);
  ctx.lineTo(rightX + lensW * 1.32, eyeY + lensH * 0.18);
  ctx.stroke();

  // Lens glare
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(leftX + lensW * 0.18, eyeY + lensH * 0.18);
  ctx.lineTo(leftX + lensW * 0.42, eyeY + lensH * 0.18);
  ctx.lineTo(leftX + lensW * 0.22, eyeY + lensH * 0.82);
  ctx.lineTo(leftX + lensW * 0.08, eyeY + lensH * 0.82);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(rightX + lensW * 0.18, eyeY + lensH * 0.18);
  ctx.lineTo(rightX + lensW * 0.42, eyeY + lensH * 0.18);
  ctx.lineTo(rightX + lensW * 0.22, eyeY + lensH * 0.82);
  ctx.lineTo(rightX + lensW * 0.08, eyeY + lensH * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const drawNeonVisor = (ctx, cx, cy, faceW, faceH) => {
  const visorW = faceW * 0.7;
  const visorH = faceH * 0.17;
  const x = cx - visorW / 2;
  const y = cy - faceH * 0.1;

  ctx.save();
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = Math.max(10, faceW * 0.06);
  const grad = ctx.createLinearGradient(x, y, x + visorW, y + visorH);
  grad.addColorStop(0, 'rgba(139, 92, 246, 0.82)');
  grad.addColorStop(0.5, 'rgba(236, 72, 153, 0.72)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.8)');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = Math.max(2, faceW * 0.015);

  drawRoundedRect(ctx, x, y, visorW, visorH, visorH * 0.42);
  ctx.fill();
  ctx.stroke();

  // Horizontal sci-fi highlight line
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.5, faceW * 0.008);
  ctx.beginPath();
  ctx.moveTo(x + visorW * 0.1, y + visorH * 0.35);
  ctx.lineTo(x + visorW * 0.9, y + visorH * 0.35);
  ctx.stroke();
  ctx.restore();
};

const drawCatFilter = (ctx, cx, cy, faceW, faceH) => {
  const earW = faceW * 0.22;
  const earH = faceH * 0.24;
  const topY = cy - faceH * 0.52;

  ctx.save();
  // Left & Right Cat Ears
  for (const dir of [-1, 1]) {
    const baseCenter = cx + dir * faceW * 0.26;
    ctx.beginPath();
    ctx.moveTo(baseCenter - earW * 0.55, topY + earH * 0.75);
    ctx.lineTo(baseCenter + dir * earW * 0.15, topY - earH * 0.18);
    ctx.lineTo(baseCenter + earW * 0.55, topY + earH * 0.75);
    ctx.closePath();
    ctx.fillStyle = '#2e1065';
    ctx.fill();
    ctx.lineWidth = Math.max(2, faceW * 0.014);
    ctx.strokeStyle = '#e9d5ff';
    ctx.stroke();

    // Inner pink ear
    ctx.beginPath();
    ctx.moveTo(baseCenter - earW * 0.28, topY + earH * 0.65);
    ctx.lineTo(baseCenter + dir * earW * 0.1, topY + earH * 0.08);
    ctx.lineTo(baseCenter + earW * 0.28, topY + earH * 0.65);
    ctx.closePath();
    ctx.fillStyle = 'rgba(244, 114, 182, 0.85)';
    ctx.fill();
  }

  // Cute Nose
  const noseY = cy + faceH * 0.08;
  ctx.beginPath();
  ctx.moveTo(cx, noseY + faceH * 0.035);
  ctx.quadraticCurveTo(cx - faceW * 0.04, noseY - faceH * 0.015, cx, noseY - faceH * 0.01);
  ctx.quadraticCurveTo(cx + faceW * 0.04, noseY - faceH * 0.015, cx, noseY + faceH * 0.035);
  ctx.fillStyle = '#f472b6';
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = Math.max(1.5, faceW * 0.008);
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    const startX = cx + dir * faceW * 0.12;
    for (const dy of [-0.025, 0.015, 0.055]) {
      ctx.beginPath();
      ctx.moveTo(startX, noseY + dy * faceH);
      ctx.lineTo(startX + dir * faceW * 0.22, noseY + (dy * 1.45 - 0.01) * faceH);
      ctx.stroke();
    }
  }
  ctx.restore();
};

const drawHeart = (ctx, x, y, size, color) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.3);
  ctx.bezierCurveTo(-size * 0.6, -size * 0.25, -size * 0.9, size * 0.35, 0, size);
  ctx.bezierCurveTo(size * 0.9, size * 0.35, size * 0.6, -size * 0.25, 0, size * 0.3);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
};

const drawHeartsCrown = (ctx, cx, cy, faceW, faceH, timeMs) => {
  const crownY = cy - faceH * 0.52;
  const bob = Math.sin(timeMs / 420) * (faceH * 0.02);
  const offsets = [
    { dx: -0.34, dy: 0.1, s: 0.085, color: '#f472b6' },
    { dx: -0.18, dy: -0.02, s: 0.105, color: '#fb7185' },
    { dx: 0, dy: -0.08, s: 0.125, color: '#c084fc' },
    { dx: 0.18, dy: -0.02, s: 0.105, color: '#fb7185' },
    { dx: 0.34, dy: 0.1, s: 0.085, color: '#f472b6' },
  ];

  ctx.save();
  ctx.shadowColor = 'rgba(236, 72, 153, 0.7)';
  ctx.shadowBlur = 10;
  offsets.forEach((h, idx) => {
    const wave = Math.sin(timeMs / 350 + idx * 0.9) * (faceH * 0.015);
    drawHeart(ctx, cx + h.dx * faceW, crownY + h.dy * faceH + bob + wave, h.s * faceW, h.color);
  });
  ctx.restore();
};

export const createVideoFilterProcessor = (sourceStream) => {
  const videoTrack = sourceStream?.getVideoTracks?.()[0];
  if (!videoTrack || typeof document === 'undefined') {
    return null;
  }

  const videoEl = document.createElement('video');
  videoEl.muted = true;
  videoEl.playsInline = true;
  videoEl.autoplay = true;
  videoEl.srcObject = new MediaStream([videoTrack]);
  videoEl.play().catch(() => {});

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });

  let currentFilter = 'none';
  let currentIntensity = 0.8;
  let running = true;
  let rafId = null;
  let faceBox = null;
  let lastFaceDetectAt = 0;

  // Use native FaceDetector API when browser supports it (Chrome/Edge desktop/Android)
  const faceDetector =
    typeof window !== 'undefined' && 'FaceDetector' in window
      ? (() => {
          try {
            return new window.FaceDetector({ maxDetectedFaces: 1, fastMode: true });
          } catch {
            return null;
          }
        })()
      : null;

  const renderFrame = (now) => {
    if (!running) return;

    const vw = videoEl.videoWidth || 640;
    const vh = videoEl.videoHeight || 480;
    if (canvas.width !== vw || canvas.height !== vh) {
      // Keep canvas reasonable size for smooth 30fps encoding
      const scale = vw > 960 ? 960 / vw : 1;
      canvas.width = Math.round(vw * scale);
      canvas.height = Math.round(vh * scale);
    }

    const w = canvas.width;
    const h = canvas.height;

    if (videoEl.readyState >= 2) {
      ctx.save();
      ctx.filter = getCanvasFilterCss(currentFilter, currentIntensity);
      ctx.drawImage(videoEl, 0, 0, w, h);
      ctx.restore();

      // Beauty soft bloom pass
      if (currentFilter === 'beauty') {
        ctx.save();
        ctx.globalAlpha = 0.16 * currentIntensity;
        ctx.filter = 'blur(6px) brightness(1.08)';
        ctx.drawImage(videoEl, 0, 0, w, h);
        ctx.restore();
      }

      // Soft light warm glow overlay
      if (currentFilter === 'softlight') {
        const rg = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.08, w * 0.5, h * 0.5, w * 0.65);
        rg.addColorStop(0, `rgba(255, 236, 210, ${(0.22 * currentIntensity).toFixed(2)})`);
        rg.addColorStop(1, `rgba(255, 200, 170, ${(0.04 * currentIntensity).toFixed(2)})`);
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      }

      // Golden Hour wash
      if (currentFilter === 'golden') {
        const gg = ctx.createLinearGradient(0, 0, w, h);
        gg.addColorStop(0, `rgba(251, 146, 60, ${(0.2 * currentIntensity).toFixed(2)})`);
        gg.addColorStop(1, `rgba(168, 85, 247, ${(0.12 * currentIntensity).toFixed(2)})`);
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, w, h);
      }

      // Cinova Cinema Moody tint + vignette
      if (currentFilter === 'cinova') {
        const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.72);
        vg.addColorStop(0, 'rgba(139, 92, 246, 0.06)');
        vg.addColorStop(1, `rgba(20, 5, 42, ${(0.52 * currentIntensity).toFixed(2)})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, w, h);
      }

      // Fun overlays
      if (['glasses', 'cat', 'hearts', 'neon'].includes(currentFilter)) {
        if (faceDetector && now - lastFaceDetectAt > 120) {
          lastFaceDetectAt = now;
          faceDetector
            .detect(canvas)
            .then((faces) => {
              if (faces && faces.length > 0 && faces[0].boundingBox) {
                const b = faces[0].boundingBox;
                faceBox = {
                  cx: b.x + b.width / 2,
                  cy: b.y + b.height / 2,
                  w: b.width,
                  h: b.height,
                };
              }
            })
            .catch(() => {});
        }

        // Fallback smoothly centers overlay on the upper-middle portrait region
        const cx = faceBox?.cx ?? w * 0.5;
        const cy = faceBox?.cy ?? h * 0.46;
        const faceW = faceBox?.w ?? Math.min(w, h) * 0.52;
        const faceH = faceBox?.h ?? Math.min(w, h) * 0.6;

        if (currentFilter === 'glasses') {
          drawSunglasses(ctx, cx, cy, faceW, faceH);
        } else if (currentFilter === 'neon') {
          drawNeonVisor(ctx, cx, cy, faceW, faceH);
        } else if (currentFilter === 'cat') {
          drawCatFilter(ctx, cx, cy, faceW, faceH);
        } else if (currentFilter === 'hearts') {
          drawHeartsCrown(ctx, cx, cy, faceW, faceH, now);
        }
      }
    }

    rafId = requestAnimationFrame(renderFrame);
  };

  rafId = requestAnimationFrame(renderFrame);
  const outputStream = canvas.captureStream ? canvas.captureStream(30) : null;
  const outputTrack = outputStream?.getVideoTracks?.()[0] || null;

  return {
    outputTrack,
    setFilter: (filterId, intensity = currentIntensity) => {
      currentFilter = filterId || 'none';
      currentIntensity = Math.max(0.15, Math.min(1, Number(intensity) || 0.8));
      if (!['glasses', 'cat', 'hearts', 'neon'].includes(currentFilter)) {
        faceBox = null;
      }
    },
    destroy: () => {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      try {
        outputTrack?.stop();
      } catch {
        // ignore
      }
      videoEl.srcObject = null;
    },
  };
};
