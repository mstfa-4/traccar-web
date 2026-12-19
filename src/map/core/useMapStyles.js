import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAttributePreference } from '../../common/util/preferences';
import libertyStyle from './libertyStyle.json';
import defaultOfflineStyle from './defaultOfflineStyle.json';

/*
 * مسیر گلیف‌های سبک‌های برداری موجود در اپ در همین دامنه نگه داشته می‌شود.
 * سبک پیش‌فرض نقشه آفلاین Protomaps نیز از همین گلیف‌های محلی استفاده
 * می‌کند تا برچسب‌ها و نوشته‌های روی نقشه (نام شهرها، جاده‌ها، رودها و
 * مکان‌ها) کاملاً آفلاین و بدون وابستگی به سرویس فونت بیرونی نمایش داده
 * شوند (requirement #8 — نوشته‌های روی نقشه آفلاین).
 */
/*
 * ساخت URL با الحاق رشته انجام می‌شود چون سازندهٔ URL مرورگر، آکولادهای
 * {fontstack} و {range} را percent-encode می‌کند و maplibre توکن‌ها را
 * دیگر پیدا نمی‌کند.
 */
const localGlyphs = new URL('fonts/', document.baseURI).href + '{fontstack}/{range}.pbf';

/*
 * سبک «آزادی» (liberty) به‌صورت باندل‌شده در خود اپ قرار گرفته است؛ فونت‌ها
 * (گلیف‌ها) و sprite آیکون‌های آن به منابع لوکال همین اپ اشاره می‌کنند.
 * کاشی‌های دادهٔ نقشه همچنان از منبع تعریف‌شده در همان سبک خوانده می‌شوند و
 * در صورت نیاز قابل تغییر به تایل‌سرور داخلی (مثلاً pmtiles روی همان سرور) است.
 */
const libertyStyleLocal = {
  ...libertyStyle,
  glyphs: localGlyphs,
  sprite: new URL('sprites/ofm', document.baseURI).href,
};

/*
 * سبک پیش‌فرض نقشه آفلاین (requirement #8): گلیف‌ها و sprite آن به منابع
 * محلی همین اپ اشاره می‌کنند تا برچسب‌ها و آیکن‌های نقشه حتی در حالت کاملاً
 * بدون اینترنت رندر شوند. اسپرایت «sprites/pmtiles» همان اسپرایت رسمی
 * Protomaps v4 است که همهٔ آیکن‌های ارجاع‌شده در سبک کامل آفلاین
 * (POIها، شیلدهای جاده‌ها و…) را دارد. برای سبک‌های JSON بارگذاری‌شده
 * (sidecar) مقدار خودِ فایل حفظ می‌شود و در نبود آن اسپرایت عمومی «sprites/ofm»
 * استفاده می‌شود.
 */
const defaultOfflineStyleLocal = {
  ...defaultOfflineStyle,
  glyphs: localGlyphs,
  sprite: new URL('sprites/pmtiles', document.baseURI).href,
};

/*
 * Tracking بین حروف (text-letter-spacing) برای لاتین مفید است، اما برای خط
 * پیوستهٔ فارسی/عربی فاصلهٔ مصنوعی بین شکل‌های متصل ایجاد می‌کند. این اصلاح
 * روی سبک پیش‌فرض و سبک‌های sidecar یکسان اعمال می‌شود و تنظیم لاتین را حفظ
 * می‌کند. Protomaps برای این عوارض فیلد script/script2/script3 و name:fa دارد.
 */
