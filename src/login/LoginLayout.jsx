import { useMediaQuery, Paper, Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import LogoImage from './LogoImage';

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    height: '100%',
    backgroundColor: theme.palette.background.default,
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    background: `linear-gradient(160deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 65%, ${theme.palette.primary.light} 130%)`,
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
    [theme.breakpoints.up('lg')]: {
      padding: theme.spacing(0, 25, 0, 0),
    },
  },
  form: {
    maxWidth: theme.spacing(52),
    padding: theme.spacing(5),
    width: '100%',
    borderRadius: 16,
    backgroundColor: theme.palette.background.paper,
    boxShadow: '0 4px 32px rgba(15, 23, 42, 0.08)',
    [theme.breakpoints.down('sm')]: {
      boxShadow: 'none',
      backgroundColor: 'transparent',
    },
  },
}));

const LoginLayout = ({ children }) => {
  const { classes } = useStyles();
  const theme = useTheme();

  const expanded = !useMediaQuery(theme.breakpoints.down('lg'));

  return (
    <main className={classes.root}>
      <div className={classes.sidebar}>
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
      <Paper className={classes.paper}>
        <form className={classes.form}>{children}</form>
      </Paper>
    </main>
  );
};

export default LoginLayout;
