import dayjs from 'dayjs';

/*
 * دسته‌بندی وضعیت دستگاه‌ها برای فیلتر کنار لیست ردیاب‌ها (requirement #1).
 * دسته‌ها به‌صورت انحصاری و بر اساس اولویت زیر تعیین می‌شوند:
 *  1) neverPositioned  — تاکنون بدون موقعیت: هنوز هیچ موقعیتی ارسال نشده است
 *  2) disconnected     — قطع: آخرین ارتباط بیش از ۴۸ ساعت قبل بوده است
 *  3) noPosition       — بدون موقعیت: ارتباط برقرار است ولی موقعیت بیش از ۴۸ ساعت تغییری نکرده است
 *  4) moving           — در حال حرکت: سوییچ باز و دستگاه در حال حرکت است
 *  5) engineOff        — خاموش: سوییچ بسته است (موتور خاموش)
 *  6) idle             — درجا: سوییچ باز است ولی دستگاه حرکت نمی‌کند
 *  7) none             — هیچ‌کدام (تنها در «همه دستگاه‌ها» دیده می‌شود)
 */

export const OFFLINE_THRESHOLD_HOURS = 48;

const THRESHOLD_MS = OFFLINE_THRESHOLD_HOURS * 3600 * 1000;

export const deviceCategoryKeys = [
  'all',
  'moving',
  'engineOff',
  'idle',
  'disconnected',
  'noPosition',
  'neverPositioned',
];

export const classifyDevice = (device, position, nowMs = Date.now()) => {
  const fixTime = position?.fixTime ? dayjs(position.fixTime).valueOf() : null;
  if (fixTime == null) {
    return 'neverPositioned';
  }
  const lastUpdate = device.lastUpdate ? dayjs(device.lastUpdate).valueOf() : null;
  if (lastUpdate == null) {
    return 'neverPositioned';
  }
  if (nowMs - lastUpdate > THRESHOLD_MS) {
    return 'disconnected';
  }
  if (nowMs - fixTime > THRESHOLD_MS) {
    return 'noPosition';
  }
  const motion = position?.attributes?.motion === true;
  const ignition = position?.attributes?.ignition;
  if (motion) {
    return 'moving';
  }
  if (ignition === false) {
    return 'engineOff';
  }
  if (ignition === true) {
    return 'idle';
  }
  return 'none';
};

// تعداد دستگاه‌های هر دسته بر اساس کل دستگاه‌های کاربر (مستقل از جستجوی متنی)
export const deviceCategoryCounts = (devices, positions, nowMs = Date.now()) => {
  const counts = Object.fromEntries(deviceCategoryKeys.map((key) => [key, 0]));
  const items = Object.values(devices);
  counts.all = items.length;
  items.forEach((device) => {
    const category = classifyDevice(device, positions[device.id], nowMs);
    if (counts.hasOwnProperty(category)) {
      counts[category] += 1;
    }
  });
  return counts;
};

export const categoryMatches = (device, position, category, nowMs = Date.now()) =>
  category === 'all' || classifyDevice(device, position, nowMs) === category;

/*
 * وضعیت یکپارچه دستگاه برای «ستون وضعیت» لیست ردیاب‌ها (requirement #3).
 * وضعیت‌ها به چهار حالت زیر محدود می‌شوند:
 *  moving  — روشن (درحال حرکت): دستگاه آنلاین است و در حال حرکت است
 *  idle    — روشن (درجا): دستگاه آنلاین است ولی حرکت نمی‌کند
 *  off     — خاموش: سوییچ/موتور بسته است یا دستگاه در ۴۸ ساعت اخیر ارتباط داشته
 *            ولی اکنون داده‌ای ارسال نمی‌کند
 *  offline — آفلاین: ارتباط دستگاه به‌کلی پیش از ۴۸ ساعت قطع شده است (یا هرگز
 *            ارتباطی برقرار نشده است)
 */
export const deviceStatusKeys = ['moving', 'idle', 'off', 'offline'];

export const resolveDeviceStatus = (device, position, nowMs = Date.now()) => {
  const lastUpdate = device.lastUpdate ? dayjs(device.lastUpdate).valueOf() : null;
  if (lastUpdate == null || nowMs - lastUpdate > THRESHOLD_MS) {
    return 'offline';
  }
  if (device.status === 'online') {
    if (position?.attributes?.motion === true) {
      return 'moving';
    }
    if (position?.attributes?.ignition === false) {
      return 'off';
    }
    return 'idle';
  }
  // ارتباط در ۴۸ ساعت اخیر بوده ولی اکنون دستگاه داده‌ای نمی‌فرستد
  return 'off';
};
