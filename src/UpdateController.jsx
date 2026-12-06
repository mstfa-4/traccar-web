import { Alert, Button, Snackbar } from '@mui/material';
import { useSelector } from 'react-redux';
import { useEffect, useRef, useState } from 'react';
import { Workbox } from 'workbox-window';
import { useTranslation } from './common/components/LocalizationProvider';

const UpdateController = () => {
  const t = useTranslation();
  const updateInterval = useSelector(
    (state) => state.session.server?.attributes?.serviceWorkerUpdateInterval || 3600000,
  );

  const [waitingWorker, setWaitingWorker] = useState(null);
  const [updating, setUpdating] = useState(false);
  const updateRequested = useRef(false);
  const reloadStarted = useRef(false);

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

    const reloadForUpdate = () => {
      if (!reloadStarted.current) {
        reloadStarted.current = true;
        window.location.reload();
      }
    };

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
      workbox.removeEventListener('waiting', onWaiting);
      workbox.removeEventListener('controlling', onControlling);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [updateInterval]);

  const handleUpdate = () => {
    if (!waitingWorker || updating) {
      return;
    }
    updateRequested.current = true;
    setUpdating(true);
    try {
      waitingWorker.messageSkipWaiting();
    } catch (error) {
      updateRequested.current = false;
      setUpdating(false);
      console.error('Unable to activate the waiting service worker', error);
    }
  };

  return (
    <Snackbar open={Boolean(waitingWorker)}>
      <Alert
        elevation={6}
        severity="info"
        variant="filled"
        onClick={handleUpdate}
        sx={{
          width: '100%',
          cursor: updating ? 'wait' : 'pointer',
          alignItems: 'center',
          '& .MuiAlert-message': { flex: 1 },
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
            sx={{ whiteSpace: 'nowrap', borderColor: 'currentColor' }}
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