const normalizeRtlLetterSpacing = (style) => {
  if (!style || !Array.isArray(style.layers)) return style;

  const isRtlFeature = [
    'any',
    ['==', ['get', 'script'], 'Arabic'],
    ['==', ['get', 'script2'], 'Arabic'],
    ['==', ['get', 'script3'], 'Arabic'],
    ['has', 'name:fa'],
  ];

  return {
    ...style,
    layers: style.layers.map((layer) => {
      const layout = layer.layout;
      const letterSpacing = layout?.['text-letter-spacing'];
      if (
        letterSpacing === undefined ||
        letterSpacing === 0 ||
        (typeof letterSpacing !== 'number' && !Array.isArray(letterSpacing))
      ) {
        return layer;
      }

      return {
        ...layer,
        layout: {
          ...layout,
          'text-letter-spacing': ['case', isRtlFeature, 0, letterSpacing],
        },
      };
    }),
  };
};

const styleCustom = ({ tiles, minZoom, maxZoom, attribution, scheme }) => {
  const source = {
    type: 'raster',
    tiles,
    attribution,
    tileSize: 256,
    minzoom: minZoom,
    maxzoom: maxZoom,
    scheme,
  };
  Object.keys(source).forEach((key) => source[key] === undefined && delete source[key]);
  return {
    version: 8,
    sources: {
      custom: source,
    },
    glyphs: localGlyphs,
    layers: [
      {
        id: 'custom',
        type: 'raster',
        source: 'custom',
      },
    ],
  };
};

