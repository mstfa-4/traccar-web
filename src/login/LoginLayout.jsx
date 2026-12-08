import { useMediaQuery, Paper, Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import { useSelector } from 'react-redux';
import LogoImage from './LogoImage';
import { findImage } from './loginImages';
import { getPlatformSuffix } from '../common/util/platform';

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    width: '100%',
    height: '100dvh',
    minHeight: '100dvh',
    maxHeight: '100dvh',
    boxSizing: 'border-box',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    background: `linear-gradient(160deg, ${alpha(theme.palette.primary.dark, 0.92)} 0%, ${alpha(
      theme.palette.primary.main,
      0.86,
    )} 65%, ${alpha(theme.palette.primary.light, 0.8)} 130%)`,
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    borderInlineEnd: `1px solid ${alpha('#FFFFFF', 0.35)}`,
    paddingBottom: theme.spacing(5),
    width: theme.dimensions.sidebarWidth,
    position: 'relative',
    overflow: 'hidden',
    [theme.breakpoints.down('lg')]: {
      width: theme.dimensions.sidebarWidthTablet,
    },
    [theme.breakpoints.down('sm')]: {
      width: '0px',
    },
  },
  /*
   * پس‌زمینه تصویری/ویدیویی سایدبار (requirement #5): فایل انتخابی مدیر به‌صورت
   * لایه زیرین پوشاننده کل سایدبار رندر می‌شود و محتوای سایدبار روی آن قرار
   * می‌گیرد.
   */
  sidebarMedia: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    zIndex: 0,
  },
  sidebarGlow: {
    position: 'absolute',
    borderRadius: '50%',
    background: `radial-gradient(circle, ${alpha('#FFFFFF', 0.14)} 0%, transparent 70%)`,
    pointerEvents: 'none',
    zIndex: 1,
  },
  sidebarContent: {
    position: 'relative',
    zIndex: 2,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sidebarTitle: {
    color: theme.palette.secondary.contrastText,
    textAlign: 'center',
    fontWeight: 700,
    textShadow: '0 1px 8px rgba(0, 0, 0, 0.25)',
    [theme.breakpoints.down('xl')]: {
      display: 'none',
    },
  },
  paper: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    flex: '1 1 0',
    minWidth: 0,
    minHeight: 0,
    height: '100%',
    boxSizing: 'border-box',
    boxShadow: 'none',
    backgroundColor: 'transparent',
    position: 'relative',
    overflow: 'hidden',
  },
  /*
   * فاصله فرم از سایدبار فقط زمانی لازم است که سایدبار نمایش داده می‌شود
   * (requirement #3).
   */
  paperWithSidebar: {
    [theme.breakpoints.up('lg')]: {
      padding: theme.spacing(0, 25, 0, 0),
    },
  },
  /*
   * پس‌زمینه تصویری/ویدیویی Paper صفحه ورود (requirement #4): لایه زیرین
   * پوشاننده کل بخش فرم ورود.
   */
  paperMedia: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    zIndex: 0,
  },
  headerImageWrap: {
    width: '100%',
    display: 'flex',
    justifyContent: 'center',
    marginBottom: theme.spacing(2),
  },
  headerImage: {
    display: 'block',
    width: 'min(100%, 300px)',
    maxHeight: 142,
    objectFit: 'contain',
    borderRadius: 16,
  },
  form: {
    maxWidth: theme.spacing(52),
    padding: theme.spacing(5),
    width: '100%',
    maxHeight: '100%',
    overflowY: 'auto',
    boxSizing: 'border-box',
    borderRadius: 24,
    backgroundColor: alpha('#FFFFFF', 0.55),
    backdropFilter: 'blur(22px) saturate(180%)',
    WebkitBackdropFilter: 'blur(22px) saturate(180%)',
    border: `1px solid ${alpha('#FFFFFF', 0.7)}`,
    boxShadow: '0 16px 48px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
    position: 'relative',
    zIndex: 2,
    [theme.breakpoints.down('sm')]: {
      boxShadow: 'none',
      backgroundColor: 'transparent',
      border: 'none',
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
  },
}));

