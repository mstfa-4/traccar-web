import { parse, stringify } from 'wellknown';
import turfCircle from '@turf/circle';
import gcoord from 'gcoord';
import { map } from './MapView';

/*
 * توابع تصویر به iconUtil.js منتقل شدند (requirement #2 - سرعت) و از این
 * محل برای سازگاری با سایر مصرف‌کنندگان دوباره صادر می‌شوند.
 */
export { loadImage, prepareIcon } from './iconUtil';

const coordinateSystem = (id) => {
  switch (id) {
    case 'gcj02':
      return gcoord.GCJ02;
    default:
      return gcoord.WGS84;
  }
};

export const toMapCoordinates = (longitude, latitude) =>
  map.coordinateSystem
    ? gcoord.transform([longitude, latitude], gcoord.WGS84, coordinateSystem(map.coordinateSystem))
    : [longitude, latitude];

export const fromMapCoordinates = (longitude, latitude) =>
  map.coordinateSystem
    ? gcoord.transform([longitude, latitude], coordinateSystem(map.coordinateSystem), gcoord.WGS84)
    : [longitude, latitude];

const transformGeometry = (geometry, from, to) =>
  gcoord.transform(structuredClone(geometry), from, to);

/*
 * کاهش اندازه نوشته‌های استایل پایه نقشه (requirement #2): در استایل‌های
 * برداری (مانند openFreeMap و LocationIQ) اندازه متن همه لایه‌های symbol پس
 * از بارگذاری استایل با ضریب یکسان کوچک می‌شود؛ اندازه‌ها به‌صورت عدد یا
 * عبارت interpolate مبتنی بر zoom هستند و در هر دو حالت مقادیر مقیاس می‌شوند.
 * استایل‌های رستری (مانند Google و OSM) نوشته‌ها را داخل تصویر کاشی‌ها دارند
 * و از این طریق قابل تغییر نیستند. لایه‌های متنی خود برنامه (نام دستگاه‌ها،
 * خوشه‌ها، حصارها و ...) با مقادیر کوچک‌تر تعریف شده‌اند و توسط این تابع
 * پردازش نمی‌شوند؛ بنابراین دو بار کوچک نمی‌شوند.
 */
const scaleTextSizeValue = (value, factor) => {
  if (typeof value === 'number') {
    return Math.max(1, Math.round(value * factor));
  }
  if (Array.isArray(value) && value[0] === 'interpolate') {
    const scaled = [...value];
    for (let i = 4; i < scaled.length; i += 2) {
      if (typeof scaled[i] === 'number') {
        scaled[i] = Math.max(1, Math.round(scaled[i] * factor));
      }
    }
    return scaled;
  }
  return value;
};

export const scaleMapStyleTextSize = (mapInstance, factor = 0.8) => {
  try {
    const style = mapInstance.getStyle();
    (style.layers ?? []).forEach((layer) => {
      if (layer.type === 'symbol' && layer.layout?.['text-size'] !== undefined) {
        mapInstance.setLayoutProperty(
          layer.id,
          'text-size',
          scaleTextSizeValue(layer.layout['text-size'], factor),
        );
      }
    });
  } catch (error) {
    console.warn('scaleMapStyleTextSize failed', error);
  }
};

export const reverseCoordinates = (it) => {
  if (!it) {
    return it;
  }
  if (Array.isArray(it)) {
    if (it.length === 2 && typeof it[0] === 'number' && typeof it[1] === 'number') {
      return [it[1], it[0]];
    }
    return it.map((it) => reverseCoordinates(it));
  }
  return {
    ...it,
    coordinates: reverseCoordinates(it.coordinates),
  };
};

export const geofenceToFeature = (theme, item) => {
  const properties = {
    name: item.name,
    color: item.attributes?.color || theme.palette.geometry.main,
    width: item.attributes?.mapLineWidth || 2,
    opacity: item.attributes?.mapLineOpacity || 1,
  };
  const emptyFeature = () => ({
    id: item.id,
    type: 'Feature',
    geometry: { type: 'Polygon', coordinates: [] },
    properties,
  });

  /*
   * حصار بدون ناحیه (area خالی/null) یا با WKT نامعتبر در ویرایشگر نقشه
   * قابل نمایش نیست؛ قبلاً item.area.indexOf و عبور null از parse باعث
   * استثنای زمان اجرا و از کار افتادن کل نقشه/ویرایشگر می‌شد. اکنون یک
   * Polygon تهی برگردانده می‌شود تا فهرست و لایه‌های نقشه پایدار بمانند.
   */
  if (!item.area) {
    return emptyFeature();
  }

  let geometry;
  if (item.area.indexOf('CIRCLE') > -1) {
    const coordinates = item.area
      .replace(/CIRCLE|\(|\)|,/g, ' ')
      .trim()
      .split(/ +/);
    const options = { steps: 32, units: 'meters' };
    const polygon = turfCircle(
      toMapCoordinates(Number(coordinates[1]), Number(coordinates[0])),
      Number(coordinates[2]),
      options,
    );
    geometry = polygon.geometry;
  } else {
    // wellknown برای WKT نامعتبر null برمی‌گرداند (بدون پرتاب استثنا).
    const parsed = parse(item.area);
    if (!parsed || !parsed.coordinates) {
      return emptyFeature();
    }
    geometry = reverseCoordinates(parsed);
    if (map.coordinateSystem) {
      geometry = transformGeometry(geometry, gcoord.WGS84, coordinateSystem(map.coordinateSystem));
    }
  }
  return {
    id: item.id,
    type: 'Feature',
    geometry,
    properties,
  };
};

export const geometryToArea = (geometry) => {
  const normalized = map.coordinateSystem
    ? transformGeometry(geometry, coordinateSystem(map.coordinateSystem), gcoord.WGS84)
    : geometry;
  return stringify(reverseCoordinates(normalized));
};

export const findFonts = (map) => {
  // getStyle() قبل از بارگذاری کامل سبک می‌تواند undefined برگرداند و
  // برخی سبک‌های سفارشی فیلد glyphs ندارند؛ در این حالت‌ها قبلاً برنامه با
  // خطای «Cannot read properties of undefined (reading 'startsWith')» متوقف می‌شد.
  const glyphs = map.getStyle()?.glyphs || '';
  if (glyphs.startsWith('https://api.os.uk')) {
    return ['Source Sans Pro Regular'];
  }
  return ['Open Sans Regular', 'Arial Unicode MS Regular'];
};
