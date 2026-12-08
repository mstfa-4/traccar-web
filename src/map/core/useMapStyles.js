import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useTranslation } from '../../common/components/LocalizationProvider';
import { useAttributePreference } from '../../common/util/preferences';
import libertyStyle from './libertyStyle.json';
import { canUiAction } from '../../common/util/uiPermissions';

const EMPTY_LIST = Object.freeze([]);

/*
 * تمام فونت‌های نقشه (گلیف‌های SDF) به‌صورت لوکال از خود وب اپ سرو می‌شوند
 * (پوشه public/fonts) تا هیچ درخواستی به CDNهای خارجی مثل cdn.traccar.com
 * ارسال نشود. فایل‌های pbf با فونت DejaVu Sans ساخته شده‌اند که علاوه بر
 * لاتین/سیریلیک، پوشش کامل عربی و فارسی (شامل Arabic Presentation Forms)
 * را دارند.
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
  sprite: new URL('sprites/ofm_f384/ofm', document.baseURI).href,
};

const styleCustom = ({ tiles, minZoom, maxZoom, attribution, scheme, tileSize = 256 }) => {
  const source = {
    type: 'raster',
    tiles,
    attribution,
    tileSize,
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

const buildCustomMapUrl = (profile) => {
  let url = String(profile.url || '').trim();
  const key = String(profile.key || '');
  if (key) {
    if (url.includes('{key}')) {
      url = url.replaceAll('{key}', encodeURIComponent(key));
    } else if (profile.keyParameter) {
      const separator = url.includes('?') ? '&' : '?';
      url += `${separator}${encodeURIComponent(profile.keyParameter)}=${encodeURIComponent(key)}`;
    }
  }
  return url;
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
  const customMaps = useSelector((state) => state.session.user?.attributes?.customMaps || EMPTY_LIST);
  const offlineMaps = useSelector((state) => state.session.server?.attributes?.offlineMaps || EMPTY_LIST);
  const mbtilesMaps = useSelector((state) => state.session.server?.attributes?.mbtilesMaps || EMPTY_LIST);
  const currentUser = useSelector((state) => state.session.user);
  const canUseCustomMaps = canUiAction(currentUser, 'map.useCustomMaps');

  const savedMapStyles = useMemo(() => (canUseCustomMaps && Array.isArray(customMaps)
    ? customMaps.filter((profile) => profile && profile.id && profile.name && profile.url).map((profile) => {
        const url = buildCustomMapUrl(profile);
        const isTileTemplate = url.includes('{z}') && url.includes('{x}') && url.includes('{y}');
        return {
          id: `savedMap-${profile.id}`,
          title: profile.name,
          style: isTileTemplate
            ? styleCustom({
                tiles: [url],
                minZoom: Number.isFinite(Number(profile.minZoom)) ? Number(profile.minZoom) : undefined,
                maxZoom: Number.isFinite(Number(profile.maxZoom)) ? Number(profile.maxZoom) : undefined,
                attribution: profile.attribution || undefined,
                tileSize: Number(profile.tileSize) || 256,
              })
            : url,
          available: true,
          savedMap: profile,
        };
      })
    : []), [customMaps, canUseCustomMaps]);

  const offlineMapStyles = useMemo(() => (canUseCustomMaps && Array.isArray(offlineMaps)
    ? offlineMaps.filter((profile) => profile && profile.id && profile.url).map((profile) => ({
        id: `offlineMap-${profile.id}`,
        title: `${profile.name || 'نقشه محلی'} (محلی)`,
        style: styleCustom({
          // URL() encodes braces, but MapLibre needs the XYZ placeholders intact.
          tiles: [new URL(profile.url, document.baseURI).href.replace(/%7B(z|x|y)%7D/gi, '{$1}')],
          minZoom: Number.isFinite(Number(profile.minZoom)) ? Number(profile.minZoom) : undefined,
          maxZoom: Number.isFinite(Number(profile.maxZoom)) ? Number(profile.maxZoom) : undefined,
          attribution: profile.attribution || 'ذخیره‌شده روی سرور',
          tileSize: Number(profile.tileSize) || 256,
        }),
        available: true,
        offline: true,
      }))
    : []), [offlineMaps, canUseCustomMaps]);

  // Keep the MBTiles style array referentially stable between renders. It is
  // a dependency of the combined style list, which in turn controls MapView's
  // setStyle effect. Recreating it on every render caused setStyle to run
  // repeatedly and could leave the map page and its navigation unresponsive.
  const mbtilesMapStyles = useMemo(() => (canUseCustomMaps && Array.isArray(mbtilesMaps)
    ? mbtilesMaps.filter((profile) => profile && profile.id && profile.url).map((profile) => {
        // Old releases stored XYZ files under /maps/offline in the web root.
        // Rewrite that legacy URL to the persistent authenticated media API.
        const normalizedUrl = String(profile.url).replace(/^\/?maps\/offline\//, 'api/maps/offline/')
          .replace(/\/\{y\}\.(?:png|jpe?g|webp)(?=\?|$)/i, '/{y}');
        const tileUrl = new URL(normalizedUrl, document.baseURI).href
          .replace(/%7B(z|x|y)%7D/gi, '{$1}');
        const format = String(profile.format || 'pbf').toLowerCase();
        let mapStyle;
        if (format === 'pbf') {
          const sourceLayers = Array.isArray(profile.vectorLayers) ? profile.vectorLayers : [];
          const has = (name) => sourceLayers.includes(name);
          const layers = [{
            id: 'mbtiles-background',
            type: 'background',
            paint: { 'background-color': '#f5f2eb' },
          }];
          if (has('ocean')) layers.push({
            id: 'mbtiles-ocean', type: 'fill', source: 'mbtiles', 'source-layer': 'ocean',
            paint: { 'fill-color': '#a9cfe8' },
          });
          if (has('land')) layers.push({
            id: 'mbtiles-land', type: 'fill', source: 'mbtiles', 'source-layer': 'land',
            paint: { 'fill-color': '#f5f2eb' },
          });
          if (has('water_polygons')) layers.push({
            id: 'mbtiles-water', type: 'fill', source: 'mbtiles', 'source-layer': 'water_polygons',
            paint: { 'fill-color': '#a9cfe8' },
          });
          if (has('water_lines')) layers.push({
            id: 'mbtiles-water-lines', type: 'line', source: 'mbtiles', 'source-layer': 'water_lines',
            paint: { 'line-color': '#8bbddc', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 15, 2.5] },
          });
          if (has('streets')) layers.push({
            id: 'mbtiles-streets', type: 'line', source: 'mbtiles', 'source-layer': 'streets',
            paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.35, 10, 1, 16, 5] },
          });
          if (has('boundaries')) layers.push({
            id: 'mbtiles-boundaries', type: 'line', source: 'mbtiles', 'source-layer': 'boundaries',
            paint: { 'line-color': '#b3a5a0', 'line-dasharray': [2, 1], 'line-width': 1 },
          });
          if (has('buildings')) layers.push({
            id: 'mbtiles-buildings', type: 'fill', source: 'mbtiles', 'source-layer': 'buildings', minzoom: 13,
            paint: { 'fill-color': '#dedbd5', 'fill-outline-color': '#c9c4bd' },
          });
          ['bridges', 'aerialways', 'ferries'].filter(has).forEach((sourceLayer) => layers.push({
            id: `mbtiles-line-${sourceLayer}`,
            type: 'line',
            source: 'mbtiles',
            'source-layer': sourceLayer,
            paint: { 'line-color': '#b5a58d', 'line-width': 1.2 },
          }));
          ['sites', 'addresses'].filter(has).forEach((sourceLayer) => layers.push({
            id: `mbtiles-point-${sourceLayer}`,
            type: 'circle',
            source: 'mbtiles',
            'source-layer': sourceLayer,
            paint: { 'circle-radius': 2.5, 'circle-color': '#8d6e63', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 0.6 },
          }));
          ['place_labels', 'street_labels', 'boundary_labels', 'water_lines_labels', 'pois', 'public_transport']
            .filter(has)
            .forEach((sourceLayer) => layers.push({
              id: `mbtiles-label-${sourceLayer}`,
              type: 'symbol',
              source: 'mbtiles',
              'source-layer': sourceLayer,
              layout: {
                'text-field': ['coalesce', ['get', 'name:fa'], ['get', 'name:latin'], ['get', 'name:en'], ['get', 'name']],
                ...(sourceLayer.includes('street') || sourceLayer.includes('water_lines') ? { 'symbol-placement': 'line' } : {}),
                'text-font': ['Noto Sans Regular'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 12, 12, 17, 15],
                'text-allow-overlap': false,
                'text-ignore-placement': false,
              },
              paint: { 'text-color': '#333333', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
            }));
          mapStyle = {
            version: 8,
            glyphs: localGlyphs,
            sources: {
              mbtiles: {
                type: 'vector',
                tiles: [tileUrl],
                minzoom: Number(profile.minZoom) || 0,
                maxzoom: Number(profile.maxZoom) || 14,
                attribution: profile.attribution || '© OpenStreetMap contributors',
                ...(Array.isArray(profile.bounds) && profile.bounds.length === 4 ? { bounds: profile.bounds } : {}),
              },
            },
            layers,
          };
        } else {
          mapStyle = styleCustom({
            tiles: [tileUrl],
            minZoom: Number.isFinite(Number(profile.minZoom)) ? Number(profile.minZoom) : undefined,
            maxZoom: Number.isFinite(Number(profile.maxZoom)) ? Number(profile.maxZoom) : undefined,
            attribution: profile.attribution || 'ذخیره‌شده روی سرور',
            tileSize: Number(profile.tileSize) || 256,
          });
        }
        return {
          id: `mbtiles-${profile.id}`,
          title: `${profile.name || 'نقشه آفلاین'} (MBTiles)`,
          style: mapStyle,
          available: true,
          offline: true,
          mbtiles: true,
        };
      })
    : []), [mbtilesMaps, canUseCustomMaps]);

  return useMemo(
    () => [
      ...savedMapStyles,
      ...offlineMapStyles,
      ...mbtilesMapStyles,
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
      savedMapStyles,
      offlineMapStyles,
      mbtilesMapStyles,
    ],
  );
};
