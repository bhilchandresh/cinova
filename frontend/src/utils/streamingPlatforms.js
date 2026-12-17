export const STREAMING_PLATFORMS = [
  {
    id: 'youtube',
    name: 'YouTube',
    tagline: 'Plays Inside Room',
    officialUrl: 'https://www.youtube.com',
    placeholder: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    embedSupported: true,
    syncBadge: 'Plays Inside Room · Live Sync',
    limitationMessage:
      'Plays right inside your CINOVA room with synchronized play, pause, seek, and ±10s skip for everyone (when the video creator allows embedding).',
    domains: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'],
    accentRing: 'hover:border-red-500/60 hover:shadow-[0_0_30px_-8px_rgba(239,68,68,0.55)]',
    selectedRing:
      'border-red-500/80 bg-red-950/25 shadow-[0_0_32px_-6px_rgba(239,68,68,0.6)]',
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  },
  {
    id: 'jiohotstar',
    name: 'JioHotstar',
    tagline: 'Opens Official App/Site',
    officialUrl: 'https://www.hotstar.com',
    placeholder: 'https://www.hotstar.com/in/movies/...',
    embedSupported: false,
    syncBadge: 'Opens Official Site',
    limitationMessage:
      'Due to copyright protection, JioHotstar cannot play inside external rooms. Share the movie or match link here so everyone can open it together in one click.',
    domains: ['hotstar.com', 'jiohotstar.com', 'jiocinema.com'],
    accentRing: 'hover:border-fuchsia-400/60 hover:shadow-[0_0_30px_-8px_rgba(217,70,239,0.55)]',
    selectedRing:
      'border-fuchsia-400/80 bg-fuchsia-950/25 shadow-[0_0_32px_-6px_rgba(217,70,239,0.55)]',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  {
    id: 'primevideo',
    name: 'Amazon Prime Video',
    tagline: 'Opens Official App/Site',
    officialUrl: 'https://www.primevideo.com',
    placeholder: 'https://www.primevideo.com/detail/...',
    embedSupported: false,
    syncBadge: 'Opens Official Site',
    limitationMessage:
      'Due to copyright protection, Amazon Prime Video cannot play inside external rooms. Share the title link here so everyone in the room can launch it directly.',
    domains: ['primevideo.com', 'amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazon.co.jp'],
    accentRing: 'hover:border-sky-400/60 hover:shadow-[0_0_30px_-8px_rgba(0,168,225,0.6)]',
    selectedRing:
      'border-sky-400/80 bg-sky-950/30 shadow-[0_0_32px_-6px_rgba(0,168,225,0.6)]',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  {
    id: 'disneyplus',
    name: 'Disney+',
    tagline: 'Opens Official App/Site',
    officialUrl: 'https://www.disneyplus.com',
    placeholder: 'https://www.disneyplus.com/movies/...',
    embedSupported: false,
    syncBadge: 'Opens Official Site',
    limitationMessage:
      'Due to copyright protection, Disney+ cannot play inside external rooms. Share the link here so everyone in the room can open it on Disney+.',
    domains: ['disneyplus.com'],
    accentRing: 'hover:border-blue-400/60 hover:shadow-[0_0_30px_-8px_rgba(59,130,246,0.6)]',
    selectedRing:
      'border-blue-400/80 bg-blue-950/30 shadow-[0_0_32px_-6px_rgba(59,130,246,0.6)]',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  {
    id: 'sonyliv',
    name: 'Sony LIV',
    tagline: 'Opens Official App/Site',
    officialUrl: 'https://www.sonyliv.com',
    placeholder: 'https://www.sonyliv.com/shows/...',
    embedSupported: false,
    syncBadge: 'Opens Official Site',
    limitationMessage:
      'Sony LIV does not allow external embedded playback. Share the show or match link here so everyone in the room can open it together.',
    domains: ['sonyliv.com'],
    accentRing: 'hover:border-orange-400/60 hover:shadow-[0_0_30px_-8px_rgba(249,115,22,0.55)]',
    selectedRing:
      'border-orange-400/80 bg-orange-950/25 shadow-[0_0_32px_-6px_rgba(249,115,22,0.55)]',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  {
    id: 'zee5',
    name: 'ZEE5',
    tagline: 'Opens Official App/Site',
    officialUrl: 'https://www.zee5.com',
    placeholder: 'https://www.zee5.com/movies/details/...',
    embedSupported: false,
    syncBadge: 'Opens Official Site',
    limitationMessage:
      'Due to copyright protection, ZEE5 cannot play inside external rooms. Share the link here so everyone in the room can open it directly on ZEE5.',
    domains: ['zee5.com'],
    accentRing: 'hover:border-purple-400/60 hover:shadow-[0_0_30px_-8px_rgba(168,85,247,0.6)]',
    selectedRing:
      'border-purple-400/80 bg-purple-950/25 shadow-[0_0_32px_-6px_rgba(168,85,247,0.6)]',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
];

export const PLATFORM_BY_ID = Object.fromEntries(
  STREAMING_PLATFORMS.map((p) => [p.id, p])
);

const hostMatchesDomain = (hostname, domain) =>
  hostname === domain || hostname.endsWith(`.${domain}`);

export const extractYouTubeVideoId = (urlObj) => {
  const host = urlObj.hostname.toLowerCase();
  const pathParts = urlObj.pathname.split('/').filter(Boolean);

  if (hostMatchesDomain(host, 'youtu.be')) {
    const id = pathParts[0] || '';
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  }

  if (hostMatchesDomain(host, 'youtube.com') || hostMatchesDomain(host, 'youtube-nocookie.com')) {
    const vParam = urlObj.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
      return vParam;
    }

    if (
      pathParts.length >= 2 &&
      ['embed', 'shorts', 'live', 'v'].includes(pathParts[0]) &&
      /^[a-zA-Z0-9_-]{11}$/.test(pathParts[1])
    ) {
      return pathParts[1];
    }
  }

  return null;
};

export const normalizePlatformInput = (rawUrl) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
};

export const detectPlatformFromUrl = (rawUrl) => {
  const trimmed = normalizePlatformInput(rawUrl);
  if (!trimmed) return null;

  let urlObj;
  try {
    urlObj = new URL(trimmed);
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(urlObj.protocol)) return null;
  const host = urlObj.hostname.toLowerCase();

  for (const platform of STREAMING_PLATFORMS) {
    if (platform.domains.some((d) => hostMatchesDomain(host, d))) {
      if (platform.id === 'primevideo' && host.includes('amazon.')) {
        const lowerPath = urlObj.pathname.toLowerCase();
        const isPrimePath =
          lowerPath.includes('/gp/video') ||
          lowerPath.includes('/dp/') ||
          lowerPath.includes('/video') ||
          lowerPath.includes('prime');
        if (!isPrimePath) return null;
      }
      return platform;
    }
  }

  return null;
};

export const validatePlatformUrl = (rawUrl, selectedPlatformId = null) => {
  const trimmed = normalizePlatformInput(rawUrl);
  if (!trimmed) {
    return { valid: false, error: 'Please paste a movie or video URL first.' };
  }

  let urlObj;
  try {
    urlObj = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Please enter a valid URL starting with https://',
    };
  }

  if (!['http:', 'https:'].includes(urlObj.protocol)) {
    return { valid: false, error: 'Only http:// or https:// links are allowed.' };
  }

  const detected = detectPlatformFromUrl(trimmed);
  if (!detected) {
    return {
      valid: false,
      error:
        'Unrecognized platform link. Supported platforms: YouTube, JioHotstar, Amazon Prime Video, Disney+, Sony LIV, ZEE5.',
    };
  }

  if (selectedPlatformId && PLATFORM_BY_ID[selectedPlatformId] && detected.id !== selectedPlatformId) {
    const selected = PLATFORM_BY_ID[selectedPlatformId];
    return {
      valid: false,
      detectedPlatform: detected,
      error: `This URL belongs to ${detected.name}, not ${selected.name}. Select ${detected.name} or paste a ${selected.name} link.`,
    };
  }

  let externalVideoId = null;
  if (detected.id === 'youtube') {
    externalVideoId = extractYouTubeVideoId(urlObj);
    if (!externalVideoId) {
      return {
        valid: false,
        detectedPlatform: detected,
        error:
          'Please paste a specific YouTube video, Shorts, or live link (e.g., https://www.youtube.com/watch?v=...).',
      };
    }
  }

  return {
    valid: true,
    platform: detected,
    normalizedUrl: urlObj.toString(),
    externalVideoId,
  };
};
