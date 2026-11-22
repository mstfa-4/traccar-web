// Modern light-theme palettes. Each palette provides primary/secondary colors
// plus shared semantic colors. The default palette is teal.

export const paletteChangeEvent = 'traccar-palette-change';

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
};

export const defaultPaletteKey = 'teal';

export const paletteKeys = Object.keys(PALETTES);

const validatedColor = (color) => (/^#([0-9A-Fa-f]{3}){1,2}$/.test(color) ? color : null);

export const resolvePaletteKey = (server, paletteKey) => {
  const key = paletteKey || localStorage.getItem('palette') || '';
  if (key === 'server' || (!key && validatedColor(server?.attributes?.colorPrimary))) {
    return 'server';
  }
  return PALETTES[key] ? key : defaultPaletteKey;
};