// Platform-specific background images: on desktop ("windows") the *-windows
// files are used, on mobile the *-mobile ones. Each image is only applied when
// it actually exists in src/resources/images, otherwise the default styling
// below remains active.
const getPlatformBackgrounds = () => {
  const platform = getPlatformSuffix();
  if (platform === 'mobile') {
    return {
      paper: findImage('login-bg-mobile.png'),
      sidebar: findImage('sidebar-bg-mobile.png'),
    };
  }
  return {
    paper: findImage('login-bg-windows.png'),
    sidebar: findImage('login-sidebar-bg-windows.gif'),
  };
};

/*
 * تنظیمات «تنظیمات صفحه ورود»:
 *
 *   login.sidebar                        نمایش/عدم نمایش سایدبار صفحه ورود (سوییچ)
 *   login.<target>.<platform>.type       نوع پس‌زمینه: «file» یا «gradient»
 *   login.<target>.<platform>.file       نام فایل پس‌زمینه (PNG/JPG/GIF/MP4)
 *   login.<target>.<platform>.gradient   رشته‌ی گرادیانت CSS اعتبارسنجی‌شده
 *
 *   target: «header» (تصویر بالای فرم)، «paper» (پس‌زمینه فرم) یا «sidebar»؛ platform: «windows» یا «mobile»
 *
 * مقادیر از ویژگی‌های عمومی سرور (api/server) که پیش از ورود هم در دسترس است
 * خوانده می‌شوند (ServerProvider). در حالت گرادیانت، رشته‌ی ذخیره‌شده فقط در
 * صورت مطابقت کامل با قالب ساخته‌شده توسط ویرایشگر کارت تنظیمات اعمال می‌شود؛
 * در غیر این صورت مثل قبل فایل انتخابی یا تصاویر پیش‌فرض باندل‌شده استفاده
 * می‌شود. فایل‌های MP4 به‌صورت ویدیوی پس‌زمینه (بدون صدا، تکرارشونده) رندر
 * می‌شوند و سایر فرمت‌ها (PNG/JPG/GIF) به‌صورت تصویر پس‌زمینه.
 */

const isVideoFile = (name) => /\.mp4$/i.test(String(name || ''));

const loginFileUrl = (name) => `api/server/login/${encodeURIComponent(name)}`;

