import { useEffect, useRef, useState } from 'react';
import { Alert, IconButton } from '@mui/material';
import ReplayIcon from '@mui/icons-material/Replay';
import { useDispatch, useSelector } from 'react-redux';
import { useAsyncTask } from './reactHelper';
import { sessionActions } from './store';
import Loader from './common/components/Loader';
import { bootFail, bootSetTarget } from './common/util/bootProgress';

/*
 * پیش‌واکشی اطلاعات سرور (requirement #2 - سرعت بارگذاری اولیه):
 *
 * تا پیش از این، درخواست api/server تنها پس از رندر React و mount شدن
 * ServerProvider شروع می‌شد؛ یعنی بعد از دانلود، تجزیه و اجرای کل کد برنامه.
 * با شروع همین درخواست در ابتدای eval ماژول (هم‌زمان با پیش‌واکشی نشست)،
 * api/server به‌صورت موازی با بارگذاری کد اجرا می‌شود و یک رفت‌وبرگشت کامل
 * شبکه از مسیر بحرانی راه‌اندازی حذف می‌شود.
 *
 * پاسخ هرگز کش نمی‌شود (cache: 'no-store') و فقط یک بار مصرف می‌شود؛ در صورت
 * خطای شبکه، ServerProvider مثل قبل درخواست زنده ارسال می‌کند.
 */

let prefetchedServer = null;

const startServerPrefetch = () => {
  if (prefetchedServer) {
    return;
  }
  prefetchedServer = fetch('api/server', { cache: 'no-store' })
    .then(async (response) => ({
      ok: response.ok,
      status: response.status,
      text: response.ok ? null : await response.text(),
      server: response.ok ? await response.json() : null,
    }))
    .catch(() => null); // خطای شبکه → مسیر زندهٔ قبلی اجرا می‌شود
};

startServerPrefetch();

const ServerProvider = ({ children }) => {
  const dispatch = useDispatch();

  const server = useSelector((state) => state.session.server);
  const initialized = !!server;
  const [error, setError] = useState(null);

  /*
   * آخرین مقدار ui.favicon که روی تگ <link> اعمال شده است. اعمال دوباره‌ی
   * فاوآیکن فقط وقتی لازم است که مقدار این ویژگی واقعاً تغییر کرده باشد؛
   * اجرای مکرر effect (به‌روزرسانی دوباره‌ی state سرور یا اجرای دوباره در
   * حالت توسعه) نباید برای همان آدرس درخواست تکراری بسازد.
   */
  const appliedFaviconRef = useRef(null);

  useEffect(() => {
    if (!server) return;
    bootSetTarget(62, 'تنظیمات سرور دریافت شد');
    const selectedFavicon = server.attributes?.['ui.favicon'];
    if (appliedFaviconRef.current === selectedFavicon) return;
    appliedFaviconRef.current = selectedFavicon;

    const link = document.querySelector('link[rel~="icon"]') || document.createElement('link');
    link.rel = 'icon';

    /*
     * اعمال فاوآیکن اختصاصی فقط پس از اطمینان از وجود واقعی فایل:
     *
     * فایل فاوآیکن روی سرور در پوشه override ذخیره می‌شود، اما مسیر
     * /override/... در استقرار پشت nginx/CDN به سرو استاتیک nginx می‌رود و
     * با 404 پاسخ می‌داد (requirement #7). فایل از همین مسیر عمومی
     * api/server/file/{name} خوانده می‌شود که — مثل همه‌ی فراخوانی‌های
     * API — همیشه به برنامه پراکسی می‌شود و فاوآیکن واقعاً به کار می‌رود.
     *
     * تصویر ابتدا پیش‌بارگذاری می‌شود و فقط در صورت موفقیت، href تغییر
     * می‌کند؛ در غیر این صورت فاوآیکن پیش‌فرض برنامه حفظ می‌شود.
     */
    const applyFavicon = (href, type) => {
      link.type = type;
      link.href = href;
      if (!link.parentNode) document.head.appendChild(link);
    };

    if (selectedFavicon) {
      const extension = selectedFavicon.toLowerCase().split('.').pop();
      const type = extension === 'ico' ? 'image/x-icon' : 'image/png';
      const href = `api/server/file/${encodeURIComponent(selectedFavicon)}?v=${Date.now()}`;
      const probe = new Image();
      probe.onload = () => applyFavicon(href, type);
      probe.onerror = () => {
        // فایل در دسترس نیست؛ فاوآیکن پیش‌فرض نمایش داده می‌شود.
        applyFavicon(`/favicon.ico?v=${Date.now()}`, 'image/x-icon');
      };
      probe.src = href;
    } else {
      applyFavicon(`/favicon.ico?v=${Date.now()}`, 'image/x-icon');
    }
  }, [server]);

  useAsyncTask(
    async ({ signal }) => {
      if (!error) {
        bootSetTarget(38, 'دریافت تنظیمات سرور');
        try {
          const prefetched = prefetchedServer;
          prefetchedServer = null;
          if (prefetched) {
            const result = await prefetched;
            if (result && result.ok) {
              dispatch(sessionActions.updateServer(result.server));
              return;
            }
            if (result && !result.ok) {
              throw Error(result.text || 'Server request failed');
            }
            // خطای شبکه در پیش‌واکشی → ادامه با درخواست زندهٔ زیر
          }
          const response = await fetch('api/server', { signal });
          if (response.ok) {
            dispatch(sessionActions.updateServer(await response.json()));
          } else {
            const message = await response.text();
            throw Error(message || response.statusText);
          }
        } catch (requestError) {
          if (requestError.name !== 'AbortError') {
            setError(requestError.message);
            bootFail(requestError.message);
          }
        }
      }
    },
    [error, dispatch],
  );

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <IconButton color="inherit" size="small" onClick={() => setError(null)}>
            <ReplayIcon fontSize="inherit" />
          </IconButton>
        }
      >
        {error}
      </Alert>
    );
  }
  if (!initialized) {
    return <Loader />;
  }
  return children;
};

export default ServerProvider;
