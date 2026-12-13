/*
 * پیش‌واکشی نشست (requirement #2 - سرعت بارگذاری):
 *
 * تا پیش از این، دریافت `api/server` (در ServerProvider) و دریافت
 * `api/session` (در App) پشت سر هم انجام می‌شد؛ چون App تنها پس از آماده‌شدن
 * سرور رندر می‌شد و درخواست نشست را بعد از آن شروع می‌کرد. با شروع همین
 * درخواست در ابتدای راه‌اندازی برنامه (قبل از رندر React) هر دو درخواست به‌صورت
 * موازی اجرا می‌شوند و یک رفت‌وبرگشت کامل شبکه از زمان بارگذاری اولیه حذف
 * می‌شود.
 *
 * پاسخ هرگز از کش مرورگر خوانده نمی‌شود (cache: 'no-store') و فقط یک بار
 * مصرف می‌شود؛ App پس از مصرف، همان منطق تلاش مجدد قبلی را روی fetch زنده
 * نگه می‌دارد.
 */

let prefetchedSession = null;

/*
 * مسیرهای عمومی (ورود، ثبت‌نام و ...) بیرون از کامپوننت App رندر می‌شوند و
 * در نسخه‌ی اصلی هرگز برایشان درخواست `api/session` ارسال نمی‌شد. سرور
 * Traccar برای استعلام نشستِ کاربرِ واردنشده عمداً ۴۰۴ برمی‌گرداند؛ اگر
 * پیش‌واکشی روی این مسیرها هم اجرا می‌شد، همان خطای 404 در کنسول ظاهر
 * می‌شد که در نسخه‌ی اصلی وجود نداشت. بنابراین پیش‌واکشی فقط روی
 * مسیرهای محافظت‌شده (داخل App) انجام می‌شود.
 */
const PUBLIC_PATHS = ['/login', '/register', '/reset-password', '/change-server'];

const isPublicRoute = () => {
  const basename = new URL(document.baseURI).pathname.replace(/\/+$/, '');
  let { pathname } = window.location;
  if (basename && basename !== '/' && pathname.startsWith(basename)) {
    pathname = pathname.slice(basename.length) || '/';
  }
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
};

const settle = (result) => {
  prefetchedSession = Promise.resolve(result);
  return result;
};

export const startSessionPrefetch = () => {
  if (prefetchedSession || isPublicRoute()) {
    return;
  }
  prefetchedSession = fetch('api/session', { cache: 'no-store' })
    .then(async (response) =>
      settle({
        ok: response.ok,
        status: response.status,
        user: response.ok ? await response.json() : null,
        networkError: false,
      }),
    )
    .catch(() => settle({ ok: false, status: 0, user: null, networkError: true }));
};

/*
 * نتیجه پیش‌واکشی را برمی‌گرداند (فقط بار اول؛ فراخوانی‌های بعدی null
 * می‌گیرند تا منطق تلاش مجدد App روی fetch زنده اجرا شود).
 */
export const consumeSessionPrefetch = () => {
  const promise = prefetchedSession;
  prefetchedSession = null;
  return promise;
};
