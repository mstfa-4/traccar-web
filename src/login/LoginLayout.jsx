import { useMediaQuery, Paper, Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import LogoImage from './LogoImage';
import { findImage } from './loginImages';
import { getPlatformSuffix } from '../common/util/platform';

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    height: '100%',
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
  sidebarGlow: {
    position: 'absolute',
    borderRadius: '50%',
    background: `radial-gradient(circle, ${alpha('#FFFFFF', 0.14)} 0%, transparent 70%)`,
    pointerEvents: 'none',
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
    flex: 1,
    boxShadow: 'none',
    backgroundColor: 'transparent',
    [theme.breakpoints.up('lg')]: {
      padding: theme.spacing(0, 25, 0, 0),
    },
  },
  form: {
    maxWidth: theme.spacing(52),
    padding: theme.spacing(5),
    width: '100%',
    borderRadius: 24,
    backgroundColor: alpha('#FFFFFF', 0.55),
    backdropFilter: 'blur(22px) saturate(180%)',
    WebkitBackdropFilter: 'blur(22px) saturate(180%)',
    border: `1px solid ${alpha('#FFFFFF', 0.7)}`,
    boxShadow: '0 16px 48px rgba(15, 23, 42, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.6)',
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

const LoginLayout = ({ children }) => {
  const { classes } = useStyles();
  const theme = useTheme();

  const expanded = !useMediaQuery(theme.breakpoints.down('lg'));

  const { paper: paperBackground, sidebar: sidebarBackground } = getPlatformBackgrounds();

  const backgroundImageStyle = (image) =>
    image
      ? {
          backgroundImage: `url(${image})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }
      : undefined;

  return (
    <main className={classes.root}>
      <div className={classes.sidebar} style={backgroundImageStyle(sidebarBackground)}>
        <Box
          className={classes.sidebarGlow}
          style={{ width: 340, height: 340, top: -80, insetInlineStart: -80 }}
        />
        <Box
          className={classes.sidebarGlow}
          style={{ width: 260, height: 260, bottom: -60, insetInlineEnd: -60 }}
        />
        {expanded && (
          <>
            <LogoImage color={theme.palette.secondary.contrastText} />
            <Typography variant="h5" className={classes.sidebarTitle}>
              ردیابی آنلاین ناوگان
            </Typography>
          </>
        )}
      </div>
      <Paper className={classes.paper} style={backgroundImageStyle(paperBackground)}>
        <form className={classes.form}>{children}</form>
      </Paper>
    </main>
  );
};

export default LoginLayout;
