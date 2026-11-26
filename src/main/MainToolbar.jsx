import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Box, IconButton, Toolbar, Tooltip } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import AddIcon from '@mui/icons-material/Add';
import MenuIcon from '@mui/icons-material/Menu';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useDeviceReadonly } from '../common/util/permissions';

const useStyles = makeStyles()((theme) => ({
  toolbar: {
    display: 'flex',
    gap: theme.spacing(1),
    paddingInline: theme.spacing(1.5),
  },
  /*
   * با حذف جعبه جستجوی سراسری (requirement #1 - بخش 2) و حذف دکمه فیلترها،
   * فاصله‌ی میانی دکمه جمع‌کردن سایدبار و دکمه افزودن دستگاه را به انتهای
   * نوار ابزار می‌فرستد.
   */
  spacer: {
    flex: 1,
  },
}));

/*
 * نوار ابزار سایدبار (requirement #4): دکمه فیلترها (TuneIcon با کلاس
 * filterButton) به‌طور کامل حذف شده است تا مخفی و غیرقابل استفاده باشد؛ به‌جای
 * آن در همان بخش، دکمه آیکن جمع‌کردن/نمایش کل سایدبار قرار گرفته است. با کلیک
 * روی آن، کل سایدبار (muirtl-kdbppf-sidebar) با انیمیشن محو جمع می‌شود و پس از
 * بسته شدن، همان دکمه به‌صورت آیکن شناور (sidebarReopen در MainPage) در همان
 * گوشه نمایش داده می‌شود تا با کلیک مجدد سایدبار بازگردد.
 *
 * دکمه IconButton ابتدای نوار ابزار (edge="start") مطابق requirement #6 قبلی
 * همچنان حذف است.
 */
const MainToolbar = ({ onToggleDevices }) => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const t = useTranslation();

  const deviceReadonly = useDeviceReadonly();

  const devices = useSelector((state) => state.devices.items);
  const devicesLoaded = useSelector((state) => state.devices.loaded);

  return (
    <Toolbar className={classes.toolbar} disableGutters>
      <Box className={classes.spacer} />
      <IconButton edge="end" onClick={onToggleDevices}>
        <Tooltip title={t('deviceListHide')} placement="bottom">
          <MenuIcon />
        </Tooltip>
      </IconButton>
      <IconButton edge="end" onClick={() => navigate('/settings/device')} disabled={deviceReadonly}>
        <Tooltip
          open={!deviceReadonly && devicesLoaded && Object.keys(devices).length === 0}
          title={t('deviceRegisterFirst')}
          arrow
        >
          <AddIcon />
        </Tooltip>
      </IconButton>
    </Toolbar>
  );
};

export default MainToolbar;
