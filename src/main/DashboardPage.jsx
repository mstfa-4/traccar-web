import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Chip,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { devicesActions, groupsActions, sessionActions } from '../store';
import { useAsyncTask } from '../reactHelper';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatDeviceStatus, getDeviceStatusColor } from '../common/util/formatter';
import { useAdministrator } from '../common/util/permissions';
import { PaginationFooterRow, useTablePagination } from '../common/components/TablePagination';
import BottomMenu from '../common/components/BottomMenu';
import useFeatures from '../common/util/useFeatures';
import fetchOrThrow from '../common/util/fetchOrThrow';
import {
  deviceCategoryKeys,
  deviceCategoryColorKeys,
  deviceCategoryCounts,
  categoryMatches,
  deviceStatusKeys,
  resolveDeviceStatus,
} from './deviceCategories';

const CATEGORY_TRANSLATIONS = {
  all: 'deviceCategoryAll',
  moving: 'deviceCategoryMoving',
  engineOff: 'deviceCategoryEngineOff',
  idle: 'deviceCategoryIdle',
  disconnected: 'deviceCategoryDisconnected',
  noPosition: 'deviceCategoryNoPosition',
  neverPositioned: 'deviceCategoryNeverPositioned',
};

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    padding: theme.spacing(1, 1.5),
    flexWrap: 'wrap',
  },
  title: {
    fontWeight: 600,
    fontSize: '1.05rem',
    marginInlineEnd: theme.spacing(1),
  },
  searchField: {
    minWidth: 200,
    flex: 1,
    maxWidth: 420,
    '& .MuiInputBase-input': {
      fontSize: '0.85rem',
    },
  },
  filterField: {
    minWidth: 150,
    maxWidth: 220,
    '& .MuiInputBase-input': {
      fontSize: '0.85rem',
    },
  },
  chipsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(0.75),
    padding: theme.spacing(0.5, 1.5),
  },
  tableScroll: {
    flex: 1,
    overflow: 'auto',
    minHeight: 0,
  },
  headerCell: {
    fontWeight: 600,
    whiteSpace: 'normal',
    color: theme.palette.text.secondary,
    fontSize: '0.78rem',
  },
  bodyCell: {
    fontSize: '0.8rem',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    paddingTop: theme.spacing(0.75),
    paddingBottom: theme.spacing(0.75),
    paddingInline: theme.spacing(1),
  },
  rowNumberCell: {
    color: theme.palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  },
  imeiCell: {
    fontVariantNumeric: 'tabular-nums',
    direction: 'ltr',
    textAlign: 'end',
    overflowWrap: 'anywhere',
  },
  phoneCell: {
    fontVariantNumeric: 'tabular-nums',
    direction: 'ltr',
    textAlign: 'end',
  },
  statusCell: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  actionCell: {
    width: 1,
    whiteSpace: 'nowrap',
  },
  rowDisabled: {
    opacity: 0.5,
  },
  emptyCell: {
    color: theme.palette.text.secondary,
    textAlign: 'center',
    padding: theme.spacing(3),
  },
  subtitle: {
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
  },
}));

/*
 * صفحه پیشخوان (SITE/dashboard): اولین صفحه‌ای که کاربر پس از ورود به وب‌سایت
 * و حساب کاربری خود به آن ارجاع داده می‌شود.
 *
 * جدول همه دستگاه‌ها با ستون‌های ردیف - IMEI - مدل ردیاب - تلفن - نام خودرو -
 * گروه - وضعیت، به همراه جستجوی متنی در همه ستون‌ها، فیلتر گروه، فیلتر وضعیت و
 * فیلترهای دسته‌ای (چیپ‌های بالای جدول). با کلیک روی هر ردیف، دستگاه انتخاب و
 * کاربر به صفحه نقشه (SITE/map) منتقل می‌شود.
 */
