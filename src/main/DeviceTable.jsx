import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  useMediaQuery,
  useTheme,
  Box,
  Chip,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import CloseIcon from '@mui/icons-material/Close';
import { devicesActions, sessionActions } from '../store';
import { useAsyncTask } from '../reactHelper';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatDeviceStatus, getDeviceStatusColor } from '../common/util/formatter';
import { useAdministrator } from '../common/util/permissions';
import { PaginationFooterRow, useTablePagination } from '../common/components/TablePagination';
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

const SEARCHABLE_COLUMNS = [
  { field: 'uniqueId', translation: 'deviceImei' },
  { field: 'model', translation: 'deviceModel' },
  { field: 'phone', translation: 'sharedPhone' },
  { field: 'name', translation: 'sharedName' },
  { field: 'group', translation: 'deviceGroup' },
];

/*
 * عرض جدول دستگاه‌ها دقیقاً 40vw (40 درصد عرض صفحه نمایش کاربر) است؛ حداقل و
 * حداکثر عرض هر دو برابر همان مقدار تنظیم شده‌اند (requirement #1). چیدمان
 * ستون‌ها از حالت fixed به auto تغییر کرده است تا عرض هر ستون به نسبت محتوای
 * آن توزیع شود (requirement #2) و محتوای طولانی به خط بعدی منتقل شود.
 * در نمایشگرهای موبایل/تبلت (زیر md) جدول به‌صورت تمام‌عرض باقی می‌ماند.
 *
 * ستون فیلترها (rail) در چیدمان RTL به‌عنوان اولین فرزند flex پیش از پنل جدول
 * رندر می‌شود تا در سمت راست جدول و قبل از ستون «ردیف» و بقیه ستون‌ها قرار
 * بگیرد (requirement #4). باز و بسته کردن ستون فیلترها از طریق آیکن فیلترهای
 * نوار ابزار (MainToolbar) انجام می‌شود؛ به همین دلیل دکمه شناور داخلی حذف
 * شده است.
 *
 * دکمه‌های فیلتر بر اساس وضعیتی که نشان می‌دهند رنگ می‌گیرند (requirement #2):
 * نقطه رنگی هر دکمه همیشه با رنگ وضعیت متناظر (هماهنگ با ستون «وضعیت» جدول)
 * نمایش داده می‌شود و با انتخاب فیلتر، کل دکمه با همان رنگ پر می‌شود.
 *
 * وقتی ستون فیلترها (rail) بسته می‌شود، جدول و ردیف صفحه‌بندی با کلاس‌های
 * tableExpanded و footerTableExpanded تمام عرض آزادشده را اشغال می‌کنند تا
 * فضای خالی باقی نماند؛ با باز شدن دوباره فیلترها، عرض به 40vw برمی‌گردد.
 */
const TABLE_WIDTH_STYLES = {
  width: '40vw',
  minWidth: '40vw',
  maxWidth: '40vw',
};

