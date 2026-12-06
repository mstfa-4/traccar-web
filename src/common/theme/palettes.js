// Modern light-theme palettes. Each palette provides primary/secondary colors
// plus shared semantic colors. The default palette is teal.
// Palette and theme mode are stored per user in user attributes (requirement #3)
// with a localStorage fallback, and drive every surface of the UI
// (background, text, icons, buttons, sidebars) through the MUI theme
// (requirement #4).

export const paletteChangeEvent = 'traccar-palette-change';
export const themeChangeEvent = 'traccar-theme-change';

export const PALETTES = {
  teal: {
    label: 'فیروزه‌ای',
    primary: { main: '#0F766E', light: '#14B8A6', dark: '#115E59', contrastText: '#FFFFFF' },
    secondary: { main: '#0891B2', light: '#22D3EE', dark: '#0E7490', contrastText: '#FFFFFF' },
  },
  indigo: {
    label: 'نیلی',
    primary: { main: '#4F46E5', light: '#818CF8', dark: '#3730A3', contrastText: '#FFFFFF' },
    secondary: { main: '#0EA5E9', light: '#38BDF8', dark: '#0284C7', contrastText: '#FFFFFF' },
  },
  blue: {
    label: 'آبی',
    primary: { main: '#1D4ED8', light: '#3B82F6', dark: '#1E3A8A', contrastText: '#FFFFFF' },
    secondary: { main: '#0891B2', light: '#22D3EE', dark: '#0E7490', contrastText: '#FFFFFF' },
  },
  emerald: {
    label: 'سبز',
    primary: { main: '#047857', light: '#10B981', dark: '#065F46', contrastText: '#FFFFFF' },
    secondary: { main: '#0D9488', light: '#2DD4BF', dark: '#0F766E', contrastText: '#FFFFFF' },
  },
  violet: {
    label: 'بنفش',
    primary: { main: '#6D28D9', light: '#A78BFA', dark: '#5B21B6', contrastText: '#FFFFFF' },
    secondary: { main: '#C026D3', light: '#E879F9', dark: '#A21CAF', contrastText: '#FFFFFF' },
  },
  rose: {
    label: 'سرخابی',
    primary: { main: '#BE123C', light: '#FB7185', dark: '#9F1239', contrastText: '#FFFFFF' },
    secondary: { main: '#DB2777', light: '#F472B6', dark: '#BE185D', contrastText: '#FFFFFF' },
  },
  orange: {
    label: 'نارنجی',
    primary: { main: '#C2410C', light: '#FB923C', dark: '#9A3412', contrastText: '#FFFFFF' },
    secondary: { main: '#D97706', light: '#FBBF24', dark: '#B45309', contrastText: '#FFFFFF' },
  },
  slate: {
    label: 'ذغالی',
    primary: { main: '#334155', light: '#64748B', dark: '#1E293B', contrastText: '#FFFFFF' },
    secondary: { main: '#0EA5E9', light: '#38BDF8', dark: '#0284C7', contrastText: '#FFFFFF' },
  },
  cyan: {
    label: 'فیروزه‌ای روشن',
    primary: { main: '#0E7490', light: '#22D3EE', dark: '#164E63', contrastText: '#FFFFFF' },
    secondary: { main: '#2563EB', light: '#60A5FA', dark: '#1D4ED8', contrastText: '#FFFFFF' },
  },
  amber: {
    label: 'کهربایی',
    primary: { main: '#B45309', light: '#FBBF24', dark: '#78350F', contrastText: '#FFFFFF' },
    secondary: { main: '#0F766E', light: '#2DD4BF', dark: '#115E59', contrastText: '#FFFFFF' },
  },
  forest: {
    label: 'جنگلی',
    primary: { main: '#166534', light: '#4ADE80', dark: '#14532D', contrastText: '#FFFFFF' },
    secondary: { main: '#0F766E', light: '#2DD4BF', dark: '#134E4A', contrastText: '#FFFFFF' },
  },
  fuchsia: {
    label: 'فوشیا',
    primary: { main: '#A21CAF', light: '#E879F9', dark: '#701A75', contrastText: '#FFFFFF' },
    secondary: { main: '#4338CA', light: '#818CF8', dark: '#312E81', contrastText: '#FFFFFF' },
  },
};

