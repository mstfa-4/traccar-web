import { alphaColor, mixColors } from './palettes';

const getAccentText = (hex) => {
  const value = String(hex || '#3b82f6').replace('#', '');
  const normalized = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(normalized.slice(index, index + 2), 16) / 255);
  const linear = [r, g, b].map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2] > 0.179
    ? '#17243a'
    : '#ffffff';
};

export default (colors, mode = 'light') => {
  const dark = mode === 'dark';
  const primary = {
    main: colors.accent_color,
    light: mixColors(colors.accent_color, '#ffffff', dark ? 0.24 : 0.2),
    dark: colors.accent_dark_color,
    contrastText: getAccentText(colors.accent_color),
  };
  const secondary = {
    main: colors.sidebar_icon_color,
    light: mixColors(colors.sidebar_icon_color, '#ffffff', 0.24),
    dark: mixColors(colors.sidebar_icon_color, '#000000', 0.2),
    contrastText: getAccentText(colors.sidebar_icon_color),
  };
  const border = alphaColor(colors.border_color, 0.55);
  const glass = colors.content_background;

  return {
    mode: dark ? 'dark' : 'light',
    primary,
    secondary,
    success: {
      main: dark ? '#4ade80' : '#16a34a',
      light: '#4ade80',
      dark: '#15803d',
    },
    warning: {
      main: dark ? '#fbbf24' : '#f59e0b',
      light: '#fcd34d',
      dark: '#d97706',
    },
    error: {
      main: dark ? '#f87171' : '#dc2626',
      light: '#fca5a5',
      dark: '#b91c1c',
    },
    info: {
      main: dark ? '#38bdf8' : '#0284c7',
      light: '#7dd3fc',
      dark: '#0369a1',
    },
    neutral: { main: colors.text_muted_color },
    geometry: { main: '#3bb2d0' },
    alwaysDark: { main: '#0f172a' },
    background: {
      default: colors.page_background,
      paper: glass,
    },
    text: {
      primary: colors.text_color,
      secondary: colors.text_muted_color,
      disabled: alphaColor(colors.text_muted_color, 0.62),
    },
    divider: colors.border_color,
    glass: {
      base: glass,
      hairline: border,
      shadow: dark ? '0 12px 32px rgba(0,0,0,.32)' : '0 12px 32px rgba(31,51,83,.10)',
      shadowLarge: dark ? '0 24px 60px rgba(0,0,0,.48)' : '0 24px 60px rgba(31,51,83,.15)',
    },
    action: {
      hover: alphaColor(colors.accent_color, dark ? 0.14 : 0.08),
      selected: alphaColor(colors.accent_color, 0.13),
      disabled: alphaColor(colors.text_muted_color, 0.35),
    },
    keyhan: {
      pageBackground: colors.page_background,
      contentBackground: colors.content_background,
      surfaceAlt: colors.surface_alt,
      textColor: colors.text_color,
      mutedColor: colors.text_muted_color,
      borderColor: colors.border_color,
      accentColor: colors.accent_color,
      accentDarkColor: colors.accent_dark_color,
      sidebarBackground: colors.sidebar_background,
      sidebarTextColor: colors.sidebar_text_color,
      sidebarIconColor: colors.sidebar_icon_color,
      headerBackground: colors.header_background,
      headerTextColor: colors.header_text_color,
      headerIconColor: colors.header_icon_color,
      headerIconBackground: colors.header_icon_background,
      dropdownBackground: colors.dropdown_background,
      dropdownTextColor: colors.dropdown_text_color,
    },
  };
};
