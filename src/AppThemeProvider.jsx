import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { ThemeProvider } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import theme from './common/theme';
import { useLocalization } from './common/components/LocalizationProvider';
import { useAttributePreference } from './common/util/preferences';
import { paletteChangeEvent } from './common/theme/palettes';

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
  const { direction } = useLocalization();

  const [storedPalette, setStoredPalette] = useState(() => localStorage.getItem('palette'));

  useEffect(() => {
    const listener = () => setStoredPalette(localStorage.getItem('palette'));
    window.addEventListener(paletteChangeEvent, listener);
    return () => window.removeEventListener(paletteChangeEvent, listener);
  }, []);

  const paletteKey = useAttributePreference('palette', storedPalette || undefined);

  const themeInstance = theme(server, paletteKey, direction);

  return (
    <CacheProvider value={cache[direction]}>
      <ThemeProvider theme={themeInstance}>{children}</ThemeProvider>
    </CacheProvider>
  );
};

export default AppThemeProvider;
