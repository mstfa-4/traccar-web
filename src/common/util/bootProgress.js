/*
 * پل ارتباطی React با نوار پیشرفت بارگذاری اولیه (requirement #2).
 *
 * موتور واقعی نوار (رندر، اعداد فارسی، انیمیشن) یک اسکریپت کوچک داخل
 * index.html است که API سراسری window.__bootProgress را در اختیار می‌گذارد:
 *   setTarget(value, label) — جلو بردن نوار به‌همراه متن وضعیت فارسی
 *   finish()               — تکمیل ۱۰۰٪ و محو‌شدن نرم صفحه بارگذاری
 *   fail(message)          — نمایش پیام خطا و محو‌شدن با تأخیر
 *   show()                 — نمایش مجدد صفحه بارگذاری (پس از خطا و تلاش دوباره)
 *
 * همه توابع این ماژول در نبود موتور (مثلاً محیط تست) بی‌خطر no-op هستند.
 */

const bootApi = () => (typeof window !== 'undefined' ? window.__bootProgress : null);

export const bootSetTarget = (value, label) => {
  bootApi()?.setTarget?.(value, label);
};

export const bootFinish = () => {
  bootApi()?.finish?.();
};

export const bootFail = (message) => {
  bootApi()?.fail?.(message);
};

export const bootShow = () => {
  bootApi()?.show?.();
};
