// Detects whether the app is running on a mobile device (phone or tablet)
// or on a desktop machine ("windows" variant). Evaluated once per page load.

const MOBILE_USER_AGENT =
  /android|iphone|ipod|ipad|windows phone|iemobile|blackberry|opera mini|opera mobi|mobile|silk/i;

const detectMobileDevice = () => {
  const userAgent = navigator.userAgent || '';
  const touchCapable = (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
  // iPads with desktop-mode user agents report themselves as Macintosh with touch support
  const iPadLike = /Macintosh/i.test(userAgent) && touchCapable;
  const smallTouchScreen = touchCapable && Math.min(window.innerWidth, window.innerHeight) < 600;
  return MOBILE_USER_AGENT.test(userAgent) || iPadLike || smallTouchScreen;
};

export const isMobileDevice = detectMobileDevice();

export const getPlatformSuffix = () => (isMobileDevice ? 'mobile' : 'windows');
