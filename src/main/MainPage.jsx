import { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import { IconButton, Paper, Tooltip } from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useDispatch, useSelector } from 'react-redux';
import DnsIcon from '@mui/icons-material/Dns';
import DeviceTable from './DeviceTable';
import BottomMenu from '../common/components/BottomMenu';
import StatusCard from '../common/components/StatusCard';
import { devicesActions } from '../store';
import usePersistedState from '../common/util/usePersistedState';
import EventsDrawer from './EventsDrawer';
import useFilter from './useFilter';
import MainToolbar from './MainToolbar';
import { useAttributePreference } from '../common/util/preferences';
import { useTranslation } from '../common/components/LocalizationProvider';
import useFeatures from '../common/util/useFeatures';

const MainMap = lazy(() => import('./MainMap'));

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
  },
  sidebar: {
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    opacity: 1,
    visibility: 'visible',
    transform: 'scale(1)',
    transition: 'opacity 300ms ease, transform 300ms ease, visibility 0s linear 0s',
    [theme.breakpoints.up('md')]: {
      position: 'fixed',
      left: 0,
      top: 0,
      height: `calc(100% - ${theme.spacing(3)})`,
      width: theme.dimensions.devicePanelWidthDesktop,
      margin: theme.spacing(1.5),
      zIndex: 3,
    },
    [theme.breakpoints.down('md')]: {
      height: '100%',
      width: '100%',
    },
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
  header: {
    pointerEvents: 'auto',
    zIndex: 6,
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
   * جستجوی متنی سراسری حذف شده است (requirement #1 - بخش 2)؛ فیلترها و جستجوی
   * ستونی لیست دستگاه‌ها جایگزین آن شده‌اند. مقدار keyword فقط برای سازگاری
   * useFilter نگه داشته می‌شود و همیشه خالی است.
   */
  const [keyword] = useState('');
  const [filter, setFilter] = usePersistedState('deviceFilter', {
    statuses: [],
    groups: [],
    geofences: [],
  });
  const [filterSort, setFilterSort] = usePersistedState('filterSort', '');
  const [filterMap, setFilterMap] = usePersistedState('filterMap', false);

  const [devicesOpen, setDevicesOpen] = useState(desktop);
  const [eventsOpen, setEventsOpen] = useState(false);

  const onEventsClick = useCallback(() => setEventsOpen(true), [setEventsOpen]);

  useEffect(() => {
    if (!desktop && mapOnSelect && selectedDeviceId) {
      setDevicesOpen(false);
    }
  }, [desktop, mapOnSelect, selectedDeviceId]);

  useFilter(
    keyword,
    filter,
    filterSort,
    filterMap && !features.disableDeviceList,
    positions,
    setFilteredDevices,
    setFilteredPositions,
  );

  return (
    <div className={classes.root}>
      {desktop && (
        <Suspense fallback={null}>
          <MainMap
            filteredPositions={filteredPositions}
            selectedPosition={selectedPosition}
            onEventsClick={onEventsClick}
          />
        </Suspense>
      )}
      {/*
       * در دسکتاپ با کلیک روی دکمه ابتدای نوار ابزار، کل سایدبار با انیمیشن محو
       * بسته می‌شود؛ در موبایل نقشه باید نمایان بماند، بنابراین فقط لیست دستگاه‌ها
       * محو می‌شود (requirement #2).
       */}
      <div className={cx(classes.sidebar, desktop && !devicesOpen && classes.sidebarClosed)}>
        {!features.disableDeviceList && (
          <Paper square elevation={3} className={classes.header}>
            <MainToolbar
              devicesOpen={devicesOpen}
              setDevicesOpen={setDevicesOpen}
              filter={filter}
              setFilter={setFilter}
              filterSort={filterSort}
              setFilterSort={setFilterSort}
              filterMap={filterMap}
              setFilterMap={setFilterMap}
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
              <DeviceTable devices={filteredDevices} />
            </Paper>
          )}
        </div>
        {desktop && !features.disableTabs && (
          <div className={classes.footer}>
            <BottomMenu />
          </div>
        )}
      </div>
      {/* دکمه شناور بازگشایی سایدبار پس از بسته شدن کامل آن در دسکتاپ */}
      {desktop && !features.disableDeviceList && !devicesOpen && (
        <Tooltip title={t('deviceListShow')} placement="left">
          <IconButton
            className={classes.sidebarReopen}
            onClick={() => setDevicesOpen(true)}
            size="medium"
          >
            <DnsIcon />
          </IconButton>
        </Tooltip>
      )}
      <EventsDrawer open={eventsOpen} onClose={() => setEventsOpen(false)} />
      {selectedDeviceId && !features.disableStatusCard && (
        <StatusCard
          deviceId={selectedDeviceId}
          position={selectedPosition}
          onClose={() => dispatch(devicesActions.selectId(null))}
          desktopPadding={
            features.disableDeviceList || !devicesOpen
              ? 0
              : theme.dimensions.devicePanelWidthDesktop
          }
        />
      )}
    </div>
  );
};

export default MainPage;
