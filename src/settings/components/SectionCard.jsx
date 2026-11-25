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
    backgroundColor: alpha(theme.palette.glass.base, 0.55),
    backdropFilter: 'blur(18px) saturate(180%)',
    WebkitBackdropFilter: 'blur(18px) saturate(180%)',
    border: `1px solid ${theme.palette.glass.hairline}`,
    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1.25),
    padding: theme.spacing(1.25, 2.5),
    borderBottom: `1px solid ${theme.palette.glass.hairline}`,
    backgroundColor: alpha(theme.palette.glass.base, 0.45),
  },
  accent: {
    width: 4,
    height: 20,
    borderRadius: 2,
    flexShrink: 0,
    backgroundImage: `linear-gradient(180deg, ${theme.palette.primary.light}, ${theme.palette.primary.dark})`,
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
    '&:last-child': {
      paddingBottom: theme.spacing(2.5),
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
