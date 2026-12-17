export const STREAMING_PLATFORMS = {
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    officialUrl: 'https://www.youtube.com',
    embedSupported: true,
    domains: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'],
  },
  jiohotstar: {
    id: 'jiohotstar',
    name: 'JioHotstar',
    officialUrl: 'https://www.hotstar.com',
    embedSupported: false,
    domains: ['hotstar.com', 'jiohotstar.com', 'jiocinema.com'],
  },
  primevideo: {
    id: 'primevideo',
    name: 'Amazon Prime Video',
    officialUrl: 'https://www.primevideo.com',
    embedSupported: false,
    domains: ['primevideo.com', 'amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazon.co.jp'],
  },
  disneyplus: {
    id: 'disneyplus',
    name: 'Disney+',
    officialUrl: 'https://www.disneyplus.com',
    embedSupported: false,
    domains: ['disneyplus.com'],
  },
  sonyliv: {
    id: 'sonyliv',
    name: 'Sony LIV',
    officialUrl: 'https://www.sonyliv.com',
    embedSupported: false,
    domains: ['sonyliv.com'],
  },
  zee5: {
    id: 'zee5',
    name: 'ZEE5',
    officialUrl: 'https://www.zee5.com',
    embedSupported: false,
    domains: ['zee5.com'],
  },
};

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

export const detectPlatformFromUrl = (urlObj) => {
  const host = urlObj.hostname.toLowerCase();

  for (const platform of Object.values(STREAMING_PLATFORMS)) {
    if (platform.domains.some((d) => hostMatchesDomain(host, d))) {
      if (platform.id === 'primevideo' && host.includes('amazon.')) {
        const lowerPath = urlObj.pathname.toLowerCase();
        const isPrimePath =
          lowerPath.includes('/gp/video') ||
          lowerPath.includes('/dp/') ||
          lowerPath.includes('/video') ||
          lowerPath.includes('prime');
        if (!isPrimePath) {
          return null;
        }
      }
      return platform;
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

export const parseAndValidatePlatformUrl = (rawUrl, expectedPlatformId = null) => {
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
      error: 'Invalid URL format. Include https:// (e.g., https://www.youtube.com/watch?v=...)',
    };
  }

  if (!['http:', 'https:'].includes(urlObj.protocol)) {
    return { valid: false, error: 'Only http:// or https:// streaming links are supported.' };
  }

  const detectedPlatform = detectPlatformFromUrl(urlObj);
  if (!detectedPlatform) {
    return {
      valid: false,
      error:
        'This domain does not match YouTube, JioHotstar, Amazon Prime Video, Disney+, Sony LIV, or ZEE5.',
    };
  }

  if (
    expectedPlatformId &&
    STREAMING_PLATFORMS[expectedPlatformId] &&
    detectedPlatform.id !== expectedPlatformId
  ) {
    const expected = STREAMING_PLATFORMS[expectedPlatformId];
    return {
      valid: false,
      detectedPlatform,
      error: `That link belongs to ${detectedPlatform.name}, not ${expected.name}. Switch to ${detectedPlatform.name} or paste a valid ${expected.name} link.`,
    };
  }

  let externalVideoId = null;
  if (detectedPlatform.id === 'youtube') {
    externalVideoId = extractYouTubeVideoId(urlObj);
    if (!externalVideoId) {
      return {
        valid: false,
        detectedPlatform,
        error:
          'Please paste a specific YouTube video, Shorts, or live link (e.g., https://www.youtube.com/watch?v=dQw4w9WgXcQ).',
      };
    }
  }

  return {
    valid: true,
    platform: detectedPlatform,
    normalizedUrl: urlObj.toString(),
    externalVideoId,
  };
};
