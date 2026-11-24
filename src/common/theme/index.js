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
          h1: { fontWeight: 700 },
          h2: { fontWeight: 700 },
          h3: { fontWeight: 700 },
          h4: { fontWeight: 700 },
          h5: { fontWeight: 700 },
          h6: { fontWeight: 700, fontSize: '1.0625rem' },
          subtitle1: { fontWeight: 600 },
          subtitle2: { fontWeight: 600 },
          button: { textTransform: 'none', fontWeight: 600 },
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
