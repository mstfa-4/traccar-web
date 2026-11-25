import { makeStyles } from 'tss-react/mui';

/*
 * استایل مشترک صفحات تنظیمات (requirement #2): کانتینر به‌صورت شبکه‌ای واکنش‌گرا
 * تعریف شده است تا کارت‌های حاوی فیلد به‌جای چیدمان ستونی و باریک، در عرض کامل
 * کانتینر و کنار هم (دو یا سه ستون در دسکتاپ) نمایش داده شوند و ساختار صفحه
 * مدرن و حرفه‌ای شود. دکمه‌های ذخیره/لغو همیشه تمام عرض را می‌پوشانند.
 */
export default makeStyles()((theme) => ({
  table: {
    marginBottom: theme.spacing(10),
  },
  columnAction: {
    width: '1%',
    paddingRight: theme.spacing(1),
  },
  container: {
    marginTop: theme.spacing(2),
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
    gap: theme.spacing(2),
    alignItems: 'start',
  },
  buttons: {
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(2),
    display: 'flex',
    justifyContent: 'space-evenly',
    gridColumn: '1 / -1',
    '& > *': {
      flexBasis: '33%',
    },
  },
  details: {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(2),
    paddingBottom: theme.spacing(3),
  },
  verticalActions: {
    display: 'flex',
    flexDirection: 'column',
  },
}));
