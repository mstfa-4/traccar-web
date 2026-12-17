import dayjs from 'dayjs';
import duration from 'dayjs/plugin/duration';
import relativeTime from 'dayjs/plugin/relativeTime';
import localizedFormat from 'dayjs/plugin/localizedFormat';

import {
  altitudeFromMeters,
  altitudeUnitString,
  distanceFromMeters,
  distanceUnitString,
  speedFromKnots,
  speedUnitString,
  volumeFromLiters,
  volumeUnitString,
} from './converter';
import { prefixString } from './stringUtils';
import { TEHRAN_TIME_ZONE } from './tehranTime';

dayjs.extend(duration);
dayjs.extend(relativeTime);
dayjs.extend(localizedFormat);

// All dates are displayed in the Persian (Jalali/Shamsi) calendar with Persian digits.
const jalaliLocale = 'fa-IR-u-ca-persian-nu-arabext';
const DISPLAY_TIME_ZONE = TEHRAN_TIME_ZONE;

const persianDigits = (value) => String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

export const formatRelativeTime = (value) => (value ? persianDigits(dayjs(value).fromNow()) : '');

export const formatBoolean = (value, t) => (value ? t('sharedYes') : t('sharedNo'));

export const formatNumber = (value, precision = 1) => Number(value.toFixed(precision));

export const formatPercentage = (value) => `${value}%`;

export const formatTemperature = (value) => `${value.toFixed(1)}°C`;

export const formatVoltage = (value, t) => `${value.toFixed(2)} ${t('sharedVoltAbbreviation')}`;

export const formatEnergy = (value, t) =>
  `${value.toFixed(2)} ${t('sharedKilowattHourAbbreviation')}`;

export const formatConsumption = (value, t) =>
  `${value.toFixed(2)} ${t('sharedLiterPerHourAbbreviation')}`;

/*
 * نمایش زمان‌های منبع «دستگاه» (fixTime / deviceTime):
 *
 * ردیاب‌های این سامانه ساعت محلی تهران را ارسال می‌کنند و سرور آن را بدون
 * تبدیل منطقه‌ای به‌صورت UTC ذخیره می‌کند؛ یعنی مقدار ذخیره‌شده «خودِ ساعت
 * دیواری تهران» است. اگر این مقدار با formatTime (که +03:30 اعمال می‌کند)
 * نمایش داده شود، آفست تهران دو بار اضافه می‌شود و ساعت ۳:۳۰ جلوتر از
 * ساعت اصلی نمایش داده می‌شود — همان خطایی که در پیشخوان، نقشه، صفحه
 * موقعیت، گزارش ترکیبی و بازپخش دیده می‌شد.
 *
 * زمان‌های منبع «سرور» (serverTime / lastUpdate / زمان اعلان‌ها) لحظه‌های
 * واقعی UTC هستند و باید همچنان با formatTime (تبدیل به تهران) نمایش
 * داده شوند.
 */
const formatWithTimeZone = (value, format, timeZone) => {
  if (value) {
    const d = dayjs(value).toDate();
    const dateConfig = {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    };
    const minuteConfig = {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    };
    const secondConfig = { ...minuteConfig, second: '2-digit' };
    switch (format) {
      case 'date':
        return d.toLocaleDateString(jalaliLocale, dateConfig);
      case 'time':
        return d.toLocaleTimeString(jalaliLocale, secondConfig);
      case 'minutes':
        return d.toLocaleString(jalaliLocale, { ...dateConfig, ...minuteConfig });
      default:
        return d.toLocaleString(jalaliLocale, { ...dateConfig, ...secondConfig });
    }
  }
  return '';
};

export const formatTime = (value, format) => formatWithTimeZone(value, format, DISPLAY_TIME_ZONE);

/*
 * زمان‌های ارسالی خود دستگاه (fixTime / deviceTime و زمان‌های گزارش که از
 * fixTime محاسبه می‌شوند: شروع/پایان سفر، توقف، خلاصه، عملکرد و رخدادهای
 * مبتنی بر موقعیت). مقدار ذخیره‌شده همان ساعت دیواری تهران است، پس فیلدهای
 * همان لحظه بدون هیچ آفست اضافی نمایش داده می‌شوند.
 */
export const formatDeviceTime = (value, format) => formatWithTimeZone(value, format, 'UTC');

/*
 * زمان رخدادها: رخدادهای مبتنی بر موقعیت (با positionId) از ساعت دستگاه و
 * رخدادهای سروری (مانند آنلاین/آفلاین شدن) از ساعت سرور ساخته می‌شوند.
 */
export const formatEventTime = (event, format = 'seconds') =>
  event?.positionId
    ? formatDeviceTime(event.eventTime, format)
    : formatTime(event?.eventTime, format);

export const formatStatus = (value, t) => t(prefixString('deviceStatus', value));

/*
 * وضعیت یکپارچه دستگاه (requirement #3): کلیدهای moving / idle / off / offline
 * که از resolveDeviceStatus در src/main/deviceCategories.js دریافت می‌شود.
 */
export const formatDeviceStatus = (status, t) => t(prefixString('deviceStatus', status));

/*
 * رنگ وضعیت دستگاه (requirement #1 و #3):
 *  روشن (درحال حرکت) → سبز (success)، روشن (درجا) → نارنجی (warning)،
 *  ارتباط دارد ولی خاموش است → قرمز (error)،
 *  آفلاین بیش از ۲۴ ساعت → خاکستری (neutral).
 * کلیدها از resolveDeviceStatus در src/main/deviceCategories.js دریافت می‌شود.
 */