export const defaultPaletteKey = 'teal';

export const paletteKeys = Object.keys(PALETTES);

export const themeModes = ['light', 'dark'];

const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

export const resolvePaletteKey = (server, paletteKey) => {
  const key = paletteKey || localStorage.getItem('palette') || '';
  if (key === 'server' || (!key && validatedColor(server?.attributes?.colorPrimary))) {
    return 'server';
  }
  return PALETTES[key] ? key : defaultPaletteKey;
};

/* ------------------------------------------------------------------ */
/* Small color helpers shared with the palette builder                  */
/* ------------------------------------------------------------------ */

export const hexToRgb = (hex) => {
  let value = hex.replace('#', '');
  if (value.length === 3) {
    value = value
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const number = parseInt(value, 16);
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255,
  };
};

export const mixColors = (base, blend, ratio) => {
  const a = hexToRgb(base);
  const b = hexToRgb(blend);
  const channel = (x, y) => Math.round(x + (y - x) * ratio);
  const toHex = (v) => v.toString(16).padStart(2, '0');
  return `#${toHex(channel(a.r, b.r))}${toHex(channel(a.g, b.g))}${toHex(channel(a.b, b.b))}`;
};

export const alphaColor = (hex, alpha) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/* ------------------------------------------------------------------ */
/* Per-user preference persistence (user meta)                          */
/* ------------------------------------------------------------------ */

export const getStoredThemeMode = () => {
  const stored = localStorage.getItem('themeMode');
  return stored === 'dark' ? 'dark' : 'light';
};

export const storePaletteLocally = (key) => {
  localStorage.setItem('palette', key);
  window.dispatchEvent(new Event(paletteChangeEvent));
};

export const storeThemeModeLocally = (mode) => {
  localStorage.setItem('themeMode', mode === 'dark' ? 'dark' : 'light');
  window.dispatchEvent(new Event(themeChangeEvent));
};

/* ------------------------------------------------------------------ */
/* Page background derived from the selected palette and theme mode     */
/* (applied to <body> so the whole page follows the user's theme)       */
/* ------------------------------------------------------------------ */

export const bodyBackground = (resolvedKey, mode, activePalette) => {
  const colors =
    activePalette?.primary && activePalette?.secondary
      ? activePalette
      : resolvedKey === 'server'
        ? PALETTES[defaultPaletteKey]
        : PALETTES[resolvedKey] || PALETTES[defaultPaletteKey];
  const { primary, secondary } = colors;
  if (mode === 'dark') {
    const base = mixColors('#0B1220', primary.dark, 0.24);
    const baseEnd = mixColors('#0D1526', primary.dark, 0.16);
    return {
      color: base,
      image: [
        `radial-gradient(1100px 720px at 88% -10%, ${alphaColor(secondary.main, 0.2)}, transparent 62%)`,
        `radial-gradient(900px 640px at -12% 24%, ${alphaColor(primary.light, 0.14)}, transparent 64%)`,
        `radial-gradient(980px 700px at 52% 118%, ${alphaColor(primary.main, 0.2)}, transparent 64%)`,
        `linear-gradient(180deg, ${mixColors(base, secondary.dark, 0.06)} 0%, ${baseEnd} 100%)`,
      ].join(', '),
    };
  }
  const base = mixColors('#EEF2F8', primary.light, 0.12);
  const baseEnd = mixColors('#E6EDF7', primary.light, 0.16);
  return {
    color: base,
    image: [
      `radial-gradient(1100px 720px at 88% -10%, ${alphaColor(secondary.light, 0.22)}, transparent 62%)`,
      `radial-gradient(900px 640px at -12% 24%, ${alphaColor(primary.light, 0.16)}, transparent 64%)`,
      `radial-gradient(980px 700px at 52% 118%, ${alphaColor(primary.main, 0.18)}, transparent 64%)`,
      `linear-gradient(180deg, ${mixColors('#F7F9FD', primary.light, 0.1)} 0%, ${baseEnd} 100%)`,
    ].join(', '),
  };
};
