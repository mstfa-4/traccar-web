import { useEffect, useRef, useState } from 'react';
import { useMediaQuery, Button, TextField, Link, Alert, IconButton, Tooltip } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import VpnLockIcon from '@mui/icons-material/VpnLock';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import { useTheme } from '@mui/material/styles';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { sessionActions } from '../store';
import { useTranslation } from '../common/components/LocalizationProvider';
import LoginLayout from './LoginLayout';
import LoginSplash from './LoginSplash';
import {
  fetchLoadingInfo,
  getLoadingAnimation,
  getLoadingDuration,
  preloadLoadingAnimation,
} from './loadingScreen';
import { getPlatformSuffix } from '../common/util/platform';
import usePersistedState from '../common/util/usePersistedState';
import {
  generateLoginToken,
  handleLoginTokenListeners,
  nativeEnvironment,
  nativePostMessage,
} from '../common/components/NativeInterface';
import LogoImage from './LogoImage';
import { useCatch } from '../reactHelper';
import ServerQrCodeDialog from '../common/components/ServerQrCodeDialog';
import PasswordField from '../common/components/PasswordField';

// The login form stays hidden behind the full-screen splash until the
// platform loading animation has finished (requirement #3): the splash is
// displayed for the duration configured by the admin on the server (default
// 4.5 seconds) on both mobile and desktop ("windows") versions and the login
// content is not rendered before it completes.
const FALLBACK_SPLASH_DURATION = 4500;

const useStyles = makeStyles()((theme) => ({
  options: {
    position: 'fixed',
    top: theme.spacing(2),
    right: theme.spacing(2),
    display: 'flex',
    flexDirection: 'row',
    gap: theme.spacing(1),
  },
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
  },
  extraContainer: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing(4),
    marginTop: theme.spacing(2),
  },
  registerButton: {
    minWidth: 'unset',
  },
  link: {
    cursor: 'pointer',
  },
  flag: {
    marginRight: theme.spacing(1),
  },
}));

