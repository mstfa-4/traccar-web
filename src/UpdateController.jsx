import { Alert, Button, Snackbar } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useSelector } from 'react-redux';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Workbox } from 'workbox-window';
import { useTranslation } from './common/components/LocalizationProvider';

const UpdateController = () => {
  const t = useTranslation();
  const theme = useTheme();
  const updateInterval = useSelector(
    (state) => state.session.server?.attributes?.serviceWorkerUpdateInterval || 3600000,
  );

  const [waitingWorker, setWaitingWorker] = useState(null);
  const [updating, setUpdating] = useState(false);
  const updateRequested = useRef(false);
  const reloadStarted = useRef(false);
  const fallbackReloadTimer = useRef(null);

  const reloadForUpdate = useCallback(() => {
    if (reloadStarted.current) {
      return;
    }
    reloadStarted.current = true;
    if (fallbackReloadTimer.current) {
      window.clearTimeout(fallbackReloadTimer.current);
      fallbackReloadTimer.current = null;
    }
    // Use a one-time URL token so browser/CDN caches see a fresh document
    // request. Navigation removes the token before rendering the application.
    const freshUrl = new URL(window.location.href);
    freshUrl.searchParams.set('__sw_refresh', String(Date.now()));
    window.location.replace(freshUrl.toString());
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
      return undefined;
    }

    // index.html sets <base href="/">, so this URL remains rooted even after
    // client-side navigation to nested pages such as /settings/user/12.
    const serviceWorkerUrl = new URL('sw.js', document.baseURI).href;
    const workbox = new Workbox(serviceWorkerUrl, { scope: document.baseURI });
    let registration;
    let interval;
    let disposed = false;

    const onWaiting = () => {
      if (!disposed) {
        setUpdating(false);
        setWaitingWorker(workbox);
      }
    };

    const onControlling = (event) => {
      if (event.isUpdate) {
        reloadForUpdate();
      }
    };

    const onControllerChange = () => {
      if (updateRequested.current) {
        reloadForUpdate();
      }
    };

    workbox.addEventListener('waiting', onWaiting);
    workbox.addEventListener('controlling', onControlling);
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    workbox
      .register({ immediate: true })
      .then((result) => {
        if (disposed || !result) {
          return;
        }
        registration = result;
        // Catch an update that was already waiting before the event listener
        // was attached or before this component finished mounting.
        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(workbox);
        }

        const checkForUpdate = async () => {
          if (!registration || registration.installing || !navigator.onLine) {
            return;
          }
          try {
            await registration.update();
          } catch (error) {
            // A temporary network error must not break the application shell.
            console.warn('Service worker update check failed', error);
          }
        };

        const intervalMs = Math.max(60000, Number(updateInterval) || 3600000);
        interval = window.setInterval(checkForUpdate, intervalMs);
      })
      .catch((error) => console.error('Service worker registration failed', error));

    return () => {
      disposed = true;
      window.clearInterval(interval);
      if (fallbackReloadTimer.current) {
        window.clearTimeout(fallbackReloadTimer.current);
        fallbackReloadTimer.current = null;
      }
      workbox.removeEventListener('waiting', onWaiting);
      workbox.removeEventListener('controlling', onControlling);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [updateInterval, reloadForUpdate]);

  const handleUpdate = async () => {
    if (!waitingWorker || updating) {
      return;
    }
    updateRequested.current = true;
    setUpdating(true);
    // Start the fallback before async cache operations so slow cache APIs
    // cannot leave the button in the updating state indefinitely.
    fallbackReloadTimer.current = window.setTimeout(reloadForUpdate, 10000);
    try {
      // Remove Cache Storage entries created by this application (precache
      // and runtime caches). The browser's private HTTP cache is not exposed
      // to page JavaScript and cannot be cleared by a website.
      if ('caches' in window && navigator.onLine) {
        const cacheNames = await window.caches.keys();
        await Promise.all(cacheNames.map((cacheName) => window.caches.delete(cacheName)));
      }

      // Activate the waiting worker. clientsClaim in the PWA configuration
      // makes it take control of this tab and normally triggers controllerchange.
      await waitingWorker.messageSkipWaiting();

      // The fallback timer above covers browsers that do not dispatch
      // controllerchange promptly.
    } catch (error) {
      console.error('Unable to complete the application update', error);
      // Do not leave the UI in an endless "updating" state on an activation
      // or Cache Storage error; perform a regular reload as a last resort.
      reloadForUpdate();
    }
  };

  return (
    <Snackbar open={Boolean(waitingWorker)}>
      <Alert
        elevation={6}
        severity="info"
        variant="standard"
        onClick={handleUpdate}
        sx={{
          width: '100%',
          cursor: updating ? 'wait' : 'pointer',
          alignItems: 'center',
          color: theme.palette.text.primary,
          background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.18)}, ${alpha(theme.palette.background.paper, 0.98)})`,
          border: `1px solid ${alpha(theme.palette.primary.main, 0.3)}`,
          borderRadius: 3,
          boxShadow: `0 14px 36px ${alpha(theme.palette.primary.main, 0.16)}, 0 4px 12px rgba(15, 23, 42, 0.08)`,
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
          '& .MuiAlert-icon': {
            color: theme.palette.primary.main,
            alignItems: 'center',
          },
          '& .MuiAlert-message': {
            flex: 1,
            color: theme.palette.text.primary,
            fontWeight: 700,
            lineHeight: 1.65,
          },
        }}
        action={
          <Button
            size="small"
            color="inherit"
            variant="outlined"
            disabled={updating}
            onClick={(event) => {
              event.stopPropagation();
              handleUpdate();
            }}
            sx={{
              whiteSpace: 'nowrap',
              borderRadius: 2,
              borderColor: theme.palette.primary.main,
              color: theme.palette.primary.contrastText,
              backgroundColor: theme.palette.primary.main,
              '&:hover': { backgroundColor: theme.palette.primary.dark },
            }}
          >
            {updating ? t('settingsUpdating') : t('settingsUpdateNow')}
          </Button>
        }
      >
        {t('settingsUpdateAvailable')}
      </Alert>
    </Snackbar>
  );
};

export default UpdateController;
