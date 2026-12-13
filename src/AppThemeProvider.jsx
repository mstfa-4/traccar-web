import { useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { ThemeProvider } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import theme from './common/theme';
import { useLocalization } from './common/components/LocalizationProvider';
import { getThemeSettings, bodyBackground, alphaColor } from './common/theme/palettes';

/*
 * `prepend: true` استایل‌های Emotion را «قبل» از global.css تزریق می‌کند
 * (requirement #1 - ریسپانسیو): تا پیش از این، تگ‌های استایل بعد از لینک
 * global.css به انتهای head اضافه می‌شدند و در نتیجه همه‌ی قوانین واکنش‌گرای
 * موبایلِ global.css (nowrap شدن سلول‌های جدول، اندازه دیالوگ‌ها، ارتفاع
 * حداقل منوها و ...) با همان specificity توسط استایل‌های کامپوننت‌ها
 * بی‌اثر می‌شد. با prepend، ترتیب موردنظر StyledEngineProvider injectFirst
 * (که در index.jsx فعال است) برای کل برنامه برقرار می‌شود.
 */
const cache = {
  ltr: createCache({ key: 'muiltr', stylisPlugins: [prefixer], prepend: true }),
  rtl: createCache({ key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin], prepend: true }),
};

const AppThemeProvider = ({ children }) => {
  const user = useSelector((state) => state.session.user);
  const { direction } = useLocalization();
  const userTheme = useMemo(() => getThemeSettings(user?.attributes), [user?.attributes]);
  const themeInstance = theme(userTheme.colors, userTheme.mode, direction);

  useEffect(() => {
    const background = bodyBackground(userTheme.colors);
    const { colors } = userTheme;
    document.documentElement.style.colorScheme = userTheme.mode;
    document.documentElement.dataset.themeMode = userTheme.mode;
    document.documentElement.dataset.colorPalette = userTheme.selection;
    document.body.style.setProperty('--app-bg-color', background.color);
    document.body.style.setProperty('--app-bg-image', background.image);
    document.body.style.setProperty('--app-text-color', colors.text_color);
    document.body.style.setProperty('--app-primary-color', colors.accent_color);
    document.body.style.setProperty('--app-primary-soft', alphaColor(colors.accent_color, 0.13));
    document.body.style.setProperty('--app-accent-dark', colors.accent_dark_color);
    document.body.style.setProperty('--app-muted-text', colors.text_muted_color);
    document.body.style.setProperty('--app-border-color', colors.border_color);
    document.body.style.setProperty(
      '--app-glass-surface',
      alphaColor(colors.content_background, 0.72),
    );
    document.body.style.setProperty('--app-glass-border', alphaColor(colors.border_color, 0.55));
    document.body.style.setProperty('--app-sidebar-background', colors.sidebar_background);
    document.body.style.setProperty('--app-sidebar-text', colors.sidebar_text_color);
    document.body.style.setProperty('--app-sidebar-icon', colors.sidebar_icon_color);
    document.body.style.setProperty('--app-header-background', colors.header_background);
    document.body.style.setProperty('--app-header-text', colors.header_text_color);
    document.body.style.setProperty('--app-header-icon', colors.header_icon_color);
    document.body.style.setProperty('--app-header-icon-background', colors.header_icon_background);
    document.body.style.setProperty('--app-surface-alt', colors.surface_alt);
    document.body.style.setProperty('--app-dropdown-background', colors.dropdown_background);
    document.body.style.setProperty('--app-dropdown-text', colors.dropdown_text_color);
    document.body.style.backgroundColor = background.color;
    document.body.style.backgroundImage = 'none';
  }, [userTheme]);

  return (
    <CacheProvider value={cache[direction]}>
      <ThemeProvider theme={themeInstance}>{children}</ThemeProvider>
    </CacheProvider>
  );
};

export default AppThemeProvider;
