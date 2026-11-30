import { useMemo } from 'react';
import { createTheme } from '@mui/material/styles';
import palette from './palette';
import dimensions from './dimensions';
import components from './components';

const fontFamily = 'Vazirmatn, Roboto, Segoe UI, Helvetica Neue, Arial, sans-serif';

export default (server, paletteKey, direction, mode = 'light') =>
  useMemo(
    () =>
      createTheme({
        typography: {
          fontFamily,
          // خوانایی متون و داده‌ها در صفحات مدیریتی و نمایشگرهای کوچک
          fontSize: 14,
          h1: { fontWeight: 700 },
          h2: { fontWeight: 700 },
          h3: { fontWeight: 700 },
          h4: { fontWeight: 700 },
          h5: { fontWeight: 700 },
          h6: { fontWeight: 800, fontSize: '1rem', letterSpacing: '-0.015em' },
          subtitle1: { fontWeight: 700, fontSize: '0.9rem' },
          subtitle2: { fontWeight: 700, fontSize: '0.8rem' },
          body1: { fontSize: '0.875rem', lineHeight: 1.65 },
          body2: { fontSize: '0.84rem', lineHeight: 1.6 },
          caption: { fontSize: '0.74rem', lineHeight: 1.5 },
          button: { textTransform: 'none', fontWeight: 700, fontSize: '0.84rem' },
        },
        shape: {
          borderRadius: 14,
        },
        palette: palette(server, paletteKey, mode),
        direction,
        dimensions,
        components,
      }),
    [server, paletteKey, direction, mode],
  );