const useStyles = makeStyles()((theme) => ({
  root: {
    display: 'flex',
    flexDirection: 'row',
    height: '100%',
    width: '100%',
    minHeight: 0,
    alignItems: 'stretch',
    position: 'relative',
    [theme.breakpoints.down('md')]: {
      flexDirection: 'column',
    },
  },
  tablePane: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    minHeight: 0,
  },
  tableScroll: {
    flex: 1,
    overflow: 'auto',
    minHeight: 0,
  },
  table: {
    tableLayout: 'auto',
    ...TABLE_WIDTH_STYLES,
    [theme.breakpoints.down('md')]: {
      width: '100%',
      minWidth: 0,
      maxWidth: 'none',
    },
  },
  /* پس از table تعریف شده تا در cascade emotion بر آن پیروز شود */
  tableExpanded: {
    width: '100%',
    minWidth: '100%',
    maxWidth: '100%',
  },
  headerCell: {
    fontWeight: 600,
    whiteSpace: 'normal',
    color: theme.palette.text.secondary,
    fontSize: '0.72rem',
  },
  searchCell: {
    padding: theme.spacing(0.5, 0.75),
  },
  searchInput: {
    fontSize: '0.75rem',
    '& .MuiInputBase-input': {
      fontSize: '0.75rem',
      padding: theme.spacing(0.5, 0.75),
      /* جلوگیری از بزرگ شدن عرض ستون‌ها بر اساس عرض ذاتی input در چیدمان auto */
      width: 0,
      minWidth: '100%',
    },
  },
  searchSelect: {
    fontSize: '0.75rem',
    '& .MuiSelect-select': {
      paddingTop: theme.spacing(0.4),
      paddingBottom: theme.spacing(0.4),
      fontSize: '0.75rem',
    },
    '& .MuiInputBase-input': {
      width: 0,
      minWidth: '100%',
    },
  },
  bodyCell: {
    fontSize: '0.75rem',
    /* محتوای طولانی به‌جای بریده شدن، در خط بعدی ادامه پیدا می‌کند (requirement #2) */
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    wordBreak: 'break-word',
    cursor: 'pointer',
    paddingTop: theme.spacing(0.5),
    paddingBottom: theme.spacing(0.5),
    paddingInline: theme.spacing(0.75),
  },
  rowNumberCell: {
    color: theme.palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  },
  imeiCell: {
    fontVariantNumeric: 'tabular-nums',
    fontSize: '0.72rem',
    direction: 'ltr',
    textAlign: 'end',
    overflowWrap: 'anywhere',
  },
  phoneCell: {
    fontVariantNumeric: 'tabular-nums',
    direction: 'ltr',
    textAlign: 'end',
    fontSize: '0.72rem',
  },
  statusCell: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
    fontSize: '0.75rem',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  success: {
    color: theme.palette.success.main,
  },
  error: {
    color: theme.palette.error.main,
  },
  neutral: {
    color: theme.palette.neutral.main,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  rail: {
    width: 176,
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    padding: theme.spacing(1),
    /* فاصله rail تا جدول در سمت پایانی (چپ در RTL) آن ایجاد می‌شود */
    marginInlineEnd: theme.spacing(1),
    borderRadius: theme.shape.borderRadius,
    overflow: 'auto',
  },
  railTitle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    marginBottom: theme.spacing(0.5),
  },
  railButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    padding: theme.spacing(0.5, 1),
    borderRadius: 8,
    border: `1px solid ${theme.palette.divider}`,
    backgroundColor: 'transparent',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontFamily: 'inherit',
    color: theme.palette.text.primary,
    textAlign: 'start',
    width: '100%',
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
    },
  },
  /*
   * دکمه فیلتر انتخاب‌شده (requirement #2): رنگ پس‌زمینه و حاشیه بر اساس رنگ
   * وضعیت متناظر به‌صورت inline روی هر دکمه اعمال می‌شود؛ این کلاس فقط رنگ متن
   * و برچسب تعداد را سفید می‌کند.
   */
  railButtonSelected: {
    color: '#FFFFFF',
  },
  railLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    minWidth: 0,
  },
  /* نقطه رنگی متناظر با وضعیت فیلتر؛ رنگ نهایی به‌صورت inline تنظیم می‌شود */
  railDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    flexShrink: 0,
  },
  railCount: {
    fontSize: '0.68rem',
    fontVariantNumeric: 'tabular-nums',
    backgroundColor: theme.palette.action.selected,
    borderRadius: 10,
    padding: theme.spacing(0.1, 0.75),
  },
  railCountSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    color: '#FFFFFF',
  },
  chipsRow: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: theme.spacing(0.75),
    padding: theme.spacing(1),
  },
  footerTable: {
    borderTop: `1px solid ${theme.palette.divider}`,
    /* هم‌عرض با جدول اصلی برای تراز بودن ردیف صفحه‌بندی */
    ...TABLE_WIDTH_STYLES,
    [theme.breakpoints.down('md')]: {
      width: '100%',
      minWidth: 0,
      maxWidth: 'none',
    },
  },
  /* پس از footerTable تعریف شده تا در cascade emotion بر آن پیروز شود */
  footerTableExpanded: {
    width: '100%',
    minWidth: '100%',
    maxWidth: '100%',
  },
  emptyCell: {
    color: theme.palette.text.secondary,
    textAlign: 'center',
    padding: theme.spacing(3),
  },
}));

