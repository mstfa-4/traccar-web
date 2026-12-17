import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Box, CircularProgress } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { findImage } from './loginImages';
import { getPlatformSuffix } from '../common/util/platform';
import { getLoadingFileName } from './loadingScreen';
import { resolveLoadingMedia } from '../common/util/loadingMedia';

const useStyles = makeStyles()(() => ({
  root: {
    position: 'fixed',
    inset: 0,
    zIndex: 1400,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    /*
     * پس‌زمینه اسپلش از متغیر تم برنامه خوانده می‌شود تا با تم انتخابی
     * (روشن/تیره) هماهنگ باشد؛ مقدار پیش‌فرض فقط برای لحظه‌ی پیش از
     * بارگذاری تم است.
     */
    backgroundColor: 'var(--app-bg-color, #0b1220)',
    overflow: 'hidden',
  },
  /*
   * انیمیشن به‌صورت فول‌اسکرین و تمام‌صفحه نمایش داده می‌شود
   * (requirement #4 و #5): بدون حاشیه و بدون فاصله، پوشش کامل viewport.
   */
  animation: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    objectPosition: 'center',
    display: 'block',
    border: 'none',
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
 * Splash فول‌اسکرین پیش از نمایش فرم ورود:
 *  1) اگر مدیر فایلی در تنظیمات/سرور انتخاب کرده باشد (GIF یا MP4)، همان فایل
 *     فول‌اسکرین پخش می‌شود؛ فایل ابتدا از کش مرورگر (Cache API) و در غیر این
 *     صورت از سرویس سرور خوانده و دوباره کش می‌شود.
 *  2) در نبود فایل تنظیم‌شده، انیمیشن پیش‌فرض باندل‌شده‌ی همان پلتفرم پخش
 *     می‌شود.
 *  3) در نبود هر دو، یک اسپینر ساده روی پس‌زمینه پیش‌فرض نمایش داده می‌شود.
 */
const LoginSplash = () => {
  const { classes } = useStyles();
  const platform = getPlatformSuffix();

  const attributes = useSelector((state) => state.session.server?.attributes);
  const serverFileName = getLoadingFileName(attributes, platform);

  const [media, setMedia] = useState(() => {
    const bundled = findImage(`loading-${platform}.gif`);
    return bundled ? { url: bundled, kind: 'image' } : null;
  });

  useEffect(() => {
    let cancelled = false;
    let resolved = null;
    if (!serverFileName) {
      return undefined;
    }
    (async () => {
      const result = await resolveLoadingMedia(serverFileName);
      if (!cancelled && result) {
        resolved = result;
        setMedia(result);
      } else {
        // درخواست لغو شده یا نتیجه‌ای نبوده؛ ObjectURL نباید نشت کند
        result?.revoke?.();
      }
    })();
    return () => {
      cancelled = true;
      resolved?.revoke?.();
    };
  }, [serverFileName]);

  const background = findImage(`login-bg-${platform}.png`);

  return (
    <Box className={classes.root}>
      {media ? (
        media.kind === 'video' ? (
          <video
            className={classes.animation}
            src={media.url}
            autoPlay
            muted
            loop
            playsInline
            disablePictureInPicture
            controlsList="nodownload nofullscreen noremoteplayback"
          />
        ) : (
          <img className={classes.animation} src={media.url} alt="" />
        )
      ) : (
        <Box
          className={classes.fallback}
          style={background ? { backgroundImage: `url(${background})` } : undefined}
        >
          <CircularProgress size={64} />
        </Box>
      )}
    </Box>
  );
};

export default LoginSplash;
