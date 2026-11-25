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
  return { url, kind };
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
 * - در غیر این صورت ابتدا از کش، سپس از سرویس‌های سرور خوانده می‌شود
 * خروجی null یعنی فایل در دسترس نیست و باید از انیمیشن پیش‌فرض استفاده شود.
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
    return toMediaResult(cached, name);
  }
  for (const url of urls) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        await cacheResponse(url, response);
        return toMediaResult(response, name);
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
