import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!server) return;
    const selectedFavicon = server.attributes?.['ui.favicon'];
    const link = document.querySelector('link[rel~="icon"]') || document.createElement('link');
    link.rel = 'icon';
    if (selectedFavicon) {
      const extension = selectedFavicon.toLowerCase().split('.').pop();
      link.type = extension === 'ico' ? 'image/x-icon' : 'image/png';
      link.href = `/override/${encodeURIComponent(selectedFavicon)}?v=${Date.now()}`;
    } else {
      link.type = 'image/x-icon';
      link.href = `/favicon.ico?v=${Date.now()}`;
    }
    if (!link.parentNode) document.head.appendChild(link);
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