export const getDeviceStatusColor = (status) => {
  switch (status) {
    case 'moving':
      return 'success';
    case 'idle':
      return 'warning';
    case 'off':
      return 'error';
    case 'offline':
      return 'neutral';
    default:
      return 'neutral';
  }
};

export const formatAlarm = (value, t) => {
  if (value) {
    return value
      .split(',')
      .map((alarm) => t(prefixString('alarm', alarm)))
      .join(', ');
  }
  return '';
};

export const formatCourse = (value) => {
  const courseValues = [
    '\u2191',
    '\u2197',
    '\u2192',
    '\u2198',
    '\u2193',
    '\u2199',
    '\u2190',
    '\u2196',
  ];
  let normalizedValue = (value + 45 / 2) % 360;
  if (normalizedValue < 0) {
    normalizedValue += 360;
  }
  return courseValues[Math.floor(normalizedValue / 45)];
};

export const formatDistance = (value, unit, t) =>
  `${distanceFromMeters(value, unit).toFixed(2)} ${distanceUnitString(unit, t)}`;

export const formatAltitude = (value, unit, t) =>
  `${altitudeFromMeters(value, unit).toFixed(2)} ${altitudeUnitString(unit, t)}`;

export const formatSpeed = (value, unit, t) =>
  `${speedFromKnots(value, unit).toFixed(2)} ${speedUnitString(unit, t)}`;

export const formatVolume = (value, unit, t) =>
  `${volumeFromLiters(value, unit).toFixed(2)} ${volumeUnitString(unit, t)}`;

export const formatNumericHours = (value, t) => {
  const hours = Math.floor(value / 3600000);
  const minutes = Math.floor((value % 3600000) / 60000);
  /*
   * برای مدت‌های کمتر از یک دقیقه (مثلاً حرکت‌های چندثانیه‌ای ماشین‌آلات
   * سنگین) نمایش «۰ ساعت ۰ دقیقه» گمراه‌کننده است؛ در این حالت مقدار به
   * ثانیه نمایش داده می‌شود.
   */
  if (hours === 0 && minutes === 0) {
    const seconds = Math.floor((value % 60000) / 1000);
    return `${seconds} ${t('sharedSecondAbbreviation')}`;
  }
  return `${hours} ${t('sharedHourAbbreviation')} ${minutes} ${t('sharedMinuteAbbreviation')}`;
};

/*
 * نمایش مدت‌زمان (میلی‌ثانیه) به‌صورت «ساعت:دقیقه:ثانیه» با ارقام فارسی؛
 * برای فیلدهای عملکرد روزانه پیشخوان (حرکت، درجا، توقف، بدون داده و ...).
 */
export const formatDuration = (value) => {
  if (value == null) {
    return '';
  }
  const durationObject = dayjs.duration(Math.max(0, value));
  const pad = (n) => String(n).padStart(2, '0');
  const text = `${pad(Math.floor(durationObject.asHours()))}:${pad(durationObject.minutes())}:${pad(
    durationObject.seconds(),
  )}`;
  return text.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
};

export const formatCoordinate = (key, value, unit) => {
  let hemisphere;
  let degrees;
  let minutes;
  let seconds;

  if (key === 'latitude') {
    hemisphere = value >= 0 ? 'N' : 'S';
  } else {
    hemisphere = value >= 0 ? 'E' : 'W';
  }

  switch (unit) {
    case 'ddm': {
      const totalMinuteThousandths = Math.round(Math.abs(value) * 60000);
      degrees = Math.floor(totalMinuteThousandths / 60000);
      minutes = (totalMinuteThousandths % 60000) / 1000;
      return `${degrees}° ${minutes.toFixed(3)}' ${hemisphere}`;
    }
    case 'dms': {
      const totalSeconds = Math.round(Math.abs(value) * 3600);
      degrees = Math.floor(totalSeconds / 3600);
      minutes = Math.floor((totalSeconds % 3600) / 60);
      seconds = totalSeconds % 60;
      return `${degrees}° ${minutes}' ${seconds}" ${hemisphere}`;
    }
    default:
      return `${value.toFixed(5)}°`;
  }
};

export const formatAddress = (position, unit) => {
  if (position.address) {
    return position.address;
  }
  const formattedLatitude = formatCoordinate('latitude', position.latitude, unit);
  const formattedLongitude = formatCoordinate('longitude', position.longitude, unit);
  return `${formattedLatitude}, ${formattedLongitude}`;
};

export const getStatusColor = (status) => {
  switch (status) {
    case 'online':
      return 'success';
    case 'offline':
      return 'error';
    case 'unknown':
    default:
      return 'neutral';
  }
};

export const getBatteryStatus = (batteryLevel) => {
  if (batteryLevel >= 70) {
    return 'success';
  }
  if (batteryLevel > 30) {
    return 'warning';
  }
  return 'error';
};

export const formatNotificationTitle = (t, notification, includeId) => {
  if (notification.description) {
    return notification.description;
  }
  let title = t(prefixString('event', notification.type));
  if (notification.type === 'alarm') {
    const alarmString = notification.attributes?.alarms;
    if (alarmString) {
      const alarms = alarmString.split(',');
      if (alarms.length > 1) {
        title += ` (${alarms.length})`;
      } else {
        title += ` ${formatAlarm(alarms[0], t)}`;
      }
    }
  }
  if (includeId) {
    title += ` [${notification.id}]`;
  }
  return title;
};
