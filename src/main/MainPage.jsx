import { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import { IconButton, Paper, Tooltip } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import MenuIcon from '@mui/icons-material/Menu';
import DeviceTable from './DeviceTable';
import { devicesActions } from '../store';
import BottomMenu from '../common/components/BottomMenu';
import EventsDrawer from './EventsDrawer';
import useFilter from './useFilter';
import MainToolbar from './MainToolbar';
import { useAttributePreference } from '../common/util/preferences';
import { useTranslation } from '../common/components/LocalizationProvider';
import useFeatures from '../common/util/useFeatures';
import usePersistedState from '../common/util/usePersistedState';

const MainMap = lazy(() => import('./MainMap'));

/*
 * کارت وضعیت دستگاه فقط پس از انتخاب دستگاه بارگذاری می‌شود (requirement #2 -
 * سرعت): این کارت به MapView و کتابخانه‌ی سنگین نقشه وابسته است و با بارگذاری
 * تنبل، maplibre-gl از مسیر راه‌اندازی اولیه‌ی صفحه حذف می‌شود و فقط با باز
 * شدن صفحه نقشه/انتخاب دستگاه دریافت می‌شود.
 */
const StatusCard = lazy(() => import('../common/components/StatusCard'));

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
  },
  sidebar: {
    pointerEvents: 'none',
    backgroundColor: theme.palette.keyhan.sidebarBackground,
    color: theme.palette.keyhan.sidebarTextColor,
    display: 'flex',
    flexDirection: 'column',
    opacity: 1,
    visibility: 'visible',
    transform: 'none',
    transition: 'opacity 300ms ease, transform 300ms ease, visibility 0s linear 0s',
    [theme.breakpoints.up('md')]: {
      position: 'fixed',
      left: 0,
      top: 0,
      height: `calc(100% - ${theme.spacing(3)})`,
      /*
       * عرض سایدبار صفحه نقشه دقیقاً 25 درصد عرض صفحه نمایش کاربر (requirement #1):
       * width، minWidth و maxWidth هر سه 25vw هستند تا حداقل و حداکثر عرض پنل
       * مستقل از محتوای آن همیشه 25vw (25vw تا 25vw) باقی بماند.
       */
      width: '25vw',
      minWidth: '25vw',
      maxWidth: '25vw',
      margin: theme.spacing(1.5),
      zIndex: 3,
    },
    [theme.breakpoints.down('md')]: {
      height: '100%',
      width: '100%',
    },
  },
  /*
   * سایدبار صفحه اصلی دقیقاً 25vw (25 درصد عرض صفحه نمایش کاربر) است و نوار
   * نقشه کل ارتفاع صفحه را در سمت پایان (چپ در RTL) می‌پوشاند و مابقی صفحه
   * (calc(75vw - 24px)) را پر می‌کند. پنل سایدبار (جدول دستگاه‌ها + ستون
   * فیلترها) با عرض ثابت 25vw در سمت آغاز (راست در RTL) قرار می‌گیرد؛ به این
   * ترتیب نقشه دیگر زیر سایدبار پنهان نمی‌شود. با بسته شدن سایدبار در
   * دسکتاپ، نوار نقشه برای پر کردن فضای آزادشده به‌صورت خودکار تمام‌عرض می‌شود.
   */
  mapPanel: {
    position: 'fixed',
    top: 0,
    bottom: 0,
    insetInlineEnd: 0,
    width: theme.dimensions.mapPanelWidthDesktop,
    zIndex: 1,
  },
  mapPanelFull: {
    width: '100%',
  },
  /*
   * بسته‌شدن کامل سایدبار با محو شدن نرم (requirement #2): پس از پایان انیمیشن،
   * visibility: hidden باعث می‌شود کل پنل شامل نوار ابزار، لیست دستگاه‌ها و منوی
   * پایین غیرقابل تعامل و نامرئی شود. دکمه شناور بازگشت (sidebarReopen) جایگزین می‌شود.
   */
  sidebarClosed: {
    opacity: 0,
    visibility: 'hidden',
    transform: 'scale(0.97)',
    pointerEvents: 'none',
    transition: 'opacity 300ms ease, transform 300ms ease, visibility 0s linear 300ms',
  },
  sidebarReopen: {
    pointerEvents: 'auto',
    position: 'fixed',
    top: theme.spacing(2),
    insetInlineStart: theme.spacing(2),
    zIndex: 6,
    backgroundColor: theme.palette.glass.base,
    backgroundImage: 'none',
    border: `1px solid ${theme.palette.glass.hairline}`,
    boxShadow: theme.palette.glass.shadow,
    backdropFilter: 'blur(14px) saturate(180%)',
    WebkitBackdropFilter: 'blur(14px) saturate(180%)',
    opacity: 1,
  },
  /*
   * دکمه شناور بازگشایی سایدبار با همان آیکن دکمه جمع‌کردن نوار ابزار نمایش
   * داده می‌شود تا از دید کاربر «همان دکمه» باشد (requirement #4).
   */
  header: {
    pointerEvents: 'auto',
    zIndex: 6,
    backgroundColor: theme.palette.keyhan.headerBackground,
    color: theme.palette.keyhan.headerTextColor,
    borderColor: theme.palette.keyhan.borderColor,
    '& .MuiIconButton-root': {
      color: theme.palette.keyhan.headerIconColor,
      backgroundColor: theme.palette.keyhan.headerIconBackground,
    },
  },
  footer: {
    pointerEvents: 'auto',
    zIndex: 5,
  },
  middle: {
    flex: 1,
    display: 'grid',
    minHeight: 0,
  },
  contentMap: {
    pointerEvents: 'auto',
    gridArea: '1 / 1',
  },
  contentList: {
    pointerEvents: 'auto',
    backgroundColor: theme.palette.keyhan.contentBackground,
    color: theme.palette.keyhan.textColor,
    gridArea: '1 / 1',
    zIndex: 4,
    display: 'flex',
    minHeight: 0,
    opacity: 1,
    visibility: 'visible',
    transition: 'opacity 300ms ease, visibility 0s linear 0s',
  },
  /* در حالت موبایل فقط لیست دستگاه‌ها محو می‌شود و نقشه زیر آن نمایان می‌ماند */
  contentListClosed: {
    opacity: 0,
    visibility: 'hidden',
    transition: 'opacity 300ms ease, visibility 0s linear 300ms',
  },
}));

