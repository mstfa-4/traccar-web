import { Box, Card, CardContent } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';

/*
 * کارت مدرن جایگزین Accordion (requirement #1): هر بخش به‌صورت یک کارت مستقل و
 * همیشه باز نمایش داده می‌شود؛ محتوا و فیلدهای هر بخش داخل همان کارت قرار می‌گیرند
 * و دیگر هیچ بخش جمع‌شونده‌ای وجود ندارد. استایل کارت هماهنگ با تم شیشه‌ای (frosted
 * glass) برنامه است: گوشه‌های گرد، حاشیه ظریف، سایه نرم و نوار رنگی کنار عنوان.
 */
const useStyles = makeStyles()((theme) => ({
  card: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundImage: 'none',
    backgroundColor: alpha(theme.palette.glass.base, theme.palette.mode === 'dark' ? 0.96 : 0.94),
    backdropFilter: 'blur(12px) saturate(140%)',
    WebkitBackdropFilter: 'blur(12px) saturate(140%)',
    border: `1px solid ${theme.palette.glass.hairline}`,
    boxShadow: theme.palette.glass.shadow,
    minWidth: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.25),
    padding: theme.spacing(1.5, 2.25),
    borderBottom: `1px solid ${theme.palette.glass.hairline}`,
    backgroundColor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.1 : 0.035),
    minHeight: 54,
    [theme.breakpoints.down('sm')]: {
      padding: theme.spacing(1.25, 1.75),
      minHeight: 48,
    },
  },
  accent: {
    width: 3,
    height: 22,
    borderRadius: 2,
    flexShrink: 0,
    backgroundImage: `linear-gradient(180deg, ${theme.palette.primary.light},
      ${theme.palette.primary.dark})`,
    backgroundColor: theme.palette.primary.main,
  },
  title: {
    flex: 1,
    minWidth: 0,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    padding: theme.spacing(2.5),
    minWidth: 0,
    '&:last-child': {
      paddingBottom: theme.spacing(2.5),
    },
    [theme.breakpoints.down('sm')]: {
      padding: theme.spacing(1.75),
      '&:last-child': { paddingBottom: theme.spacing(1.75) },
    },
  },
}));

const SectionCard = ({ title, children }) => {
  const { classes } = useStyles();

  return (
    <Card elevation={0} className={classes.card}>
      {title != null && (
        <Box className={classes.header}>
          <Box className={classes.accent} />
          <Box className={classes.title}>{title}</Box>
        </Box>
      )}
      <CardContent className={classes.content}>{children}</CardContent>
    </Card>
  );
};

export default SectionCard;
