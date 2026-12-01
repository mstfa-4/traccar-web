import { Fab } from '@mui/material';
import { makeStyles } from 'tss-react/mui';

const useStyles = makeStyles()((theme) => ({
  fab: {
    position: 'fixed',
    bottom: theme.spacing(2),
    right: theme.spacing(2),
    [theme.breakpoints.down('md')]: {
      bottom: `calc(${theme.dimensions.bottomBarHeight}px + ${theme.spacing(2)})`,
    },
  },
}));

/*
 * دکمه شناور پایه؛ با className می‌توان موقعیت (مثلاً بالاتر قرار گرفتن
 * دکمه درون‌ریزی اکسل در صفحه دستگاه‌ها) را سفارشی کرد.
 */
const BaseFab = ({ children, color = 'primary', onClick, className }) => {
  const { classes, cx } = useStyles();

  return (
    <div className={cx(classes.fab, className)}>
      <Fab size="medium" color={color} onClick={onClick}>
        {children}
      </Fab>
    </div>
  );
};

export default BaseFab;
