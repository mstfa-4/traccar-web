import { useEffect } from 'react';

import { map, useMapReady } from './core/MapView';
import { useTheme } from '@mui/material';

const MapPadding = ({ start }) => {
  const theme = useTheme();
  const mapReady = useMapReady();

  useEffect(() => {
    if (!mapReady) return;
    const startKey = theme.direction === 'rtl' ? 'right' : 'left';
    const topStart = document.querySelector(`.maplibregl-ctrl-top-${startKey}`);
    const bottomStart = document.querySelector(`.maplibregl-ctrl-bottom-${startKey}`);

    /*
     * مقدار start ممکن است رشته باشد (مثلاً theme.spacing(1.5) در MUI مقدار "12px"
     * برمی‌گرداند)، ولی maplibre در setPadding فقط عدد صحیح/اعشاری می‌پذیرد.
     * عبور رشته باعث می‌شود EdgeInsets.interpolate مقدار NaN بنشیند؛ NaN به ماتریس
     * تصویر (projection matrix) منتقل شده و determinant صفر/NaN می‌شود؛ در نتیجه
     * invert() مقدار null برمی‌گرداند و calcMatrices با خطای
     * «Cannot read properties of null (reading '0')» کرش می‌کند.
     * پس قبل از فراخوانی maplibre، همیشه به عدد تبدیل می‌کنیم.
     */
    const startPx = Number.parseFloat(start);

    if (Number.isFinite(startPx)) {
      map.setPadding({ [startKey]: startPx });
      if (topStart) topStart.style.insetInlineStart = `${startPx}px`;
      if (bottomStart) bottomStart.style.insetInlineStart = `${startPx}px`;
    }

    return () => {
      /*
       * کنترل‌های maplibre ممکن است هنگام unmount قبلاً حذف شده باشند؛
       * querySelector در آن حالت null برمی‌گرداند، پس قبل از دسترسی به style محافظت می‌کنیم.
       */
      if (topStart) topStart.style.insetInlineStart = 0;
      if (bottomStart) bottomStart.style.insetInlineStart = 0;
      map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 });
    };
  }, [mapReady, start, theme.direction]);

  return null;
};

export default MapPadding;
