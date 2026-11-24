import { PALETTES as definitions, resolvePaletteKey, mixColors, alphaColor } from './palettes';

const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

const serverPalette = (server) => ({
  primary: {
    main: validatedColor(server?.attributes?.colorPrimary) || definitions.teal.primary.main,
    light: definitions.teal.primary.light,
    dark: definitions.teal.primary.dark,
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: validatedColor(server?.attributes?.colorSecondary) || definitions.teal.secondary.main,
    light: definitions.teal.secondary.light,
    dark: definitions.teal.secondary.dark,
    contrastText: '#FFFFFF',
  },
});

/*
 * رنگ‌های پس‌زمینه، متن، جداکننده‌ها و حالت‌های تعاملی از رنگ پالت انتخابی
 * هر کاربر و حالت روشن/تیره او مشتق می‌شوند تا کل رابط کاربری (پس‌زمینه،
 * متن، آیکن‌ها، دکمه‌ها و سایدبارها) با تم انتخابی هماهنگ باشد (requirement #4).
 */
export default (server, paletteKey, mode = 'light') => {
  const key = resolvePaletteKey(server, paletteKey);
  const colors = key === 'server' ? serverPalette(server) : definitions[key] || definitions.teal;
  const dark = mode === 'dark';
  const { primary, secondary } = colors;

  const glassBase = dark ? mixColors('#0F172A', primary.dark, 0.24) : '#FFFFFF';

  return {
    mode: dark ? 'dark' : 'light',
    primary,
    secondary,
    success: {
      main: dark ? '#22C55E' : '#16A34A',
      light: '#4ADE80',
      dark: '#15803D',
    },
    warning: {
      main: dark ? '#F59E0B' : '#D97706',
      light: '#FBBF24',
      dark: '#B45309',
    },
    error: {
      main: dark ? '#EF4444' : '#DC2626',
      light: '#F87171',
      dark: '#B91C1C',
    },
    info: {
      main: dark ? '#38BDF8' : '#0284C7',
      light: '#38BDF8',
      dark: '#0369A1',
    },
    neutral: {
      main: dark ? mixColors('#94A3B8', secondary.light, 0.2) : '#64748B',
    },
    geometry: {
      main: '#3BB2D0',
    },
    alwaysDark: {
      main: '#0F172A',
    },
    background: {
      default: dark
        ? mixColors('#0B1220', primary.dark, 0.24)
        : mixColors('#EEF2F8', primary.light, 0.12),
      paper: dark
        ? alphaColor(mixColors('#101828', primary.dark, 0.22), 0.62)
        : 'rgba(255, 255, 255, 0.62)',
    },
    // رنگ پایه پنل‌های شیشه‌ای (کاغذها، سایدبارها، منوها و ...) برای استفاده در components.js
    glass: {
      base: glassBase,
      hairline: dark ? 'rgba(255, 255, 255, 0.12)' : alphaColor('#FFFFFF', 0.65),
      shadow: dark ? '0 8px 32px rgba(0, 0, 0, 0.35)' : '0 8px 32px rgba(15, 23, 42, 0.08)',
      shadowLarge: dark ? '0 24px 60px rgba(0, 0, 0, 0.5)' : '0 24px 60px rgba(15, 23, 42, 0.16)',
    },
    divider: dark
      ? alphaColor(mixColors('#94A3B8', secondary.light, 0.25), 0.22)
      : alphaColor(mixColors('#64748B', primary.dark, 0.35), 0.28),
    text: {
      primary: dark
        ? mixColors('#F1F5F9', primary.light, 0.12)
        : mixColors('#0F172A', primary.dark, 0.22),
      secondary: dark
        ? mixColors('#CBD5E1', primary.light, 0.18)
        : mixColors('#475569', primary.dark, 0.18),
      disabled: dark ? '#64748B' : '#94A3B8',
    },
    action: {
      hover: dark ? alphaColor(primary.light, 0.12) : 'rgba(255, 255, 255, 0.5)',
      selected: dark ? alphaColor(primary.main, 0.28) : alphaColor(primary.main, 0.08),
    },
  };
};
