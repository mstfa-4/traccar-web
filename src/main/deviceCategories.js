import dayjs from 'dayjs';

/*
 * دسته‌بندی وضعیت دستگاه‌ها برای فیلتر کنار لیست ردیاب‌ها (requirement #1).
 * ترتیب و عنوان فیلترها دقیقاً مطابق درخواست کاربر است:
 *  ۱) همه دستگاه‌ها — تمام دستگاه‌های موجود در دیتابیس با هر وضعیتی
 *  ۲) آنلاین — مجموع دسته‌های درحال حرکت، درجا و خاموش
 *  ۳) درحال حرکت    — وضعیت برابر «روشن (درحال حرکت)»
 *  ۴) درجا          — وضعیت برابر «روشن (درجا)»
 *  ۵) خاموش         — اتصال برقرار بوده و دستگاه فقط خاموش است
 *  ۶) آفلاین        — ارتباط با سرور بیش از ۲۴ ساعت قطع شده است
 *  ۷) بدون موقعیت   — طی ۲۴ ساعت گذشته هیچ موقعیتی برای سرور ارسال نشده است
 *  ۸) بدون موقعیت اولیه — تاکنون حتی یک رکورد موقعیت برای سرور ارسال نشده است
 *
 * دسته‌بندی‌های پایه انحصاری هستند و بر اساس اولویت زیر تعیین می‌شوند؛ «آنلاین»
 * یک فیلتر تجمیعی روی سه گروه moving / idle / engineOff است و دسته پایه مستقل نیست:
 *  1) neverPositioned  — بدون موقعیت اولیه: هنوز هیچ رکورد موقعیتی دریافت نشده است
 *  2) disconnected     — آفلاین: آخرین ارتباط با سرور بیش از ۲۴ ساعت قبل بوده است
 *  3) noPosition       — بدون موقعیت: ارتباط برقرار است ولی آخرین موقعیت قدیمی‌تر از ۲۴ ساعت است
 *  4) moving           — درحال حرکت
 *  5) engineOff        — خاموش
 *  6) idle             — درجا
 *  7) none             — هیچ‌کدام (تنها در «همه دستگاه‌ها» دیده می‌شود)
 *
 * چهار دسته آخر از resolveDeviceStatus خوانده می‌شوند تا فیلترهای rail دقیقاً با
 * مقدار ستون «وضعیت» جدول دستگاه‌ها (روشن درحال حرکت / روشن درجا / خاموش / آفلاین)
 * هماهنگ بمانند.
 */

export const OFFLINE_THRESHOLD_HOURS = 24;

const THRESHOLD_MS = OFFLINE_THRESHOLD_HOURS * 3600 * 1000;

export const deviceCategoryKeys = [
  'all',
  'online',
  'moving',
  'idle',
  'engineOff',
  'disconnected',
  'noPosition',
  'neverPositioned',
];

/*
 * رنگ مناسب هر دکمه فیلتر بر اساس وضعیتی که نشان می‌دهد (requirement #1).
 * رنگ‌ها با نقطه رنگی ستون «وضعیت» در جدول دستگاه‌ها هماهنگ هستند:
 *  all → رنگ اصلی تم، online → آبی، moving → سبز، idle → نارنجی، engineOff → قرمز،
 *  disconnected → خاکستری (آفلاین بیش از ۲۴ ساعت)، noPosition → آبی،
 *  neverPositioned → رنگ ثانویه تم
 */
export const deviceCategoryColorKeys = {
  all: 'primary',
  online: 'info',
  moving: 'success',
  idle: 'warning',
  engineOff: 'error',
  disconnected: 'neutral',
  noPosition: 'info',
  neverPositioned: 'secondary',
};

export const classifyDevice = (device, position, nowMs = Date.now()) => {
  const fixTime = position?.fixTime ? dayjs(position.fixTime).valueOf() : null;
  // بدون موقعیت اولیه: تاکنون حتی یک رکورد موقعیت برای سرور ارسال نشده است
  if (fixTime == null) {
    return 'neverPositioned';
  }
  const lastUpdate = device.lastUpdate ? dayjs(device.lastUpdate).valueOf() : null;
  // آفلاین: آخرین ارتباط با سرور بیش از ۲۴ ساعت قبل بوده است
  if (lastUpdate == null || nowMs - lastUpdate > THRESHOLD_MS) {
    return 'disconnected';
  }
  // بدون موقعیت: ارتباط برقرار است ولی طی ۴۸ ساعت گذشته هیچ موقعیتی ارسال نشده است
  if (nowMs - fixTime > THRESHOLD_MS) {
    return 'noPosition';
  }
  const status = resolveDeviceStatus(device, position, nowMs);
  if (status === 'moving') {
    return 'moving';
  }
  if (status === 'off') {
    return 'engineOff';
  }
  if (status === 'idle') {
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
    if (Object.prototype.hasOwnProperty.call(counts, category)) {
      counts[category] += 1;
    }
  });
  // «آنلاین» دقیقاً مجموع درحال حرکت + درجا + خاموش است.
  counts.online = counts.moving + counts.idle + counts.engineOff;
  return counts;
};

export const categoryMatches = (device, position, category, nowMs = Date.now()) => {
  if (category === 'all') {
    return true;
  }
  const resolvedCategory = classifyDevice(device, position, nowMs);
  if (category === 'online') {
    return ['moving', 'idle', 'engineOff'].includes(resolvedCategory);
  }
  return resolvedCategory === category;
};

/*
 * وضعیت یکپارچه دستگاه برای «ستون وضعیت» لیست ردیاب‌ها.
 * وضعیت‌ها به چهار حالت زیر محدود می‌شوند:
 *  moving  — روشن (درحال حرکت): دستگاه آنلاین است و در حال حرکت است
 *  idle    — روشن (درجا): دستگاه آنلاین است ولی حرکت نمی‌کند
 *  off     — خاموش: سوییچ/موتور بسته است یا دستگاه در ۲۴ ساعت اخیر ارتباط داشته
 *            ولی اکنون داده‌ای ارسال نمی‌کند
 *  offline — آفلاین: ارتباط دستگاه به‌کلی پیش از ۲۴ ساعت قطع شده است (یا هرگز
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
  // ارتباط در ۲۴ ساعت اخیر بوده ولی اکنون دستگاه داده‌ای نمی‌فرستد
  return 'off';
};
