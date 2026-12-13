import { makeStyles } from 'tss-react/mui';

export default makeStyles()((theme) => ({
  table: {
    marginBottom: theme.spacing(10),
    /*
     * در موبایل فضای منوی پایین توسط paddingBottom کلاس content در
     * PageLayout رزرو می‌شود (requirement #1 - ریسپانسیو)؛ حاشیه اضافی جدول
     * حذف می‌شود تا انتهای صفحه فضای خالی دوبل نیفتد.
     */
    [theme.breakpoints.down('md')]: {
      marginBottom: theme.spacing(2),
    },
  },
  columnAction: {
    width: '1%',
    paddingRight: theme.spacing(1),
  },
  container: {
    marginTop: theme.spacing(2),
  },
  /*
   * شبکه‌ی کارت‌های فرم (requirement #2): کارت‌های دارای فیلد به‌جای پشته‌ی
   * تک‌ستونه در چند ستون واکنش‌گرا می‌نشینند و کل عرض container را پر می‌کنند.
   * کارت‌های هر ردیف هم‌ارتفاع می‌شوند (align-items: stretch) و عناصر غیرکارت
   * تمام عرض شبکه را می‌گیرند.
   */
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(400px, 100%), 1fr))',
    gap: theme.spacing(2),
    alignItems: 'stretch',
    '& > .MuiCard-root': {
      height: '100%',
      width: '100%',
    },
    '& > *:not(.MuiCard-root)': {
      gridColumn: '1 / -1',
    },
  },
  buttons: {
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(2),
    display: 'flex',
    justifyContent: 'space-evenly',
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
