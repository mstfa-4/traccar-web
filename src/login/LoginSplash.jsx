import { Box, CircularProgress } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { findImage } from './loginImages';
import { getPlatformSuffix } from '../common/util/platform';

const useStyles = makeStyles()((theme) => ({
  root: {
    position: 'fixed',
    inset: 0,
    zIndex: theme.zIndex.modal + 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b1220',
    overflow: 'hidden',
  },
  // The platform-specific loading animation is rendered full screen
  // (requirement #3): it covers the entire viewport with no margins.
  animation: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center',
    display: 'block',
  },
  fallback: {
    position: 'fixed',
    inset: 0,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

/*
 * اسپلش تمام‌صفحه پیش از نمایش فرم ورود (requirement #4 و #5):
 * - source: فایل انتخابی مدیر (GIF یا MP4) که از تنظیمات/سرور آمده است؛
 *   MP4 به‌صورت ویدیوی بی‌صدا و تمام‌صفحه پخش می‌شود.
 * - pending: در حال دریافت فایل سفارشی از سرور است؛ تا آماده شدن، اسپینر.
 * - در نبود فایل سفارشی، انیمیشن داخلی پلتفرم نمایش داده می‌شود.
 */
const LoginSplash = ({ source, pending }) => {
  const { classes } = useStyles();
  const platform = getPlatformSuffix();

  const background = findImage(
    platform === 'mobile' ? 'login-bg-mobile.png' : 'login-bg-windows.png',
  );
  const animation = findImage(platform === 'mobile' ? 'loading-mobile.gif' : 'loading-windows.gif');

  return (
    <Box className={classes.root}>
      {pending && !source && <CircularProgress size={64} color="inherit" />}
      {!pending && source && source.kind === 'video' && (
        <video
          className={classes.animation}
          src={source.url}
          autoPlay
          muted
          playsInline
          loop={false}
        />
      )}
      {!pending && source && source.kind === 'image' && (
        <img className={classes.animation} src={source.url} alt="" />
      )}
      {!pending && !source && !animation && (
        <Box
          className={classes.fallback}
          style={background ? { backgroundImage: `url(${background})` } : undefined}
        >
          <CircularProgress size={64} />
        </Box>
      )}
      {!pending && !source && animation && (
        <img className={classes.animation} src={animation} alt="" />
      )}
    </Box>
  );
};

export default LoginSplash;
