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
          // اندازه‌ی استاندارد و فشرده‌ی متن‌ها (requirement #1): پایه‌ی ۱۳ پیکسل
          // برای متن بدنه، سایدبار، فیلدها و دکمه‌ها در صفحات تنظیمات و گزارش‌ها
          fontSize: 13,
          h1: { fontWeight: 700 },
          h2: { fontWeight: 700 },
          h3: { fontWeight: 700 },
          h4: { fontWeight: 700 },
          h5: { fontWeight: 700 },
          h6: { fontWeight: 700, fontSize: '0.9375rem' },
          subtitle1: { fontWeight: 600, fontSize: '0.8125rem' },
          subtitle2: { fontWeight: 600, fontSize: '0.75rem' },
          body1: { fontSize: '0.8125rem' },
          body2: { fontSize: '0.8125rem' },
          caption: { fontSize: '0.7rem' },
          button: { textTransform: 'none', fontWeight: 600, fontSize: '0.8125rem' },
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
