import { useEffect, useRef, useState } from 'react';
import { Alert, IconButton } from '@mui/material';
import ReplayIcon from '@mui/icons-material/Replay';
import { useDispatch, useSelector } from 'react-redux';
import { useAsyncTask } from './reactHelper';
import { sessionActions } from './store';
import Loader from './common/components/Loader';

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
        try {
          const response = await fetch('api/server', { signal });
          if (response.ok) {
            dispatch(sessionActions.updateServer(await response.json()));
          } else {
            const message = await response.text();
            throw Error(message || response.statusText);
          }
        } catch (error) {
          setError(error.message);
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
