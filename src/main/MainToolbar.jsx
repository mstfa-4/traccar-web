import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Badge, Box, IconButton, Toolbar, Tooltip } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import AddIcon from '@mui/icons-material/Add';
import MenuIcon from '@mui/icons-material/Menu';
import FilterListIcon from '@mui/icons-material/FilterList';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useDeviceReadonly } from '../common/util/permissions';

const useStyles = makeStyles()((theme) => ({
  toolbar: {
    display: 'flex',
    gap: theme.spacing(1),
    paddingInline: theme.spacing(1.5),
  },
  /*
   * با انتقال هر سه دکمه به ابتدای نوار ابزار (سمت راست در RTL)، فاصله‌ی
   * میانی به انتهای نوار ابزار منتقل شده است (requirement #4).
   */
  spacer: {
    flex: 1,
  },
}));

/*
 * نوار ابزار سایدبار (requirement #4): سه دکمه در سمت راست نوار ابزار و به
 * ترتیب زیر نمایش داده می‌شوند:
 *  ۱) آیکن باز کردن فیلترها (FilterListIcon) — دقیقاً در جایگاه قبلی آیکن
 *     پنهان کردن لیست دستگاه‌ها قرار گرفته است؛ با کلیک روی آن ستون فیلترها
 *     (rail) باز و بسته می‌شود. تا زمانی که ستون فیلترها باز است رنگ آیکن
 *     primary دارد و در صورتی که فیلتری غیر از «همه دستگاه‌ها» فعال باشد یک
 *     نقطه نشانگر روی آن نمایش داده می‌شود (requirement #2).
 *  ۲) آیکن پنهان/نمایش لیست دستگاه‌ها (MenuIcon)
 *  ۳) آیکن افزودن دستگاه (AddIcon)
 *
 * با کلیک روی دکمه جمع‌کردن، کل سایدبار (muirtl-kdbppf-sidebar) با انیمیشن محو
 * می‌شود و پس از بسته شدن، همان دکمه به‌صورت آیکن شناور (sidebarReopen در
 * MainPage) در همان گوشه نمایش داده می‌شود تا با کلیک مجدد سایدبار بازگردد.
 */
const MainToolbar = ({ onToggleDevices, onToggleFilters, filtersOpen, filterActive }) => {
  const { classes } = useStyles();
  const navigate = useNavigate();
  const t = useTranslation();

  const deviceReadonly = useDeviceReadonly();

  const devices = useSelector((state) => state.devices.items);
  const devicesLoaded = useSelector((state) => state.devices.loaded);

  return (
    <Toolbar className={classes.toolbar} disableGutters>
      <IconButton color={filtersOpen ? 'primary' : 'default'} onClick={onToggleFilters}>
        <Tooltip
          title={t(filtersOpen ? 'deviceListHideFilters' : 'deviceListShowFilters')}
          placement="bottom"
        >
          <Badge color="primary" variant="dot" invisible={!filterActive}>
            <FilterListIcon />
          </Badge>
        </Tooltip>
      </IconButton>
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
      <Box className={classes.spacer} />
    </Toolbar>
  );
};

export default MainToolbar;
