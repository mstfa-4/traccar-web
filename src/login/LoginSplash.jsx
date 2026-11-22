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
    backgroundColor: 'transparent',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
  },
  animation: {
    width: 'min(320px, 60vw)',
    height: 'auto',
  },
}));

// Full-screen splash shown before the login form is revealed. Uses the
// platform-specific loading animation (loading-windows.gif on desktop,
// loading-mobile.gif on mobile) when available, otherwise a default spinner.
const LoginSplash = () => {
  const { classes } = useStyles();
  const platform = getPlatformSuffix();

  const background = findImage(
    platform === 'mobile' ? 'login-bg-mobile.png' : 'login-bg-windows.png',
  );
  const animation = findImage(platform === 'mobile' ? 'loading-mobile.gif' : 'loading-windows.gif');

  return (
    <Box
      className={classes.root}
      style={background ? { backgroundImage: `url(${background})` } : undefined}
    >
      {animation ? (
        <img className={classes.animation} src={animation} alt="" />
      ) : (
        <CircularProgress size={48} />
      )}
    </Box>
  );
};

export default LoginSplash;
