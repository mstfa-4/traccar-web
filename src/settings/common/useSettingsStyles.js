import { makeStyles } from 'tss-react/mui';

export default makeStyles()((theme) => ({
  table: {
    marginBottom: theme.spacing(10),
  },
  columnAction: {
    width: '1%',
    paddingRight: theme.spacing(1),
  },
  container: {
    marginTop: theme.spacing(2.5),
    marginBottom: theme.spacing(3),
    width: '100%',
    maxWidth: '1440px',
    '@media (max-width: 600px)': {
      marginTop: theme.spacing(1.5),
      marginBottom: theme.spacing(2),
      paddingInline: theme.spacing(1.5),
    },
  },
  /*
   * شبکه‌ی کارت‌های فرم (requirement #2): کارت‌های دارای فیلد به‌جای پشته‌ی
   * تک‌ستونه در چند ستون واکنش‌گرا می‌نشینند و کل عرض container را پر می‌کنند.
   * کارت‌های هر ردیف هم‌ارتفاع می‌شوند (align-items: stretch) و عناصر غیرکارت
   * تمام عرض شبکه را می‌گیرند.
   */
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))',
    gap: theme.spacing(2.25),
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
    marginTop: theme.spacing(2.5),
    marginBottom: theme.spacing(2),
    display: 'flex',
    justifyContent: 'flex-end',
    gap: theme.spacing(1.25),
    '& > *': {
      minWidth: 124,
    },
    '@media (max-width: 600px)': {
      position: 'sticky',
      bottom: 0,
      zIndex: 3,
      marginInline: theme.spacing(-1.5),
      marginBottom: theme.spacing(-2),
      padding: theme.spacing(1.5),
      background:
        theme.palette.mode === 'dark'
          ? 'rgba(15, 23, 42, 0.94)'
          : 'rgba(247, 249, 252, 0.94)',
      backdropFilter: 'blur(14px)',
      borderTop: `1px solid ${theme.palette.divider}`,
      '& > *': {
        flex: '1 1 0',
        minWidth: 0,
      },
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
