/*
 * ابزارهای مشترک «به وقت تهران»:
 *
 * نمایش تمام تاریخ‌ها در برنامه باید بر مبنای منطقه زمانی تهران
 * (Asia/Tehran, +03:30) باشد — مستقل از منطقه زمانی مرورگر کاربر.
 * این ماژول تنها مرجع تبدیل زمان در برنامه است:
 *
 *  - tehranWallTime(instant)      → اجزای تقویمی ساعت دیواری تهران
 *  - tehranTimeToInstant(...)     → برعکسِ بالا (ساعت دیواری تهران → لحظه UTC)
 *  - tehranStartOfDay / tehranEndOfDay → مرزهای دقیق «روز» به وقت تهران
 *  - tehranShiftedDate(instant)   → شیء Date که فیلدهای محلی‌اش برابر
 *                                   ساعت دیواری تهران است (برای تبدیل جلالی)
 *
 * منطقه زمانی ایران از سال ۲۰۲۲ ساعت تابستانی ندارد (+03:30 ثابت)؛ اما برای
 * تاریخ‌های تاریخی قدیمی‌تر (قبل از لغو DST) آفست از طریق Intl به‌صورت
 * پویا محاسبه می‌شود تا نتایج تاریخی هم دقیق بمانند.
 */

export const TEHRAN_TIME_ZONE = 'Asia/Tehran';

const wallTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TEHRAN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const toNumber = (value) => Number(value);

/*
 * اجزای ساعت دیواری تهران برای یک لحظه (epoch ms): سال/ماه/روز/ساعت/دقیقه/ثانیه میلادی.
 */
export const tehranWallTime = (value) => {
  const instant = value instanceof Date ? value.getTime() : new Date(value).getTime();
  const parts = wallTimeFormatter.formatToParts(
    new Date(Number.isFinite(instant) ? instant : Date.now()),
  );
  const result = {};
  parts.forEach((part) => {
    if (part.type !== 'literal') {
      result[part.type] = toNumber(part.value);
    }
  });
  return {
    year: result.year,
    month: result.month,
    day: result.day,
    hour: result.hour === 24 ? 0 : result.hour,
    minute: result.minute,
    second: result.second,
  };
};

/*
 * آفست تهران (دقیقه) در یک لحظه مشخص؛ مثلاً ۲۱۰ برای +03:30.
 */
export const tehranOffsetMinutes = (value) => {
  const instant = value instanceof Date ? value.getTime() : new Date(value).getTime();
  const wall = tehranWallTime(instant);
  const asUTC = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return Math.round((asUTC - instant) / 60000);
};

/*
 * تبدیل ساعت دیواری تهران (اعداد میلادی) به لحظه UTC.
 * برای پوشش آفست‌های تاریخی (قبل از لغو DST در ۲۰۲۲) آفست با تکرار
 * دو مرحله‌ای همگرا می‌شود.
 */
export const tehranTimeToInstant = (year, month, day, hour = 0, minute = 0, second = 0) => {
  const wallAsUTC = Date.UTC(year, month - 1, day, hour, minute, second);
  let guess = wallAsUTC - 210 * 60000;
  for (let index = 0; index < 3; index += 1) {
    const candidate = wallAsUTC - tehranOffsetMinutes(guess) * 60000;
    if (candidate === guess) {
      break;
    }
    guess = candidate;
  }
  return guess;
};

/*
 * شیء Dateای که فیلدهای «محلی» آن برابر ساعت دیواری تهران است؛ مناسب برای
 * توابعی مثل toJalaali که از getFullYear/getMonth/getDate می‌خوانند.
 *
 * نکته صحت: آفستِ مرورگر باید در فرمول لحاظ شود. «لحظه + آفست تهران» فقط
 * در مرورگرهایی که UTC هستند فیلدهای محلی درستی می‌دهد؛ در مرورگری که خودش
 * در تهران است نتیجه ۳:۳۰ ساعت جلوتر از ساعت دیواری تهران می‌افتد و برای
 * مقادیر پایان روز (۲۳:۵۹) تاریخ به روز بعد می‌لغزد — علتِ خطای فیلد «تا»
 * در صفحه بازپخش که یک روز جلوتر نمایش داده می‌شد.
 *
 * فرمول صحیح: شیفت = لحظه + (آفست تهران + getTimezoneOffset مرورگر).
 * getTimezoneOffset دقیقه‌های غرب UTC را برمی‌گرداند (در تهران ۲۱۰+ و در
 * UTC صفر)؛ با این جمع، فیلدهای محلی نتیجه در «هر» منطقه‌ی زمانی مرورگر
 * دقیقاً برابر ساعت دیواری تهران می‌شود.
 */
