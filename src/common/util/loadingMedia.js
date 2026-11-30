/*
 * مدیریت فایل «صفحه بارگذاری» صفحه ورود (requirement #4 و #5).
 *
 * مدیر در تنظیمات/سرور برای هر پلتفرم (ویندوز / موبایل) یک فایل GIF یا MP4
 * انتخاب می‌کند. نام فایل در ویژگی‌های سرور ذخیره می‌شود و خود فایل از طریق
 * سرویس اختصاصی سرور (LoadingResource) با هدرهای کش بلندمدت بارگذاری می‌شود:
 *   1) api/server/loading/{name} — سرویس اختصاصی (خواندن عمومی pre-login، کش immutable)
 *   2) api/server/file/{name}   — سرویس فایل موجود سرور (fallback)
 *
 * پاسخ دریافتی در Cache API مرورگر ذخیره می‌شود تا در دفعات بعدی صفحه ورود،
 * انیمیشن بدون درخواست شبکه و بلافاصله نمایش داده شود.
 */

const CACHE_NAME = 'traccar-loading-v1';

export const loadingStorageUrls = (name) => [
  `api/server/loading/${encodeURIComponent(name)}`,
  `api/server/file/${encodeURIComponent(name)}`,
];

export const isVideoFile = (name) => /\.mp4$/i.test(name) || /^data:video\//i.test(name);

const toMediaResult = async (response, name) => {
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const kind = isVideoFile(name) || blob.type.startsWith('video/') ? 'video' : 'image';
  // revoke برای آزادسازی حافظه؛ هر resolve یک ObjectURL جدید می‌سازد و بدون
  // revoke، بلاب تا بسته‌شدن تب در حافظه می‌ماند.
  return { url, kind, revoke: () => URL.revokeObjectURL(url) };
};

const cacheResponse = async (url, response) => {
  try {
    if (window.caches) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(url, response.clone());
    }
  } catch {
    // حافظه‌ی کش در بافت‌های ناامن (HTTP) در دسترس نیست؛ بی‌صدا ادامه می‌دهیم
  }
};

const readCached = async (urls) => {
  try {
    if (!window.caches) {
      return null;
    }
    const cache = await caches.open(CACHE_NAME);
    for (const url of urls) {
      const hit = await cache.match(url);
      if (hit) {
        return hit;
      }
    }
  } catch {
    // نادیده گرفتن خطاهای کش
  }
  return null;
};

/*
 * نگاشت نام فایل انتخاب‌شده توسط مدیر به یک URL قابل نمایش:
 * - مقدار data: مستقیماً استفاده می‌شود
 * - در غیر این صورت ابتدا از کش، سپس با بررسی «manifest» سرور و در نهایت از
 *   سرویس‌های سرور خوانده می‌شود
 * خروجی null یعنی فایل در دسترس نیست و باید از انیمیشن پیش‌فرض استفاده شود.
 *
 * رفع خطای کنسول 404/405 صفحه ورود (رفع باگ #1):
 * پیش‌تر نام فایل مستقیماً از سرویس‌ها fetch می‌شد؛ اگر فایل تنظیم‌شده روی دیسک
 * سرور نبود (مثلاً پس از استقرار مجدد و از بین رفتن data/loading)، هر بار ورود
 * یک خطای 404 از آدرس اصلی و یک خطای 405 از آدرس جایگزین در کنسول ثبت می‌شد.
 * اکنون پیش از دریافت فایل باینری، وضعیت وجود فایل از endpoint عمومی
 * «api/server/loading/manifest/{name}» (پاسخ 200 JSON با no-store) پرسیده می‌شود:
 *   - exists=false  → بدون هیچ درخواست باینری، انیمیشن پیش‌فرض پخش می‌شود (بدون خطا)
 *   - exists=true   → فایل از آدرس اصلی خوانده و کش می‌شود (بدون خطا)
 * اگر endpoint manifest در دسترس نباشد (jar سرور قدیمی‌تر)، مثل قبل مستقیماً
 * تلاش می‌کنیم تا سازگاری با نسخه‌های قدیمی سرور حفظ شود.
 */
export const resolveLoadingMedia = async (name) => {
  if (!name) {
    return null;
  }
  if (name.startsWith('data:')) {
    return { url: name, kind: isVideoFile(name) ? 'video' : 'image' };
  }
  const urls = loadingStorageUrls(name);
  const cached = await readCached(urls);
  if (cached) {
    try {
      return await toMediaResult(cached, name);
    } catch {
      // بدنه کش‌شده خراب است؛ ادامه با دریافت مجدد از سرور
    }
  }

  /* مرحله ۱: پرس‌وجوی سبک وجود فایل (بدون خطای کنسول؛ پاسخ همیشه 200 JSON است) */
  try {
    const manifestResponse = await fetch(
      `api/server/loading/manifest/${encodeURIComponent(name)}?_=${Date.now()}`,
    );
    if (manifestResponse.ok) {
      const manifest = await manifestResponse.json();
      if (!manifest || manifest.exists !== true) {
        return null;
      }
    }
    /* endpoint manifest موجود نیست → مانند قبل مستقیماً تلاش می‌کنیم */
  } catch {
    /* ادامه با دریافت مستقیم */
  }

  /* مرحله ۲: دریافت فایل از سرویس‌های سرور (اولی اصلی، دومی جایگزین قدیمی) */
  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        // cacheResponse ابتدا از پاسخ clone می‌گیرد، بنابراین بدنه اصلی
        // هنوز برای ساخت blob در دسترس است.
        await cacheResponse(url, response);
        return await toMediaResult(response, name);
      }
    } catch {
      // تلاش برای آدرس بعدی
    }
  }
  return null;
};

/* حذف نسخه‌های کش‌شده‌ی یک فایل (پس از تغییر یا حذف توسط مدیر) */
export const purgeLoadingCache = async (name) => {
  if (!name || name.startsWith('data:')) {
    return;
  }
  try {
    if (window.caches) {
      const cache = await caches.open(CACHE_NAME);
      for (const url of loadingStorageUrls(name)) {
        await cache.delete(url);
      }
    }
  } catch {
    // نادیده گرفتن خطاهای کش
  }
};