const GRADIENT_PATTERN =
  /^linear-gradient\(-?\d{1,3}deg,\s*#[0-9a-f]{6}\s+0%,\s*#[0-9a-f]{6}\s+100%\)$/i;

const getServerBackgroundFile = (attributes, target, platform) => {
  const name = attributes?.[`login.${target}.${platform}.file`];
  return typeof name === 'string' && name ? name : null;
};

/* گرادیانت فقط در حالت «gradient» و فقط با قالب معتبر برگردانده می‌شود. */
const getServerBackgroundGradient = (attributes, target, platform) => {
  if (attributes?.[`login.${target}.${platform}.type`] !== 'gradient') {
    return null;
  }
  const value = attributes?.[`login.${target}.${platform}.gradient`];
  const gradient = typeof value === 'string' ? value.trim() : '';
  return gradient && GRADIENT_PATTERN.test(gradient) ? gradient : null;
};

const isSidebarSettingEnabled = (attributes) =>
  attributes?.['login.sidebar'] === true || attributes?.['login.sidebar'] === 'true';

const LoginLayout = ({ children, showLoginHeaderImage = false }) => {
  const { classes } = useStyles();
  const theme = useTheme();

  const expanded = !useMediaQuery(theme.breakpoints.down('lg'));

  const serverAttributes = useSelector((state) => state.session.server?.attributes);
  const platform = getPlatformSuffix();

  // سایدبار صفحه ورود تنها در صورت فعال بودن سوییچ «تنظیمات login» نمایش داده می‌شود
  const sidebarEnabled = isSidebarSettingEnabled(serverAttributes);
  const headerImage = serverAttributes?.[`login.header.${platform}.file`];
  const hasHeaderImage =
    showLoginHeaderImage && headerImage && /\.(png|jpe?g|gif)$/i.test(headerImage);

  const staticBackgrounds = getPlatformBackgrounds();

  const paperFile = getServerBackgroundFile(serverAttributes, 'paper', platform);
  const sidebarFile = getServerBackgroundFile(serverAttributes, 'sidebar', platform);

  // گرادیانت انتخابی مدیر (در صورت فعال بودن حالت گرادیانت برای همان بخش/پلتفرم)
  const paperGradient = getServerBackgroundGradient(serverAttributes, 'paper', platform);
  const sidebarGradient = getServerBackgroundGradient(serverAttributes, 'sidebar', platform);

  const paperFallback = staticBackgrounds.paper;
  const sidebarFallback = staticBackgrounds.sidebar;

  const backgroundImageStyle = (url) =>
    url
      ? {
          backgroundImage: `url(${url})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }
      : undefined;

  // پیش‌زمینه Paper: گرادیانت انتخابی مدیر (اولویت با حالت گرادیانت) یا فایل
  // تصویر/ویدیو یا تصویر پیش‌فرض باندل‌شده
  const paperBackgroundStyle = paperGradient
    ? { background: paperGradient }
    : paperFile && !isVideoFile(paperFile)
      ? backgroundImageStyle(loginFileUrl(paperFile))
      : undefined;
  const paperVideo =
    !paperGradient && paperFile && isVideoFile(paperFile) ? loginFileUrl(paperFile) : null;
  const paperFallbackUrl = !paperGradient && !paperFile ? paperFallback : null;

  // پیش‌زمینه سایدبار: گرادیانت انتخابی مدیر یا فایل تصویر/ویدیو یا تصویر
  // پیش‌فرض باندل‌شده
  const sidebarBackgroundStyle = sidebarGradient
    ? { background: sidebarGradient }
    : sidebarFile && !isVideoFile(sidebarFile)
      ? backgroundImageStyle(loginFileUrl(sidebarFile))
      : !sidebarFile
        ? backgroundImageStyle(sidebarFallback)
        : undefined;
  const sidebarVideo =
    !sidebarGradient && sidebarFile && isVideoFile(sidebarFile) ? loginFileUrl(sidebarFile) : null;

  return (
    <main className={classes.root}>
      {/* نمایش سایدبار فقط پس از فعال کردن سوییچ مربوطه در تنظیمات/سرور (requirement #3) */}
      {sidebarEnabled && (
        <div className={classes.sidebar} style={sidebarBackgroundStyle}>
          {sidebarVideo && (
            <video
              className={classes.sidebarMedia}
              src={sidebarVideo}
              muted
              loop
              autoPlay
              playsInline
            />
          )}
          <Box
            className={classes.sidebarGlow}
            style={{ width: 340, height: 340, top: -80, insetInlineStart: -80 }}
          />
          <Box
            className={classes.sidebarGlow}
            style={{ width: 260, height: 260, bottom: -60, insetInlineEnd: -60 }}
          />
          {expanded && (
            <Box className={classes.sidebarContent}>
              <LogoImage color={theme.palette.secondary.contrastText} />
              <Typography variant="h5" className={classes.sidebarTitle}>
                ردیابی آنلاین ناوگان
              </Typography>
            </Box>
          )}
        </div>
      )}
      <Paper
        className={sidebarEnabled ? `${classes.paper} ${classes.paperWithSidebar}` : classes.paper}
        style={paperBackgroundStyle}
      >
        {paperVideo && (
          <video className={classes.paperMedia} src={paperVideo} muted loop autoPlay playsInline />
        )}
        {!paperFile && paperFallbackUrl && (
          <Box className={classes.paperMedia} style={backgroundImageStyle(paperFallbackUrl)} />
        )}
        <form className={classes.form}>
          {hasHeaderImage && (
            <Box className={classes.headerImageWrap}>
              <img className={classes.headerImage} src={loginFileUrl(headerImage)} alt="" />
            </Box>
          )}
          {children}
        </form>
      </Paper>
    </main>
  );
};

export default LoginLayout;