const DeviceTable = ({ devices, category, onCategoryChange, filtersOpen, onFiltersToggle }) => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const t = useTranslation();
  const theme = useTheme();

  const tablet = useMediaQuery(theme.breakpoints.down('md'));

  const admin = useAdministrator();
  const allDevices = useSelector((state) => state.devices.items);
  const positions = useSelector((state) => state.session.positions);
  const groups = useSelector((state) => state.groups.items);
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  // بازنوسازی دوره‌ای برای تازه ماندن دسته‌بندی‌ها بر اساس زمان
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setTick((value) => value + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  useAsyncTask(
    async ({ signal }) => {
      const response = await fetchOrThrow('api/devices', { signal });
      dispatch(devicesActions.refresh(await response.json()));
      // موقعیت‌های اولیه برای دسته‌بندی دستگاه‌ها لازم است (حتی پیش از اولین پیام سوکت)
      const positionsResponse = await fetchOrThrow('api/positions', { signal });
      dispatch(sessionActions.updatePositions(await positionsResponse.json()));
    },
    [dispatch],
  );

  /*
   * دسته فیلتر فعال و وضعیت باز/بسته ستون فیلترها در صفحه اصلی (MainPage)
   * نگه داشته می‌شوند تا فیلتر انتخابی علاوه بر جدول، روی نقشه نیز اعمال شود
   * (requirement #3) و آیکن فیلترهای نوار ابزار بتواند ستون فیلترها را باز و
   * بسته کند (requirement #4).
   */
  const expandTable = !tablet && !filtersOpen;
  const [columnSearch, setColumnSearch] = useState({
    uniqueId: '',
    model: '',
    phone: '',
    name: '',
    group: '',
    status: '',
  });

  const setSearch = (field, value) =>
    setColumnSearch((previous) => ({ ...previous, [field]: value }));

  // تعداد هر دسته بر اساس کل دستگاه‌ها (مستقل از جستجو)؛ tick آن را هر دقیقه تازه می‌کند
  const counts = useMemo(
    () => deviceCategoryCounts(allDevices, positions),
    // eslint-disable-next-line @eslint-react/exhaustive-deps
    [allDevices, positions, tick],
  );

  const groupName = useCallback(
    (device) => (device.groupId && groups[device.groupId]?.name) || '',
    [groups],
  );

  const filteredDevices = useMemo(() => {
    const nowMs = Date.now();
    const query = Object.fromEntries(
      Object.entries(columnSearch).map(([field, value]) => [field, value.trim().toLowerCase()]),
    );
    return devices
      .filter((device) => categoryMatches(device, positions[device.id], category, nowMs))
      .filter((device) => {
        // فیلتر ستون وضعیت بر اساس وضعیت یکپارچه دستگاه (requirement #3)
        if (
          query.status &&
          resolveDeviceStatus(device, positions[device.id], nowMs) !== query.status
        ) {
          return false;
        }
        return SEARCHABLE_COLUMNS.every(({ field }) => {
          const needle = query[field];
          if (!needle) {
            return true;
          }
          const haystack = field === 'group' ? groupName(device) : (device[field] || '').toString();
          return haystack.toLowerCase().includes(needle);
        });
      });
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [devices, positions, category, columnSearch, groupName, tick]);

  const pagination = useTablePagination(filteredDevices, {
    defaultPageSize: 10,
    storageKey: 'deviceListPageSize',
  });

  const searchClearAdornment = (field) =>
    columnSearch[field] ? (
      <IconButton size="small" edge="end" onClick={() => setSearch(field, '')}>
        <CloseIcon style={{ fontSize: 14 }} />
      </IconButton>
    ) : null;

  const renderCategoryButton = (key) => {
    const selected = category === key;
    /*
     * رنگ دکمه فیلتر بر اساس وضعیت متناظر آن (requirement #2)؛ هماهنگ با رنگ
     * نقطه ستون «وضعیت» جدول (getDeviceStatusColor).
     */
    const mainColor =
      theme.palette[deviceCategoryColorKeys[key]]?.main || theme.palette.primary.main;
    return (
      <button
        key={key}
        type="button"
        className={`${classes.railButton} ${selected ? classes.railButtonSelected : ''}`}
        style={selected ? { backgroundColor: mainColor, borderColor: mainColor } : undefined}
        onClick={() => onCategoryChange(key)}
      >
        <span className={classes.railLabel}>
          <span className={classes.railDot} style={{ backgroundColor: mainColor }} />
          <span>{t(CATEGORY_TRANSLATIONS[key])}</span>
        </span>
        <span className={`${classes.railCount} ${selected ? classes.railCountSelected : ''}`}>
          {counts[key]}
        </span>
      </button>
    );
  };

  const renderCategoryChip = (key) => {
    const mainColor =
      theme.palette[deviceCategoryColorKeys[key]]?.main || theme.palette.primary.main;
    return (
      <Chip
        key={key}
        className={classes.chip}
        color={category === key ? 'primary' : 'default'}
        label={`${t(CATEGORY_TRANSLATIONS[key])} (${counts[key]})`}
        onClick={() => onCategoryChange(key)}
        size="small"
        icon={<span className={classes.railDot} style={{ backgroundColor: mainColor }} />}
      />
    );
  };

  return (
    <Box className={classes.root}>
      {/*
       * در حالت موبایل/تبلت به‌جای ستون فیلترها، چیپ‌های فیلتر نمایش داده
       * می‌شوند؛ نمایش آن‌ها نیز تابع وضعیت باز/بسته فیلترهاست تا آیکن فیلتر
       * نوار ابزار در موبایل هم کارساز باشد (requirement #4).
       */}
      {tablet && filtersOpen && (
        <Box className={classes.chipsRow}>{deviceCategoryKeys.map(renderCategoryChip)}</Box>
      )}
      {/*
       * ستون فیلترها پیش از پنل جدول رندر می‌شود؛ در چیدمان RTL اولین فرزند
       * flex در سمت راست قرار می‌گیرد، بنابراین rail دقیقاً در سمت راست جدول
       * و قبل از ستون «ردیف» و ستون‌های بعدی دیده می‌شود (requirement #4).
       * باز و بسته کردن آن از طریق آیکن فیلترهای نوار ابزار انجام می‌شود.
       */}
      {!tablet && filtersOpen && (
        <Paper className={classes.rail} elevation={0}>
          <Box className={classes.railTitle}>
            <Typography variant="subtitle2">{t('deviceListFilters')}</Typography>
            <IconButton size="small" onClick={() => onFiltersToggle(false)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
          {deviceCategoryKeys.map(renderCategoryButton)}
        </Paper>
      )}
      <Box className={classes.tablePane}>
        <Box className={classes.tableScroll}>
          <Table
            className={cx(classes.table, expandTable && classes.tableExpanded)}
            size="small"
            stickyHeader
          >
            <TableHead>
              <TableRow>
                <TableCell className={classes.headerCell}>{t('sharedRowNumber')}</TableCell>
                <TableCell className={classes.headerCell}>{t('deviceImei')}</TableCell>
                <TableCell className={classes.headerCell}>{t('deviceModel')}</TableCell>
                <TableCell className={classes.headerCell}>{t('sharedPhone')}</TableCell>
                <TableCell className={classes.headerCell}>{t('sharedName')}</TableCell>
                <TableCell className={classes.headerCell}>{t('deviceGroup')}</TableCell>
                <TableCell className={classes.headerCell}>{t('deviceStatus')}</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className={classes.searchCell} />
                {SEARCHABLE_COLUMNS.map(({ field, translation }) => (
                  <TableCell key={field} className={classes.searchCell}>
                    <TextField
                      className={classes.searchInput}
                      value={columnSearch[field]}
                      onChange={(event) => setSearch(field, event.target.value)}
                      placeholder={t(translation)}
                      size="small"
                      fullWidth
                      slotProps={{
                        input: {
                          endAdornment: searchClearAdornment(field),
                        },
                      }}
                    />
                  </TableCell>
                ))}
                <TableCell className={classes.searchCell}>
                  <Select
                    className={classes.searchSelect}
                    value={columnSearch.status}
                    onChange={(event) => setSearch('status', event.target.value)}
                    size="small"
                    fullWidth
                    displayEmpty
                    renderValue={(value) =>
                      value ? formatDeviceStatus(value, t) : t('deviceStatus')
                    }
                  >
                    <MenuItem value="">
                      <em>{t('deviceCategoryAll')}</em>
                    </MenuItem>
                    {deviceStatusKeys.map((key) => (
                      <MenuItem key={key} value={key}>
                        {formatDeviceStatus(key, t)}
                      </MenuItem>
                    ))}
                  </Select>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pagination.pageItems.map((device, index) => {
                const deviceStatus = resolveDeviceStatus(device, positions[device.id]);
                const statusColor = getDeviceStatusColor(deviceStatus);
                const disabled = !admin && device.disabled;
                return (
                  <TableRow
                    key={device.id}
                    hover
                    selected={selectedDeviceId === device.id}
                    onClick={() => {
                      if (!disabled) {
                        dispatch(devicesActions.selectId(device.id));
                      }
                    }}
                    className={disabled ? classes.rowDisabled : null}
                  >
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
                  </TableRow>
                );
              })}
              {pagination.pageItems.length === 0 && (
                <TableRow>
                  <TableCell className={classes.emptyCell} colSpan={7}>
                    {t('sharedNoData')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Box>
        <Table
          className={cx(classes.footerTable, expandTable && classes.footerTableExpanded)}
          size="small"
        >
          <tfoot>
            <PaginationFooterRow
              colSpan={7}
              page={pagination.page}
              totalPages={pagination.totalPages}
              pageSize={pagination.pageSize}
              total={pagination.total}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
            />
          </tfoot>
        </Table>
      </Box>
    </Box>
  );
};

export default DeviceTable;
