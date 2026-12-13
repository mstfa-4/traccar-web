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

const settle = (result) => {
  prefetchedSession = Promise.resolve(result);
  return result;
};

export const startSessionPrefetch = () => {
  if (prefetchedSession) {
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
