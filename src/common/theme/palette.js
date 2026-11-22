import { PALETTES as definitions, resolvePaletteKey } from './palettes';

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

export default (server, paletteKey) => {
  const key = resolvePaletteKey(server, paletteKey);
  const colors = key === 'server' ? serverPalette(server) : definitions[key] || definitions.teal;
  return {
    mode: 'light',
    primary: colors.primary,
    secondary: colors.secondary,
    success: {
      main: '#16A34A',
      light: '#4ADE80',
      dark: '#15803D',
    },
    warning: {
      main: '#D97706',
      light: '#FBBF24',
      dark: '#B45309',
    },
    error: {
      main: '#DC2626',
      light: '#F87171',
      dark: '#B91C1C',
    },
    info: {
      main: '#0284C7',
      light: '#38BDF8',
      dark: '#0369A1',
    },
    neutral: {
      main: '#64748B',
    },
    geometry: {
      main: '#3BB2D0',
    },
    alwaysDark: {
      main: '#0F172A',
    },
    background: {
      default: '#E9EEF6',
      paper: 'rgba(255, 255, 255, 0.62)',
    },
    divider: 'rgba(148, 163, 184, 0.28)',
    text: {
      primary: '#0F172A',
      secondary: '#475569',
      disabled: '#94A3B8',
    },
    action: {
      hover: 'rgba(255, 255, 255, 0.5)',
      selected: 'rgba(15, 23, 42, 0.06)',
    },
  };
};