const LoginPage = () => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();

  const [failed, setFailed] = useState(false);
  const [blockError, setBlockError] = useState(null);

  const [email, setEmail] = usePersistedState('loginEmail', '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [code, setCode] = useState('');
  const [showServerTooltip, setShowServerTooltip] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const registrationEnabled = useSelector((state) => state.session.server.registration);
  const changeEnabled = useSelector((state) => !state.session.server.attributes.disableChange);
  const emailEnabled = useSelector((state) => state.session.server.emailEnabled);
  const openIdEnabled = useSelector((state) => state.session.server.openIdEnabled);
  const openIdForced = useSelector(
    (state) => state.session.server.openIdEnabled && state.session.server.openIdForce,
  );
  const [codeEnabled, setCodeEnabled] = useState(false);

  const [announcementShown, setAnnouncementShown] = useState(false);
  const announcement = useSelector((state) => state.session.server.announcement);

  const smallScreen = useMediaQuery(theme.breakpoints.down('lg'));

  const [splashVisible, setSplashVisible] = useState(true);
  const [splashAnimation, setSplashAnimation] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let splashTimeout;
    // Load the platform animation configured by the admin on the server
    // (loading-windows / loading-mobile, gif or mp4). The backend serves it
    // with long-lived cache headers, so repeat visits come from the browser
    // cache and the animation appears instantly.
    const run = async () => {
      const info = await fetchLoadingInfo();
      if (cancelled) {
        return;
      }
      const animation = getLoadingAnimation(info, getPlatformSuffix());
      if (animation) {
        // Preload in parallel so it is shown without any delay.
        preloadLoadingAnimation(animation);
        setSplashAnimation(animation);
      }
      const duration = info ? getLoadingDuration(info) : FALLBACK_SPLASH_DURATION;
      // The splash always runs for the full duration and the login page
      // content is only rendered after it completes.
      splashTimeout = setTimeout(() => {
        if (!cancelled) {
          setSplashVisible(false);
        }
      }, duration);
    };
    run();
    return () => {
      cancelled = true;
      clearTimeout(splashTimeout);
    };
  }, []);

  const handlePasswordLogin = useCatch(async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      setFailed(false);
      setBlockError(null);
      const query = `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`;
      const response = await fetch('api/session', {
        method: 'POST',
        body: new URLSearchParams(code.length ? `${query}&code=${code}` : query),
      });
      if (response.ok) {
        const user = await response.json();
        generateLoginToken();
        dispatch(sessionActions.updateUser(user));
        const target = window.sessionStorage.getItem('postLogin') || '/';
        window.sessionStorage.removeItem('postLogin');
        navigate(target, { replace: true });
      } else if (response.status === 401 && response.headers.get('WWW-Authenticate') === 'TOTP') {
        setCodeEnabled(true);
      } else if (response.status === 401) {
        setFailed(true);
      } else {
        const text = await response.text();
        const translation = t(text);
        if (translation) {
          // server sent a localized error key, e.g. blocked account or blocked IP address
          setBlockError(translation);
        } else {
          throw Error(text);
        }
      }
    } finally {
      setSubmitting(false);
    }
  });

  const handleTokenLogin = useCatch(async (token) => {
    const response = await fetch(`api/session?token=${encodeURIComponent(token)}`);
    if (response.ok) {
      const user = await response.json();
      dispatch(sessionActions.updateUser(user));
      navigate('/');
    } else if (response.status === 401) {
      nativePostMessage('logout');
    }
  });

  const handleTokenLoginRef = useRef(handleTokenLogin);
  handleTokenLoginRef.current = handleTokenLogin;

  const handleOpenIdLogin = () => {
    document.location = 'api/session/openid/auth';
  };

  useEffect(() => nativePostMessage('authentication'), []);

  useEffect(() => {
    const listener = (token) => handleTokenLoginRef.current(token);
    handleLoginTokenListeners.add(listener);
    return () => handleLoginTokenListeners.delete(listener);
  }, []);

  useEffect(() => {
    if (window.localStorage.getItem('hostname') !== window.location.hostname) {
      window.localStorage.setItem('hostname', window.location.hostname);
      setShowServerTooltip(true);
    }
  }, []);

  if (splashVisible) {
    return <LoginSplash animation={splashAnimation} />;
  }

  return (
    <LoginLayout>
      <div className={classes.options}>
        {nativeEnvironment && changeEnabled && (
          <IconButton color="primary" onClick={() => navigate('/change-server')}>
            <Tooltip
              title={`${t('settingsServer')}: ${window.location.hostname}`}
              open={showServerTooltip}
              arrow
            >
              <VpnLockIcon />
            </Tooltip>
          </IconButton>
        )}
        {!nativeEnvironment && (
          <IconButton color="primary" onClick={() => setShowQr(true)}>
            <QrCode2Icon />
          </IconButton>
        )}
      </div>
      <div className={classes.container}>
        {!!blockError && (
          <Alert severity="error" onClose={() => setBlockError(null)}>
            {blockError}
          </Alert>
        )}
        {smallScreen && <LogoImage color={theme.palette.primary.main} />}
        {!!announcement && !announcementShown && (
          <Alert severity="info" onClose={() => setAnnouncementShown(true)}>
            {announcement}
          </Alert>
        )}
        {!openIdForced && (
          <>
            <TextField
              required
              error={failed}
              label={t('userEmail')}
              name="email"
              value={email}
              autoComplete="email"
              autoFocus={!email}
              onChange={(e) => setEmail(e.target.value)}
              helperText={failed && t('loginFailed')}
            />
            <PasswordField
              required
              error={failed}
              label={t('userPassword')}
              name="password"
              value={password}
              autoComplete="current-password"
              autoFocus={!!email}
              onChange={(e) => setPassword(e.target.value)}
            />
            {codeEnabled && (
              <TextField
                required
                error={failed}
                label={t('loginTotpCode')}
                name="code"
                value={code}
                type="number"
                onChange={(e) => setCode(e.target.value)}
              />
            )}
            <Button
              onClick={handlePasswordLogin}
              type="submit"
              variant="contained"
              color="secondary"
              disabled={submitting || !email || !password || (codeEnabled && !code)}
            >
              {t('loginLogin')}
            </Button>
          </>
        )}
        {openIdEnabled && (
          <Button
            onClick={() => handleOpenIdLogin()}
            variant="contained"
            color="secondary"
            disabled={submitting}
          >
            {t('loginOpenId')}
          </Button>
        )}
        {!openIdForced && (
          <div className={classes.extraContainer}>
            {registrationEnabled && (
              <Link
                onClick={() => navigate('/register')}
                className={classes.link}
                underline="none"
                variant="caption"
              >
                {t('loginRegister')}
              </Link>
            )}
            {emailEnabled && (
              <Link
                onClick={() => navigate('/reset-password')}
                className={classes.link}
                underline="none"
                variant="caption"
              >
                {t('loginReset')}
              </Link>
            )}
          </div>
        )}
      </div>
      <ServerQrCodeDialog open={showQr} onClose={() => setShowQr(false)} />
    </LoginLayout>
  );
};

export default LoginPage;
