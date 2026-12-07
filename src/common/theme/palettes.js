import themeDefinitions from './keyhanThemes.json';

export const KEYHAN_DEFAULT_PALETTE = themeDefinitions.default;
export const KEYHAN_PRESETS = themeDefinitions.presets;
export const KEYHAN_THEME_FIELDS = {
  page_background: 'پس‌زمینه کلی صفحه',
  content_background: 'پس‌زمینه کارت‌ها و پنل‌ها',
  surface_alt: 'پس‌زمینه ردیف‌ها و سربرگ مودال',
  text_color: 'رنگ نوشته‌ها',
  text_muted_color: 'رنگ نوشته‌های کم‌رنگ',
  border_color: 'رنگ حاشیه‌ها',
  accent_color: 'رنگ اصلی (دکمه‌ها و آیکن‌ها)',
  accent_dark_color: 'رنگ اصلی تیره (هاور دکمه)',
  sidebar_background: 'پس‌زمینه نوار کناری',
  sidebar_text_color: 'نوشته‌های نوار کناری',
  sidebar_icon_color: 'آیکن‌های نوار کناری',
  header_background: 'پس‌زمینه سربرگ',
  header_text_color: 'نوشته‌های سربرگ',
  header_icon_color: 'آیکن‌های سربرگ',
  header_icon_background: 'پس‌زمینه آیکن‌های سربرگ',
  dropdown_background: 'پس‌زمینه فهرست نقش‌ها',
  dropdown_text_color: 'نوشته‌های فهرست نقش‌ها',
};

export const KEYHAN_THEME_FIELD_GROUPS = [
  {
    title: 'رنگ‌بندی محتوا',
    fields: [
      'page_background', 'content_background', 'surface_alt', 'text_color',
      'text_muted_color', 'border_color', 'accent_color', 'accent_dark_color',
    ],
  },
  {
    title: 'نوار کناری',
    fields: ['sidebar_background', 'sidebar_text_color', 'sidebar_icon_color'],
  },
  {
    title: 'سربرگ داشبورد',
    fields: [
      'header_background', 'header_text_color', 'header_icon_color', 'header_icon_background',
    ],
  },
  {
    title: 'فهرست نقش‌ها',
    fields: ['dropdown_background', 'dropdown_text_color'],
  },
];

export const defaultThemeSelection = 'default';

export const getThemeSettings = (attributes = {}) => {
  const selection = attributes.themeSelection || 'default';
  if (selection === 'custom') {
    const colors = { ...KEYHAN_DEFAULT_PALETTE, ...(attributes.themeColors || {}) };
    return {
      selection,
      mode: getLuminance(colors.page_background) < 0.45 ? 'dark' : 'light',
      colors,
      label: 'رنگ دلخواه من',
    };
  }
  if (KEYHAN_PRESETS[selection]) {
    const preset = KEYHAN_PRESETS[selection];
    return {
      selection,
      mode: preset.mode,
      colors: preset.colors,
      label: preset.name,
    };
  }
  return {
    selection: 'default',
    mode: 'light',
    colors: KEYHAN_DEFAULT_PALETTE,
    label: 'پیش‌فرض سامانه',
  };
};

export const getLuminance = (hex) => {
  const value = String(hex || '#000000').replace('#', '');
  const normalized = value.length === 3 ? value.split('').map((part) => part + part).join('') : value;
  const channels = [0, 2, 4].map((index) => parseInt(normalized.slice(index, index + 2), 16) || 0);
  return (0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]) / 255;
};

export const mixColors = (base, blend, ratio) => {
  const parse = (hex) => {
    const value = String(hex || '#000000').replace('#', '');
    const normalized = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
    return [0, 2, 4].map((index) => parseInt(normalized.slice(index, index + 2), 16) || 0);
  };
  const a = parse(base);
  const b = parse(blend);
  const channel = (x, y) => Math.round(x + (y - x) * ratio);
  return `#${a.map((value, index) => channel(value, b[index]).toString(16).padStart(2, '0')).join('')}`;
};

export const alphaColor = (hex, opacity) => {
  const value = String(hex || '#000000').replace('#', '');
  const normalized = value.length === 3 ? value.split('').map((char) => char + char).join('') : value;
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(normalized.slice(index, index + 2), 16) || 0);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

export const bodyBackground = (colors) => ({
  color: colors?.page_background || KEYHAN_DEFAULT_PALETTE.page_background,
  image: 'none',
});
