/*
 * تنظیمات «صفحه بارگذاری» ورود (requirement #4 و #5).
 *
 * مدیر در تنظیمات/سرور برای هر پلتفرم (ویندوز / موبایل) فایل GIF یا MP4 و
 * مدت پخش را انتخاب می‌کند. این مقادیر در ویژگی‌های (attributes) خود سرور
 * ذخیره می‌شوند و چون endpoint عمومی «api/server» پیش از ورود هم در دسترس
 * است (ServerProvider)، صفحه لاگین بدون هیچ درخواست اضافه‌ای به آن‌ها دسترسی
 * دارد:
 *
 *   loading.windows.file      نام فایل نسخه ویندوز (دسکتاپ)
 *   loading.mobile.file       نام فایل نسخه موبایل
 *   loading.windows.duration  مدت پخش به میلی‌ثانیه (پیش‌فرض 4500 = 4.5s)
 *   loading.mobile.duration   مدت پخش به میلی‌ثانیه (پیش‌فرض 4500 = 4.5s)
 *
 * خود فایل‌ها از طریق سرویس عمومی «api/server/loading/{name}» با هدرهای کش
 * بلندمدت سرو می‌شوند و در Cache API مرورگر هم نگه داشته می‌شوند تا در دفعات
 * بعدی بلافاصله نمایش داده شوند.
 */

const DEFAULT_DURATION_MS = 4500;

const MIN_DURATION_MS = 500;
const MAX_DURATION_MS = 60000;

export const loadingAttributeFile = (platform) => `loading.${platform}.file`;
export const loadingAttributeDuration = (platform) => `loading.${platform}.duration`;

export const isVideoFile = (name) => /\.(mp4|webm)$/i.test(String(name || ''));

/* مدت پخش بر اساس تنظیم مدیر؛ مقدار نامعتبر یا تنظیم‌نشده = 4.5 ثانیه */
export const getLoadingDurationMs = (attributes, platform) => {
  const raw = Number(attributes?.[loadingAttributeDuration(platform)]);
  if (Number.isFinite(raw) && raw >= MIN_DURATION_MS && raw <= MAX_DURATION_MS) {
    return Math.round(raw);
  }
  return DEFAULT_DURATION_MS;
};

/* نام فایل فعال هر پلتفرم؛ خروجی null یعنی انیمیشن پیش‌فرض باندل‌شده پخش شود */
export const getLoadingFileName = (attributes, platform) => {
  const name = attributes?.[loadingAttributeFile(platform)];
  return typeof name === 'string' && name ? name : null;
};