const DashboardPage = () => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();

  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

  const admin = useAdministrator();

  const devices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const groups = useSelector((state) => state.groups.items);

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [category, setCategory] = useState('all');

  const deviceList = useMemo(() => Object.values(devices), [devices]);

  useAsyncTask(
    async ({ signal }) => {
      const response = await fetchOrThrow('api/devices', { signal });
      dispatch(devicesActions.refresh(await response.json()));
      const positionsResponse = await fetchOrThrow('api/positions', { signal });
      dispatch(sessionActions.updatePositions(await positionsResponse.json()));
      const groupsResponse = await fetchOrThrow('api/groups', { signal });
      dispatch(groupsActions.refresh(await groupsResponse.json()));
    },
    [dispatch],
  );

  // بازنوسازی دوره‌ای برای تازه ماندن دسته‌بندی‌ها بر اساس زمان
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((value) => value + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  const counts = useMemo(
    () => deviceCategoryCounts(devices, positions),
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [devices, positions, tick],
  );

  const groupOptions = useMemo(
    () => Object.values(groups).sort((a, b) => (a.name || '').localeCompare(b.name || '')),
    [groups],
  );

  const groupName = useCallback(
    (device) => (device.groupId && groups[device.groupId]?.name) || '',
    [groups],
  );

  const filteredDevices = useMemo(() => {
    const nowMs = Date.now();
    const needle = search.trim().toLowerCase();
    return deviceList
      .filter((device) => categoryMatches(device, positions[device.id], category, nowMs))
      .filter((device) => !groupFilter || device.groupId === Number(groupFilter))
      .filter(
        (device) =>
          !statusFilter ||
          resolveDeviceStatus(device, positions[device.id], nowMs) === statusFilter,
      )
      .filter((device) => {
        if (!needle) {
          return true;
        }
        const haystack = [
          device.uniqueId,
          device.model,
          device.phone,
          device.name,
          device.attributes?.coding,
          groupName(device),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(needle);
      });
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [deviceList, positions, category, groupFilter, statusFilter, search, groupName, tick]);

  const pagination = useTablePagination(filteredDevices, {
    defaultPageSize: 20,
    storageKey: 'dashboardPageSize',
  });

  const onRowClick = (device) => {
    dispatch(devicesActions.selectId(device.id));
    navigate('/map');
  };

  return (
    <div className={classes.root}>
      <Paper square elevation={3} className={classes.header}>
        <Typography className={classes.title}>{t('dashboardTitle')}</Typography>
        <Typography className={classes.subtitle}>
          {t('dashboardDeviceCount')} {pagination.total}
        </Typography>
        <TextField
          className={classes.searchField}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('dashboardSearchDevices')}
          size="small"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch('')}>
                    <CloseIcon style={{ fontSize: 16 }} />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <TextField
          className={classes.filterField}
          select
          value={groupFilter}
          onChange={(event) => setGroupFilter(event.target.value)}
          size="small"
          label={t('deviceGroup')}
        >
          <MenuItem value="">{t('deviceCategoryAll')}</MenuItem>
          {groupOptions.map((group) => (
            <MenuItem key={group.id} value={String(group.id)}>
              {group.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          className={classes.filterField}
          select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          size="small"
          label={t('deviceStatus')}
        >
          <MenuItem value="">{t('deviceCategoryAll')}</MenuItem>
          {deviceStatusKeys.map((key) => (
            <MenuItem key={key} value={key}>
              {formatDeviceStatus(key, t)}
            </MenuItem>
          ))}
        </TextField>
      </Paper>
      <Box className={classes.chipsRow}>
        {deviceCategoryKeys.map((key) => {
          const mainColor =
            theme.palette[deviceCategoryColorKeys[key]]?.main || theme.palette.primary.main;
          return (
            <Chip
              key={key}
              size="small"
              color={category === key ? 'primary' : 'default'}
              label={`${t(CATEGORY_TRANSLATIONS[key])} (${counts[key]})`}
              onClick={() => setCategory(key)}
              icon={<span className={classes.statusDot} style={{ backgroundColor: mainColor }} />}
            />
          );
        })}
      </Box>
      <Box className={classes.tableScroll}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell className={classes.headerCell}>{t('sharedRowNumber')}</TableCell>
              <TableCell className={classes.headerCell}>{t('deviceImei')}</TableCell>
              <TableCell className={classes.headerCell}>{t('dashboardModel')}</TableCell>
              <TableCell className={classes.headerCell}>{t('sharedPhone')}</TableCell>
              <TableCell className={classes.headerCell}>{t('dashboardVehicleName')}</TableCell>
              <TableCell className={classes.headerCell}>{t('deviceCoding')}</TableCell>
              <TableCell className={classes.headerCell}>{t('deviceGroup')}</TableCell>
              <TableCell className={classes.headerCell}>{t('deviceStatus')}</TableCell>
              <TableCell className={classes.headerCell} />
            </TableRow>
          </TableHead>
          <TableBody>
            {pagination.pageItems.map((device, index) => {
              const deviceStatus = resolveDeviceStatus(device, positions[device.id]);
              const statusColor = getDeviceStatusColor(deviceStatus);
              const disabled = !admin && device.disabled;
              return (
                <TableRow key={device.id} hover className={disabled ? classes.rowDisabled : null}>
                  <TableCell className={`${classes.bodyCell} ${classes.rowNumberCell}`}>
                    {pagination.rowNumber(index)}
                  </TableCell>
                  <TableCell className={`${classes.bodyCell} ${classes.imeiCell}`}>
                    {device.uniqueId}
                  </TableCell>
                  <TableCell className={classes.bodyCell}>{device.model}</TableCell>
                  <TableCell className={`${classes.bodyCell} ${classes.phoneCell}`}>
                    {device.phone}
                  </TableCell>
                  <TableCell className={classes.bodyCell}>{device.name}</TableCell>
                  <TableCell className={classes.bodyCell}>{device.attributes?.coding}</TableCell>
                  <TableCell className={classes.bodyCell}>{groupName(device)}</TableCell>
                  <TableCell className={classes.bodyCell}>
                    <span className={classes.statusCell}>
                      <span
                        className={classes.statusDot}
                        style={{ backgroundColor: theme.palette[statusColor].main }}
                      />
                      {formatDeviceStatus(deviceStatus, t)}
                    </span>
                  </TableCell>
                  <TableCell className={`${classes.bodyCell} ${classes.actionCell}`}>
                    <Tooltip title={t('dashboardShowOnMap')} placement="left">
                      <IconButton
                        size="small"
                        onClick={() => onRowClick(device)}
                        disabled={disabled}
                      >
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {pagination.pageItems.length === 0 && (
              <TableRow>
                <TableCell className={classes.emptyCell} colSpan={9}>
                  {t('sharedNoData')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>
      <Paper square elevation={3}>
        <Table size="small">
          <tfoot>
            <PaginationFooterRow
              colSpan={9}
              page={pagination.page}
              totalPages={pagination.totalPages}
              pageSize={pagination.pageSize}
              total={pagination.total}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
            />
          </tfoot>
        </Table>
      </Paper>
      {/*
       * در دسکتاپ همان منوی پایین سایدبار (پیشخوان، نقشه، گزارش‌ها، تنظیمات،
       * اعلانات، حساب کاربری) در انتهای پیشخوان نیز نمایش داده می‌شود تا
       * ناوبری کامل باشد؛ در موبایل BottomMenu توسط App رندر می‌شود.
       */}
      {desktop && !features.disableTabs && <BottomMenu />}
    </div>
  );
};

export default DashboardPage;