export default () => {
  const t = useTranslation();

  const googleKey = useAttributePreference('googleKey');
  const mapTilerKey = useAttributePreference('mapTilerKey');
  const locationIqKey =
    useAttributePreference('locationIqKey') || 'pk.0f147952a41c555a5b70614039fd148b';
  const bingMapsKey = useAttributePreference('bingMapsKey');
  const tomTomKey = useAttributePreference('tomTomKey');
  const hereKey = useAttributePreference('hereKey');
  const mapboxAccessToken = useAttributePreference('mapboxAccessToken');
  const ordnanceSurveyKey =
    useAttributePreference('ordnanceSurveyKey') || 'EAZ8p83u72FTGiLjLC2MsTAl1ko6XQHC';
  const customMapUrl = useSelector((state) => state.session.server.mapUrl);
  const [offlineStyles, setOfflineStyles] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    const loadOfflineStyles = async () => {
      try {
        const response = await fetch('api/offline-maps', { signal: controller.signal });
        if (!response.ok) return;
        const maps = await response.json();
        const styles = await Promise.all(
          (Array.isArray(maps) ? maps : []).map(async (offlineMap) => {
            try {
              let style = defaultOfflineStyleLocal;
              if (offlineMap.styleAvailable) {
                const styleResponse = await fetch(
                  `api/offline-maps/${encodeURIComponent(offlineMap.id)}/style`,
                  { signal: controller.signal },
                );
                if (styleResponse.ok) {
                  try {
                    style = await styleResponse.json();
                  } catch {
                    // Fall back to the built-in Protomaps V4 style if the sidecar
                    // was uploaded incompletely or is not valid JSON.
                    style = defaultOfflineStyleLocal;
                  }
                }
              }
              const archiveUrl = `pmtiles://${new URL(`api/offline-maps/${encodeURIComponent(offlineMap.name)}`, document.baseURI).href}`;
              const replaceTokens = (value) => {
                if (typeof value === 'string') return value.replaceAll('$PMTILES_URL', archiveUrl);
                if (Array.isArray(value)) return value.map(replaceTokens);
                if (value && typeof value === 'object') {
                  return Object.fromEntries(
                    Object.entries(value).map(([key, child]) => [key, replaceTokens(child)]),
                  );
                }
                return value;
              };
              // در همهٔ سبک‌های آفلاین (از جمله sidecar سفارشی) letter-spacing
              // برای labelهای فارسی/عربی صفر می‌شود تا اتصال حروف حفظ شود.
              const localStyle = normalizeRtlLetterSpacing(replaceTokens(style));
              /*
               * سبک JSON خروجی Protomaps معمولاً glyphs را به یک URL مطلق
               * روی protomaps.github.io متصل می‌کند. نگه‌داشتن آن URL باعث
               * می‌شود glyphهای محلی Vazirmatn که برای شکل‌دهی فارسی ساخته
               * شده‌اند دور زده شوند. برای تمام نقشه‌های آفلاین، glyphs را
               * بدون استثنا به فونت‌استک محلی همین برنامه متصل می‌کنیم.
               * نام فونت‌استک‌های Noto Sans موجود در سبک Protomaps در پوشه
               * public/fonts قرار دارند.
               */
              localStyle.glyphs = localGlyphs;

              /* Sprite می‌تواند برای سبک‌های سفارشی URL مطلق معتبر داشته باشد. */
              const absolute = (value, fallback) => {
                if (!value || !/^https?:|^[a-z]+:\/\//i.test(value)) {
                  return fallback;
                }
                return value;
              };
              localStyle.sprite = absolute(
                style.sprite,
                new URL('sprites/pmtiles', document.baseURI).href,
              );
              return {
                id: `offline:${offlineMap.id}`,
                title: offlineMap.title || `آفلاین - ${offlineMap.id}`,
                style: localStyle,
                available: true,
                offline: true,
              };
            } catch (error) {
              if (error.name !== 'AbortError')
                console.warn('Unable to load offline map style', error);
              return null;
            }
          }),
        );
        if (!controller.signal.aborted) setOfflineStyles(styles.filter(Boolean));
      } catch (error) {
        if (error.name !== 'AbortError') console.warn('Unable to list offline maps', error);
      }
    };
    loadOfflineStyles();
    return () => controller.abort();
  }, []);

  return useMemo(
    () => [
      {
        id: 'openFreeMap',
        title: t('mapOpenFreeMap'),
        style: libertyStyleLocal,
        available: true,
      },
      {
        id: 'locationIqStreets',
        title: t('mapLocationIqStreets'),
        style: `https://tiles.locationiq.com/v3/streets/vector.json?key=${locationIqKey}`,
        available: true,
      },
      {
        id: 'locationIqDark',
        title: t('mapLocationIqDark'),
        style: `https://tiles.locationiq.com/v3/dark/vector.json?key=${locationIqKey}`,
        available: true,
      },
      {
        id: 'osm',
        title: t('mapOsm'),
        style: styleCustom({
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          maxZoom: 19,
          attribution:
            '© <a target="_top" rel="noopener" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }),
        available: true,
      },
      {
        id: 'openTopoMap',
        title: t('mapOpenTopoMap'),
        style: styleCustom({
          tiles: ['a', 'b', 'c'].map((i) => `https://${i}.tile.opentopomap.org/{z}/{x}/{y}.png`),
          maxZoom: 17,
        }),
        available: true,
      },
      {
        id: 'googleRoad',
        title: t('mapGoogleRoad'),
        style: styleCustom({
          tiles: googleKey
            ? [`google://roadmap/{z}/{x}/{y}?key=${googleKey}`]
            : [0, 1, 2, 3].map(
                (i) => `https://mt${i}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}&s=Ga`,
              ),
          maxZoom: 20,
          attribution: '© Google',
        }),
        available: true,
        attribute: 'googleKey',
      },
      {
        id: 'googleSatellite',
        title: t('mapGoogleSatellite'),
        style: styleCustom({
          tiles: googleKey
            ? [`google://satellite/{z}/{x}/{y}?key=${googleKey}`]
            : [0, 1, 2, 3].map(
                (i) => `https://mt${i}.google.com/vt/lyrs=s&hl=en&x={x}&y={y}&z={z}&s=Ga`,
              ),
          maxZoom: 20,
          attribution: '© Google',
        }),
        available: true,
        attribute: 'googleKey',
      },
      {
        id: 'googleHybrid',
        title: t('mapGoogleHybrid'),
        style: styleCustom({
          tiles: googleKey
            ? [`google://satellite/{z}/{x}/{y}?key=${googleKey}&layerType=layerRoadmap`]
            : [0, 1, 2, 3].map(
                (i) => `https://mt${i}.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}&s=Ga`,
              ),
          maxZoom: 20,
          attribution: '© Google',
        }),
        available: true,
        attribute: 'googleKey',
      },
      {
        id: 'mapTilerBasic',
        title: t('mapMapTilerBasic'),
        style: `https://api.maptiler.com/maps/basic/style.json?key=${mapTilerKey}`,
        available: Boolean(mapTilerKey),
        attribute: 'mapTilerKey',
      },
      {
        id: 'mapTilerHybrid',
        title: t('mapMapTilerHybrid'),
        style: `https://api.maptiler.com/maps/hybrid/style.json?key=${mapTilerKey}`,
        available: Boolean(mapTilerKey),
        attribute: 'mapTilerKey',
      },
      {
        id: 'bingRoad',
        title: t('mapBingRoad'),
        style: styleCustom({
          tiles: [0, 1, 2, 3].map(
            (i) =>
              `https://t${i}.ssl.ak.dynamic.tiles.virtualearth.net/comp/ch/{quadkey}?mkt=en-US&it=G,L&shading=hill&og=1885&n=z`,
          ),
          maxZoom: 21,
        }),
        available: Boolean(bingMapsKey),
        attribute: 'bingMapsKey',
      },
      {
        id: 'bingAerial',
        title: t('mapBingAerial'),
        style: styleCustom({
          tiles: [0, 1, 2, 3].map(
            (i) => `https://ecn.t${i}.tiles.virtualearth.net/tiles/a{quadkey}.jpeg?g=12327`,
          ),
          maxZoom: 19,
        }),
        available: Boolean(bingMapsKey),
        attribute: 'bingMapsKey',
      },
      {
        id: 'bingHybrid',
        title: t('mapBingHybrid'),
        style: styleCustom({
          tiles: [0, 1, 2, 3].map(
            (i) =>
              `https://t${i}.ssl.ak.dynamic.tiles.virtualearth.net/comp/ch/{quadkey}?mkt=en-US&it=A,G,L&og=1885&n=z`,
          ),
          maxZoom: 19,
        }),
        available: Boolean(bingMapsKey),
        attribute: 'bingMapsKey',
      },
      {
        id: 'tomTomBasic',
        title: t('mapTomTomBasic'),
        style: `https://api.tomtom.com/map/1/style/20.0.0-8/basic_main.json?key=${tomTomKey}`,
        available: Boolean(tomTomKey),
        attribute: 'tomTomKey',
      },
      {
        id: 'hereBasic',
        title: t('mapHereBasic'),
        style: styleCustom({
          tiles: [
            `https://maps.hereapi.com/v3/base/mc/{z}/{x}/{y}/png8?apiKey=${hereKey}&size=512`,
          ],
          maxZoom: 20,
          attribution: '© HERE',
        }),
        available: Boolean(hereKey),
        attribute: 'hereKey',
      },
      {
        id: 'hereHybrid',
        title: t('mapHereHybrid'),
        style: styleCustom({
          tiles: [
            `https://maps.hereapi.com/v3/base/mc/{z}/{x}/{y}/jpeg?style=explore.satellite.day&apiKey=${hereKey}&size=512`,
          ],
          maxZoom: 20,
          attribution: '© HERE',
        }),
        available: Boolean(hereKey),
        attribute: 'hereKey',
      },
      {
        id: 'hereSatellite',
        title: t('mapHereSatellite'),
        style: styleCustom({
          tiles: [
            `https://maps.hereapi.com/v3/base/mc/{z}/{x}/{y}/jpeg?style=satellite.day&apiKey=${hereKey}&size=512`,
          ],
          maxZoom: 20,
          attribution: '© HERE',
        }),
        available: Boolean(hereKey),
        attribute: 'hereKey',
      },
      {
        id: 'yandexMap',
        title: t('mapYandexMap'),
        style: styleCustom({
          tiles: [
            'https://core-renderer-tiles.maps.yandex.net/tiles?l=map&x={x}&y={y}&z={z}&projection=web_mercator',
          ],
          maxZoom: 19,
        }),
        available: true,
      },
      {
        id: 'autoNavi',
        title: t('mapAutoNavi'),
        style: styleCustom({
          tiles: [1, 2, 3, 4].map(
            (i) =>
              `https://webrd0${i}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}`,
          ),
          minZoom: 3,
          maxZoom: 18,
        }),
        coordinateSystem: 'gcj02',
        available: true,
      },
      {
        id: 'autoNaviSatellite',
        title: t('mapAutoNaviSatellite'),
        style: styleCustom({
          tiles: [1, 2, 3, 4].map(
            (i) => `https://webst0${i}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}`,
          ),
          minZoom: 3,
          maxZoom: 18,
        }),
        coordinateSystem: 'gcj02',
        available: true,
      },
      {
        id: 'tencentMap',
        title: t('mapTencentMap'),
        style: styleCustom({
          tiles: [0, 1, 2, 3].map(
            (i) => `https://rt${i}.map.gtimg.com/tile?z={z}&x={x}&y={y}&type=vector&styleid=3`,
          ),
          scheme: 'tms',
          minZoom: 4,
          maxZoom: 18,
        }),
        coordinateSystem: 'gcj02',
        available: true,
      },
      {
        id: 'ordnanceSurvey',
        title: t('mapOrdnanceSurvey'),
        style: `https://api.os.uk/maps/vector/v1/vts/resources/styles?key=${ordnanceSurveyKey}`,
        transformRequest: (url) => ({
          url: `${url}&srs=3857`,
        }),
        available: true,
      },
      {
        id: 'mapboxStreets',
        title: t('mapMapboxStreets'),
        style: styleCustom({
          tiles: [
            `https://api.mapbox.com/styles/v1/mapbox/streets-v11/tiles/{z}/{x}/{y}?access_token=${mapboxAccessToken}`,
          ],
          maxZoom: 22,
        }),
        available: Boolean(mapboxAccessToken),
        attribute: 'mapboxAccessToken',
      },
      {
        id: 'mapboxStreetsDark',
        title: t('mapMapboxStreetsDark'),
        style: styleCustom({
          tiles: [
            `https://api.mapbox.com/styles/v1/mapbox/dark-v11/tiles/{z}/{x}/{y}?access_token=${mapboxAccessToken}`,
          ],
          maxZoom: 22,
        }),
        available: Boolean(mapboxAccessToken),
        attribute: 'mapboxAccessToken',
      },
      {
        id: 'mapboxOutdoors',
        title: t('mapMapboxOutdoors'),
        style: styleCustom({
          tiles: [
            `https://api.mapbox.com/styles/v1/mapbox/outdoors-v11/tiles/{z}/{x}/{y}?access_token=${mapboxAccessToken}`,
          ],
          maxZoom: 22,
        }),
        available: Boolean(mapboxAccessToken),
        attribute: 'mapboxAccessToken',
      },
      {
        id: 'mapboxSatelliteStreet',
        title: t('mapMapboxSatellite'),
        style: styleCustom({
          tiles: [
            `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v11/tiles/{z}/{x}/{y}?access_token=${mapboxAccessToken}`,
          ],
          maxZoom: 22,
        }),
        available: Boolean(mapboxAccessToken),
        attribute: 'mapboxAccessToken',
      },
      {
        id: 'custom',
        title: t('mapCustom'),
        style:
          !customMapUrl?.includes('{z}') && !customMapUrl?.includes('{quadkey}')
            ? customMapUrl
            : styleCustom({
                tiles: [customMapUrl],
              }),
        available: Boolean(customMapUrl),
      },
      ...offlineStyles,
    ],
    [
      t,
      mapTilerKey,
      locationIqKey,
      bingMapsKey,
      tomTomKey,
      hereKey,
      mapboxAccessToken,
      ordnanceSurveyKey,
      customMapUrl,
      googleKey,
      offlineStyles,
    ],
  );
};
