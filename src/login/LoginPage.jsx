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
import { findImage } from './loginImages';
import { getPlatformSuffix } from '../common/util/platform';
import { resolveLoadingMedia } from '../common/util/loadingMedia';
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

/*
 * صفحه بارگذاری ورود (requirement #4 و #5):
 * مدت زمان پیش‌فرض پخش انیمیشن ۴.۵ ثانیه است و در صورت تنظیم مدیر در
 * تنظیمات/سرور (ویژگی‌های loading.windows.duration و loading.mobile.duration)
 * مقدار مدیر استفاده می‌شود. تا پایان این مدت، فرم ورود رندر نمی‌شود.
 */
const DEFAULT_SPLASH_DURATION = 4.5;

const LOADING_FILE_KEYS = {
  windows: 'loading.windows.file',
  mobile: 'loading.mobile.file',
};

const LOADING_DURATION_KEYS = {
  windows: 'loading.windows.duration',
  mobile: 'loading.mobile.duration',
};

const parseSplashDuration = (value) => {
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0.5 && seconds <= 120) {
    return seconds * 1000;
  }
  return DEFAULT_SPLASH_DURATION * 1000;
};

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

  /*
   * فایل و مدت زمان صفحه بارگذاری بر اساس پلتفرم جاری (ویندوز یا موبایل) از
   * ویژگی‌های سرور خوانده می‌شود؛ فایل انتخابی مدیر در کش مرورگر نگه داشته
   * می‌شود تا در دفعات بعد بلافاصله نمایش داده شود.
   */
  const platform = getPlatformSuffix();
  const loadingFileName = useSelector(
    (state) => state.session.server.attributes?.[LOADING_FILE_KEYS[platform]],
  );
  const loadingDuration = useSelector((state) =>
    parseSplashDuration(state.session.server.attributes?.[LOADING_DURATION_KEYS[platform]]),
  );

  const [splashVisible, setSplashVisible] = useState(true);
  const [splashSource, setSplashSource] = useState(null);
  const [splashPending, setSplashPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let splashTimeout;
    if (loadingFileName) {
      if (!loadingFileName.startsWith('data:')) {
        // تا آماده شدن فایل سفارشی، فقط اسپینر نمایش داده می‌شود
        setSplashPending(true);
      }
      resolveLoadingMedia(loadingFileName)
        .then((media) => {
          if (!cancelled) {
            setSplashSource(media);
            setSplashPending(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSplashSource(null);
            setSplashPending(false);
          }
        });
    } else {
      // Preload the bundled platform animation so it is shown instantly and
      // stays in the browser cache for the next visits.
      const animation = findImage(
        platform === 'mobile' ? 'loading-mobile.gif' : 'loading-windows.gif',
      );
      if (animation) {
        const image = new Image();
        image.onload = () => {};
        image.onerror = () => {};
        image.src = animation;
      }
    }
    // اسپلش همیشه تا پایان مدت زمان تنظیمی نمایش داده می‌شود و محتوای ورود
    // تنها پس از آن رندر می‌گردد.
    splashTimeout = setTimeout(() => {
      if (!cancelled) {
        setSplashVisible(false);
      }
    }, loadingDuration);
    return () => {
      cancelled = true;
      clearTimeout(splashTimeout);
    };
  }, [loadingFileName, loadingDuration, platform]);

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
    return <LoginSplash source={splashSource} pending={splashPending} />;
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