const MainPage = () => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const theme = useTheme();
  const t = useTranslation();

  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const mapOnSelect = useAttributePreference('mapOnSelect', true);

  const selectedDeviceId = useSelector((state) => state.devices.selectedId);
  const positions = useSelector((state) => state.session.positions);
  const [filteredPositions, setFilteredPositions] = useState([]);
  const selectedPosition = filteredPositions.find(
    (position) => selectedDeviceId && position.deviceId === selectedDeviceId,
  );

  const [filteredDevices, setFilteredDevices] = useState([]);

  /*
   * جستجوی متنی سراسری و فیلترهای popover نوار ابزار حذف شده‌اند. فیلترها و
   * جستجوی ستونی لیست دستگاه‌ها و ستون فیلترها (rail) جایگزین آن شده‌اند. مقدار
   * filter برای سازگاری با useFilter همیشه خالی نگه داشته می‌شود.
   */
  const [filter] = useState({
    statuses: [],
    groups: [],
    geofences: [],
  });

  /*
   * دسته فیلتر فعال و وضعیت باز/بسته ستون فیلترها در سطح صفحه اصلی نگه داشته
   * می‌شوند تا علاوه بر جدول سایدبار، روی نمایش دستگاه‌ها روی نقشه نیز اعمال
   * شوند (requirement #3) و دکمه فیلترهای نوار ابزار بتواند ستون فیلترها را
   * باز و بسته کند (requirement #4).
   *
   * فیلتر پیش‌فرض «همه دستگاه‌ها» (رفع باگ #3): دسته انتخابی دیگر در
   * localStorage ذخیره نمی‌شود تا هر بار ورود به صفحه اصلی/وب‌سایت، به‌صورت
   * خودکار فیلتر «همه دستگاه‌ها» انتخاب و همه دستگاه‌ها روی نقشه نمایش داده
   * شوند؛ انتخاب‌های قبلی کاربر فقط برای همان نشست اعتبار دارند.
   */
  const [category, setCategory] = useState('all');
  const [filtersOpen, setFiltersOpen] = usePersistedState('deviceListFiltersOpen', true);

  const [devicesOpen, setDevicesOpen] = useState(desktop);
  const [eventsOpen, setEventsOpen] = useState(false);

  const onEventsClick = useCallback(() => setEventsOpen(true), [setEventsOpen]);

  useEffect(() => {
    if (!desktop && mapOnSelect && selectedDeviceId) {
      setDevicesOpen(false);
    }
  }, [desktop, mapOnSelect, selectedDeviceId]);

  /*
   * فیلتر دسته rail روی دستگاه‌ها و موقعیت‌های نقشه اعمال می‌شود (requirement
   * #3): با انتخاب هر فیلتر، نقشه نیز فقط دستگاه‌های منطبق را نشان می‌دهد.
   */
  useFilter('', filter, '', true, positions, setFilteredDevices, setFilteredPositions, category);

  return (
    <div className={classes.root}>
      {/*
       * نوار نقشه در دسکتاپ داخل کلاس mapPanel قرار می‌گیرد تا کل فضای باقی‌مانده
       * پس از سایدبار 25vw را (calc(75vw - 24px)) پر کند؛ با بسته شدن سایدبار
       * تمام‌عرض می‌شود (کلاس mapPanelFull). در موبایل نقشه مانند قبل زیر لیست
       * دستگاه‌ها و تمام‌عرض رندر می‌شود.
       */}
      {desktop && (
        <div className={cx(classes.mapPanel, !devicesOpen && classes.mapPanelFull)}>
          <Suspense fallback={null}>
            <MainMap
              filteredPositions={filteredPositions}
              selectedPosition={selectedPosition}
              onEventsClick={onEventsClick}
            />
          </Suspense>
        </div>
      )}
      {/*
       * در دسکتاپ با کلیک روی دکمه جمع‌کردن (آیکن منو در ابتدای سمت پایانی نوار
       * ابزار، جایگاه قبلی دکمه فیلترها)، کل سایدبار با انیمیشن محو بسته می‌شود؛
       * در موبایل فقط لیست دستگاه‌ها محو می‌شود و نقشه نمایان می‌ماند
       * (requirement #2 و #4).
       */}
      <div className={cx(classes.sidebar, desktop && !devicesOpen && classes.sidebarClosed)}>
        {!features.disableDeviceList && (
          <Paper square elevation={3} className={classes.header}>
            <MainToolbar
              onToggleDevices={() => setDevicesOpen((value) => !value)}
              onToggleFilters={() => setFiltersOpen((value) => !value)}
              filtersOpen={filtersOpen}
              filterActive={category !== 'all'}
            />
          </Paper>
        )}
        <div className={classes.middle}>
          {!desktop && (
            <div className={classes.contentMap}>
              <Suspense fallback={null}>
                <MainMap
                  filteredPositions={filteredPositions}
                  selectedPosition={selectedPosition}
                  onEventsClick={onEventsClick}
                />
              </Suspense>
            </div>
          )}
          {!features.disableDeviceList && (
            <Paper
              square
              className={cx(
                classes.contentList,
                !desktop && !devicesOpen && classes.contentListClosed,
              )}
            >
              <DeviceTable
                devices={filteredDevices}
                category={category}
                onCategoryChange={setCategory}
                filtersOpen={filtersOpen}
                onFiltersToggle={setFiltersOpen}
              />
            </Paper>
          )}
        </div>
        {desktop && !features.disableTabs && (
          <div className={classes.footer}>
            <BottomMenu />
          </div>
        )}
      </div>
      {/*
       * پس از بسته شدن کامل سایدبار در دسکتاپ، همان دکمه جمع‌کردن (با همان
       * آیکن MenuIcon) به‌صورت شناور نمایش داده می‌شود تا با کلیک روی آن سایدبار
       * دوباره باز شود (requirement #4).
       */}
      {desktop && !features.disableDeviceList && !devicesOpen && (
        <Tooltip title={t('deviceListShow')} placement="left">
          <IconButton
            className={classes.sidebarReopen}
            onClick={() => setDevicesOpen(true)}
            size="medium"
          >
            <MenuIcon />
          </IconButton>
        </Tooltip>
      )}
      <EventsDrawer open={eventsOpen} onClose={() => setEventsOpen(false)} />
      {selectedDeviceId && !features.disableStatusCard && (
        <Suspense fallback={null}>
          <StatusCard
            deviceId={selectedDeviceId}
            position={selectedPosition}
            anchorToMarker
            onClose={() => dispatch(devicesActions.selectId(null))}
            desktopPadding={
              features.disableDeviceList || !devicesOpen
                ? 0
                : theme.dimensions.devicePanelWidthDesktop
            }
          />
        </Suspense>
      )}
    </div>
  );
};

export default MainPage;
