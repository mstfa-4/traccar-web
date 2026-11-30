import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { ThemeProvider } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import theme from './common/theme';
import { useLocalization } from './common/components/LocalizationProvider';
import {
  paletteChangeEvent,
  themeChangeEvent,
  resolvePaletteKey,
  getStoredThemeMode,
  bodyBackground,
} from './common/theme/palettes';

const cache = {
  ltr: createCache({
    key: 'muiltr',
    stylisPlugins: [prefixer],
  }),
  rtl: createCache({
    key: 'muirtl',
    stylisPlugins: [prefixer, rtlPlugin],
  }),
};

const AppThemeProvider = ({ children }) => {
  const server = useSelector((state) => state.session.server);
  const user = useSelector((state) => state.session.user);
  const { direction } = useLocalization();

  const [storedPalette, setStoredPalette] = useState(() => localStorage.getItem('palette'));
  const [storedMode, setStoredMode] = useState(() => getStoredThemeMode());

  useEffect(() => {
    const paletteListener = () => setStoredPalette(localStorage.getItem('palette'));
    const themeListener = () => setStoredMode(getStoredThemeMode());
    window.addEventListener(paletteChangeEvent, paletteListener);
    window.addEventListener(themeChangeEvent, themeListener);
    return () => {
      window.removeEventListener(paletteChangeEvent, paletteListener);
      window.removeEventListener(themeChangeEvent, themeListener);
    };
  }, []);

  /*
   * پالت و حالت نمایش (روشن/تیره) از ویژگی‌های کاربر (user meta) خوانده می‌شود
   * تا انتخاب هر کاربر فقط برای خودش اعمال شود (requirement #3). در نبود آن،
   * انتخاب محلی دستگاه و سپس تنظیم سرور ملاک است.
   */
  const userPalette = user?.attributes?.palette;
  const userMode =
    user?.attributes?.themeMode === 'dark' || user?.attributes?.themeMode === 'light'
      ? user.attributes.themeMode
      : null;

  const paletteKey = resolvePaletteKey(server, userPalette || storedPalette || undefined);
  const mode = userMode || storedMode || 'light';

  const themeInstance = theme(server, paletteKey, direction, mode);

  // پس‌زمینه کل صفحه (لایه aurora ثابت body::before) متناسب با پالت و تم انتخابی به‌روزرسانی می‌شود
  useEffect(() => {
    document.documentElement.style.colorScheme = mode;
    const background = bodyBackground(paletteKey, mode);
    document.body.style.setProperty('--app-bg-color', background.color);
    document.body.style.setProperty('--app-bg-image', background.image);
    document.body.style.backgroundColor = background.color;
    document.body.style.backgroundImage = background.image;
  }, [paletteKey, mode]);

  return (
    <CacheProvider value={cache[direction]}>
      <ThemeProvider theme={themeInstance}>{children}</ThemeProvider>
    </CacheProvider>
  );
};

export default AppThemeProvider;