export const tehranShiftedDate = (value) => {
  const instant = value instanceof Date ? value.getTime() : new Date(value).getTime();
  const browserOffsetMinutes = new Date(instant).getTimezoneOffset();
  return new Date(instant + (tehranOffsetMinutes(instant) + browserOffsetMinutes) * 60000);
};

/*
 * برعکس tehranShiftedDate: تبدیل Date شیفت‌خورده (فیلدهای محلی = ساعت
 * دیواری تهران) به لحظه واقعی UTC.
 */
export const instantFromShiftedDate = (date) =>
  new Date(
    tehranTimeToInstant(
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    ) + date.getMilliseconds(),
  );

/*
 * شروع «امروز» به وقت تهران (نیمه‌شب تهران) به‌صورت ISO برای ارسال به سرور.
 */
export const tehranStartOfDay = (value = new Date()) => {
  const wall = tehranWallTime(value);
  return new Date(tehranTimeToInstant(wall.year, wall.month, wall.day, 0, 0, 0));
};

/*
 * پایان «امروز» به وقت تهران (۲۳:۵۹:۵۹.۹۹۹) به‌صورت Date.
 */
export const tehranEndOfDay = (value = new Date()) => {
  const wall = tehranWallTime(value);
  return new Date(tehranTimeToInstant(wall.year, wall.month, wall.day, 23, 59, 59) + 999);
};

/*
 * ---------------------------------------------------------------------------
 * رمزگذاری بازه‌های پرس‌وجوی سروری (رفع شیفت ۳:۵۰ ساعتی گزارش‌ها):
 *
 * ساعت fixTime ردیاب‌ها در پایگاه داده «ساعت دیواری تهران» است که بدون تبدیل
 * منطقه‌ای و به‌صورت شبه‌UTC ذخیره شده (مستندشده در formatter.js). در مقابل،
 * tehranTimeToInstant لحظهٔ «واقعی» UTC برمی‌گرداند (با کسر ۳:۳۰). اگر مرزهای
 * «از/تا» با لحظهٔ واقعی به سرور فرستاده شوند، پنجره‌ی جست‌وجو ۳:۳۰ ساعت
 * عقب می‌افتد: داده‌های عصر دیروز (۲۰:۳۰ به بعد) وارد «امروز» می‌شوند و
 * داده‌های بعدازظهر امروز (۲۰:۳۰ به بعد) از آن حذف می‌شوند — علت نادرستی
 * «عملکرد امروز» در پیشخوان و ناکارآمدی فیلد «تا» در بازپخش.
 *
 * راه‌حل: مرزها باید در همان فضای ذخیره‌سازی fixTime فرستاده شوند؛ یعنی
 * «ساعت دیواری تهران به‌صورت UTC خام» (بدون هیچ آفست). توابع زیر همین تبدیل
 * را انجام می‌دهند و خروجی ISO آن‌ها مستقیماً در پرس‌وجوهای سروری به کار
 * می‌رود (ReportFilter و پیشخوان).
 */
export const wallAsUtc = (year, month, day, hour = 0, minute = 0, second = 0, ms = 0) =>
  new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));

/*
 * شروع «روز» به وقت تهران در فضای شبه‌UTC (۰۰:۰۰ دیواری). ورودی می‌تواند
 * ISO لحظهٔ واقعی یا خودِ مقدار شبه‌UTC باشد.
 */
export const tehranDayStartAsUtc = (value = new Date()) => {
  const wall = tehranWallTime(value);
  return wallAsUtc(wall.year, wall.month, wall.day, 0, 0, 0, 0);
};

/*
 * پایان «روز» به وقت تهران در فضای شبه‌UTC (۲۳:۵۹:۵۹.۹۹۹ دیواری).
 */
export const tehranDayEndAsUtc = (value = new Date()) => {
  const wall = tehranWallTime(value);
  return wallAsUtc(wall.year, wall.month, wall.day, 23, 59, 59, 999);
};

/*
 * «اکنون» به وقت تهران در فضای شبه‌UTC؛ برای مرز پایانی پرس‌وجوهای «تا
 * همین لحظه» (مثل عملکرد امروزِ پیشخوان).
 */
export const tehranNowAsUtc = (value = new Date()) => {
  const wall = tehranWallTime(value);
  return wallAsUtc(
    wall.year,
    wall.month,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second,
    value instanceof Date ? value.getMilliseconds() : new Date(value).getMilliseconds(),
  );
};
