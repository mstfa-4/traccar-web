// Server-side loading screen configuration (see ServerResource in the backend:
// GET api/server/loading). The admin uploads platform animations through
// Settings / Server; the login splash plays them before the form is revealed.
//
// The response shape is:
// {
//   windows: { name: 'loading-windows-<timestamp>.gif', url: 'api/server/file/...' } | null,
//   mobile:  { name: 'loading-mobile-<timestamp>.gif',  url: 'api/server/file/...' } | null,
//   duration: 4500 // milliseconds, configurable by the admin
// }

const DEFAULT_DURATION = 4500;

// Keeps the info across the splash fetch and the settings page within one
// session, so the login page never waits for a second request.
let cachedInfo = null;

export const isVideoFile = (name) => /\.(mp4|webm)$/i.test(String(name || ''));

export const getLoadingDuration = (info) => {
  const duration = Number(info?.duration);
  // Sensible bounds: at least 0.5 s so the splash is visible, at most 60 s.
  if (Number.isFinite(duration) && duration >= 500 && duration <= 60000) {
    return duration;
  }
  return DEFAULT_DURATION;
};

export const getLoadingAnimation = (info, platform) => {
  const file = info?.[platform];
  if (file?.url) {
    return { url: file.url, name: file.name, video: isVideoFile(file.name) };
  }
  return null;
};

export const fetchLoadingInfo = async (force = false) => {
  if (!force && cachedInfo) {
    return cachedInfo;
  }
  try {
    // The endpoint is public (@PermitAll) because the splash runs before login.
    const response = await fetch('api/server/loading', { cache: 'no-cache' });
    if (response.ok) {
      cachedInfo = await response.json();
    } else {
      cachedInfo = null;
    }
  } catch {
    cachedInfo = null;
  }
  return cachedInfo;
};

// The backend streams media files with long-lived Cache-Control headers and
// timestamped names, so the browser caches each uploaded animation and any
// new upload automatically busts the cache through its new URL.
export const preloadLoadingAnimation = (animation) => {
  if (!animation?.url) {
    return;
  }
  if (animation.video) {
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    video.src = animation.url;
  } else {
    const image = new Image();
    image.src = animation.url;
  }
};
