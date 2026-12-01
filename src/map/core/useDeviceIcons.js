import { useState } from 'react';
import { shallowEqual, useSelector } from 'react-redux';
import { map } from './MapView';
import { loadImage, prepareIcon } from './mapUtil';
import { useAsyncTask } from '../../reactHelper';
import mediaUrl from '../../common/util/mediaUrl';
import backgroundSvg from '../../resources/images/background.svg';
import { mapStatusColors } from './preloadImages';

/*
 * رنگ‌های وضعیت که برای آیکن‌های اختصاصی دستگاه‌ها نیز آماده می‌شود
 * (requirement #1): پین رنگ‌شده با رنگ وضعیت و تصویر اختصاصی دستگاه داخل آن.
 * نسخه‌ی آبی (info) هنگام انتخاب دستگاه استفاده می‌شود.
 */
const statusColorKeys = Object.keys(mapStatusColors);

// پس‌زمینه‌ی پین یک‌بار و به‌صورت مشترک برای همه‌ی آیکن‌ها بارگذاری می‌شود
const backgroundPromise = loadImage(backgroundSvg);

export default () => {
  const [images, setImages] = useState({});
  const icons = useSelector(
    (state) =>
      Object.fromEntries(
        Object.values(state.devices.items)
          .filter((device) => device.attributes?.deviceIcon)
          .map((device) => [device.id, mediaUrl(device.uniqueId, device.attributes.deviceIcon)]),
      ),
    shallowEqual,
  );

  useAsyncTask(
    async ({ signal }) => {
      const background = await backgroundPromise;
      await Promise.all(
        Object.entries(icons).map(async ([id, url]) => {
          try {
            const response = await fetch(url, { cache: 'no-cache', signal });
            if (!response.ok) return;
            const objectUrl = URL.createObjectURL(await response.blob());
            try {
              const image = await loadImage(objectUrl);
              if (signal.aborted) return;
              /*
               * برای هر رنگ وضعیت یک نسخه از نشانگر آماده می‌شود
               * («آدرس آیکن#رنگ»)؛ تصویر اختصاصی داخل پین رنگ‌شده بدون
               * تغییر رنگ قرار می‌گیرد (tintIcon=false) تا قابل تشخیص بماند.
               */
              statusColorKeys.forEach((color) => {
                const name = `${url}#${color}`;
                const data = prepareIcon(background, image, mapStatusColors[color].main, false);
                if (map.hasImage(name)) {
                  map.updateImage(name, data);
                } else {
                  map.addImage(name, data, { pixelRatio: window.devicePixelRatio });
                }
              });
              setImages((previous) => ({ ...previous, [id]: url }));
            } finally {
              URL.revokeObjectURL(objectUrl);
            }
          } catch {
            // Keep fallback icon.
          }
        }),
      );
    },
    [icons],
  );

  return Object.fromEntries(Object.entries(icons).filter(([id, url]) => images[id] === url));
};
