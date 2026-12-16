import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Dialog,
  IconButton,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import CheckIcon from '@mui/icons-material/Check';
import MapIcon from '@mui/icons-material/Map';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { devicesActions } from '../store';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatTime } from '../common/util/formatter';
import { useUiPermission } from '../common/util/uiPermissions';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';

/*
 * هر اعلان یک ردیف جدول با ستون‌های درخواستی دارد (requirement #3):
 * IMEI — مدل ردیاب — تلفن — نام خودرو — کدینگ — گروه — موضوع
 * (قطع ارتباط بیش از ۲۴ ساعت) — آخرین ارتباط.
 *
 * مشخصات زنده دستگاه (مدل/تلفن/کدینگ/گروه) از لیست دستگاه‌های کاربر خوانده
 * می‌شود؛ اگر دستگاه حذف یا ویرایش شده باشد، مقادیر عکس‌برداری‌شده در لحظه
 * صدور اعلان (deviceName / deviceUniqueId / deviceLastUpdate) به‌عنوان
 * جایگزین استفاده می‌شوند تا ردیف اعلان تاریخی همیشه معتبر بماند.
 */
const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    maxHeight: '100%',
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: theme.palette.background.default,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    margin: theme.spacing(0.9, 1.1, 0),
    padding: theme.spacing(0.85, 1.1),
    flexWrap: 'wrap',
    borderRadius: 18,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
    background: `linear-gradient(125deg, ${alpha(theme.palette.primary.main, 0.14)}, ${alpha(theme.palette.background.paper, 0.96)} 64%, ${alpha(theme.palette.secondary.main, 0.06)})`,
    boxShadow: `0 9px 28px ${alpha(theme.palette.primary.main, 0.08)}`,
  },
  title: {
    fontWeight: 900,
    fontSize: '0.96rem',
    letterSpacing: '-0.02em',
    color: theme.palette.text.primary,
  },
  scroll: {
    flex: 1,
    overflow: 'auto',
    minHeight: 0,
    overscrollBehavior: 'contain',
  },
  tableWrap: {
    width: '100%',
    margin: '0 auto',
    padding: theme.spacing(0.85, 1.1, 1.5),
    maxWidth: 1040,
  },
  table: {
    '& .MuiTableHead-root': {
      backgroundColor: theme.palette.keyhan.surfaceAlt,
    },
    '& .MuiTableCell-head': {
      fontWeight: 800,
      fontSize: '0.72rem',
      color: theme.palette.text.secondary,
      whiteSpace: 'nowrap',
      borderBottom: `1px solid ${theme.palette.divider}`,
      paddingBlock: theme.spacing(0.85),
    },
    '& .MuiTableCell-body': {
      borderBottom: `1px solid ${alpha(theme.palette.divider, 0.6)}`,
      fontSize: '0.76rem',
      color: theme.palette.text.primary,
      whiteSpace: 'nowrap',
      paddingBlock: theme.spacing(0.7),
    },
  },
  rowUnread: {
    backgroundColor: alpha(theme.palette.error.main, 0.05),
    borderInlineStart: `3px solid ${theme.palette.error.main}`,
    '&:hover': {
      backgroundColor: alpha(theme.palette.error.main, 0.09),
    },
  },
  rowRead: {
    '&:hover': {
      backgroundColor: theme.palette.action.hover,
    },
  },
  subjectCell: {
    fontWeight: 700,
    color: theme.palette.error.main,
  },
  ltrCell: {
    direction: 'ltr',
    unicodeBidi: 'embed',
    fontVariantNumeric: 'tabular-nums',
  },
  mutedCell: {
    color: theme.palette.text.secondary,
    fontVariantNumeric: 'tabular-nums',
  },
  emptyCell: {
    color: theme.palette.text.disabled,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: theme.palette.error.main,
    flexShrink: 0,
    boxShadow: `0 0 0 4px ${alpha(theme.palette.error.main, 0.12)}`,
  },
  actionButton: {
    color: theme.palette.primary.main,
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, 0.1),
    },
  },
  empty: {
    color: theme.palette.text.secondary,
    textAlign: 'center',
    padding: theme.spacing(2.2, 1.25),
    marginTop: theme.spacing(1),
    borderRadius: 18,
    border: `1px dashed ${alpha(theme.palette.primary.main, 0.25)}`,
    background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.055)}, ${alpha(theme.palette.background.paper, 0.76)})`,
    fontWeight: 700,
  },
}));

const AlertsPage = ({ open = false, onClose }) => {
  const { classes, cx } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();
  const compact = useMediaQuery(theme.breakpoints.down('md'));
  const canMarkRead = useUiPermission('alerts.markRead', 'actions');
  const canMarkAllRead = useUiPermission('alerts.markAllRead', 'actions');

  const [tab, setTab] = useState(0);
  const [newAlerts, setNewAlerts] = useState([]);
  const [historyAlerts, setHistoryAlerts] = useState([]);
  const [timestamp, setTimestamp] = useState(0);

  const loadAlerts = useCatch(async ({ signal } = {}) => {
    const [newResponse, historyResponse] = await Promise.all([
      fetchOrThrow('api/alerts?read=false', { signal }),
      fetchOrThrow('api/alerts?read=true', { signal }),
    ]);
    const newItems = await newResponse.json();
    const historyItems = await historyResponse.json();
    setNewAlerts(newItems);
    setHistoryAlerts(historyItems);
  });

  useEffect(() => {
    if (open) loadAlerts();
    return undefined;
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [timestamp, open]);

  /*
   * علامت‌گذاری اعلان‌ها با مقاوم‌سازی شبکه‌ای (requirement #4):
   *  ۱) آدرس به‌صورت مطلق از document.baseURI ساخته می‌شود؛
   *  ۲) خطاهای شبکه‌ای گذرا یک بار با فاصله کوتاه دوباره تلاش می‌شوند؛
   *  ۳) پاسخ‌های ناموفق سرور با کد وضعیت و پیام متنی نمایش داده می‌شوند.
   */
  const postAlertRequest = async (path) => {
    const url = new URL(path, document.baseURI).href;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (attempt > 0) {
        // مکث کوتاه پیش از تلاش مجدد برای خطای شبکه‌ای گذرا
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
      let response;
      try {
        response = await fetch(url, { method: 'POST', credentials: 'same-origin' });
      } catch {
        // خطای شبکه‌ای؛ در تلاش بعدی دوباره درخواست می‌شود
        continue;
      }
      if (response.ok) {
        return;
      }
      const detail = (await response.text()).trim();
      throw new Error(
        `${t('alertMarkRequestFailed')} (HTTP ${response.status})${
          detail && !detail.startsWith('<') ? ` — ${detail.slice(0, 140)}` : ''
        }`,
      );
    }
    throw new Error(t('alertNetworkError'));
  };

  const markRead = useCatch(async (alertId) => {
    await postAlertRequest(`api/alerts/${alertId}/read`);
    setTimestamp(Date.now());
  });

  const markAllRead = useCatch(async () => {
    await postAlertRequest('api/alerts/readall');
    setTimestamp(Date.now());
  });

  const devices = useSelector((state) => state.devices.items);
  const groups = useSelector((state) => state.groups.items);

  const onShowOnMap = useCallback(
    (deviceId) => {
      if (devices[deviceId]) {
        onClose?.();
        dispatch(devicesActions.selectId(deviceId));
        navigate('/map');
      }
    },
    [devices, dispatch, navigate, onClose],
  );

  /*
   * موضوع هر اعلان بر اساس نوع آن ترجمه می‌شود؛ در حال حاضر تنها نوع
   * «قطع ارتباط بیش از ۲۴ ساعت» وجود دارد و کلید ترجمه‌اش برای کاربر
   * نهایی دقیقاً همین متن است.
   */
  const alertSubject = useCallback(
    (alert) => {
      switch (alert.type) {
        case 'deviceOffline24h':
          return t('alertOfflineTitle');
        default:
          return t('sharedDevice');
      }
    },
    [t],
  );

  const rows = tab === 0 ? newAlerts : historyAlerts;

  const columns = useMemo(
    () => [
      { key: 'imei', label: t('deviceImei') },
      { key: 'model', label: t('dashboardModel') },
      { key: 'phone', label: t('sharedPhone') },
      { key: 'name', label: t('dashboardVehicleName') },
      { key: 'coding', label: t('deviceCoding') },
      { key: 'group', label: t('deviceGroup') },
      { key: 'subject', label: t('notificationSubject') },
      { key: 'lastConnection', label: t('alertLastContactShort') },
    ],
    [t],
  );

  const renderRow = (alert, unread) => {
    const device = devices[alert.deviceId];
    const imei = alert.deviceUniqueId || device?.uniqueId || '—';
    const vehicleName = alert.deviceName || device?.name || '—';
    const lastUpdate = alert.deviceLastUpdate ? formatTime(alert.deviceLastUpdate, 'minutes') : '—';
    const readTime = alert.readTime ? formatTime(alert.readTime, 'minutes') : '';
    const values = {
      imei,
      model: device?.model || '—',
      phone: device?.phone || '—',
      name: vehicleName,
      coding: device?.attributes?.coding || '—',
      group: (device?.groupId && groups[device.groupId]?.name) || '—',
      subject: alertSubject(alert),
      lastConnection: lastUpdate,
    };
    return (
      <TableRow key={alert.id} className={cx(unread ? classes.rowUnread : classes.rowRead)}>
        {columns.map((column) => (
          <TableCell
            key={column.key}
            className={cx(
              column.key === 'imei' || column.key === 'phone' ? classes.ltrCell : '',
              column.key === 'lastConnection' ? classes.mutedCell : '',
              column.key === 'subject' ? classes.subjectCell : '',
              values[column.key] === '—' ? classes.emptyCell : '',
            )}
            align={column.key === 'imei' || column.key === 'phone' ? 'left' : 'right'}
          >
            {values[column.key]}
          </TableCell>
        ))}
        <TableCell padding="checkbox" align="left">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {unread && <span className={classes.unreadDot} />}
            <Tooltip title={t('dashboardShowOnMap')}>
              <span>
                <IconButton
                  size="small"
                  className={classes.actionButton}
                  disabled={!devices[alert.deviceId]}
                  onClick={() => onShowOnMap(alert.deviceId)}
                >
                  <MapIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            {unread && canMarkRead && (
              <Tooltip title={t('alertMarkRead')}>
                <IconButton
                  size="small"
                  className={classes.actionButton}
                  onClick={() => markRead(alert.id)}
                >
                  <CheckIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {!unread && readTime && (
              <Tooltip title={`${t('alertReadTime')} ${readTime}`}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontVariantNumeric: 'tabular-nums', mr: 0.75 }}
                >
                  {readTime}
                </Typography>
              </Tooltip>
            )}
          </Box>
        </TableCell>
      </TableRow>
    );
  };

  const unreadCount = newAlerts.length;

  return (
    <Dialog
      open={Boolean(open)}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="alerts-dialog-title"
      sx={{
        zIndex: theme.zIndex.modal + 1,
        '& .MuiDialog-container': {
          alignItems: 'flex-end',
          padding: '0 12px calc(104px + env(safe-area-inset-bottom, 0px))',
        },
        '& .MuiDialog-paper': {
          width: 'min(960px, calc(100vw - 24px))',
          height: 'min(62dvh, 560px)',
          maxHeight: 'calc(100dvh - 128px - env(safe-area-inset-bottom, 0px))',
          m: 0,
          borderRadius: 2.5,
          overflow: 'hidden',
        },
      }}
    >
      <div className={classes.root}>
        <Paper elevation={0} className={classes.header}>
          <Typography id="alerts-dialog-title" className={classes.title}>
            {t('alertsTitle')}
          </Typography>
          {tab === 0 && unreadCount > 0 && canMarkAllRead && (
            <Button
              size="small"
              variant="contained"
              startIcon={<DoneAllIcon />}
              onClick={markAllRead}
              sx={{ borderRadius: 2.5, fontWeight: 800, px: 1.5 }}
            >
              {t('alertMarkAllRead')}
            </Button>
          )}
        </Paper>
        <Tabs
          value={tab}
          onChange={(event, value) => setTab(value)}
          variant="fullWidth"
          sx={{
            mx: 1.1,
            mt: 0.8,
            px: 0.55,
            minHeight: 40,
            borderRadius: 16,
            border: `1px solid ${alpha(theme.palette.primary.main, 0.14)}`,
            backgroundColor: alpha(theme.palette.background.paper, 0.78),
            boxShadow: `0 5px 16px ${alpha(theme.palette.primary.main, 0.045)}`,
            '& .MuiTabs-indicator': {
              height: 3,
              borderRadius: 99,
              backgroundColor: theme.palette.primary.main,
            },
            '& .MuiTab-root': {
              minHeight: 38,
              borderRadius: 12,
              fontSize: '0.75rem',
              fontWeight: 800,
              color: theme.palette.text.secondary,
            },
            '& .MuiTab-root.Mui-selected': {
              color: theme.palette.primary.main,
            },
            '& .MuiBadge-badge': {
              fontWeight: 800,
              boxShadow: `0 0 0 2px ${theme.palette.background.paper}`,
            },
          }}
        >
          <Tab
            label={
              <Badge color="error" badgeContent={unreadCount} max={99}>
                {t('alertsNew')}
              </Badge>
            }
          />
          <Tab label={t('alertsHistory')} />
        </Tabs>
        <Box className={classes.scroll}>
          <Box className={classes.tableWrap}>
            {rows.length ? (
              <TableContainer
                component={Paper}
                elevation={0}
                sx={{ borderRadius: 3, border: `1px solid ${alpha(theme.palette.divider, 0.8)}` }}
              >
                <Table size="small" stickyHeader className={classes.table}>
                  <TableHead>
                    <TableRow>
                      {columns.map((column) => (
                        <TableCell
                          key={column.key}
                          align={column.key === 'imei' || column.key === 'phone' ? 'left' : 'right'}
                        >
                          {column.label}
                        </TableCell>
                      ))}
                      <TableCell padding="checkbox" />
                    </TableRow>
                  </TableHead>
                  <TableBody>{rows.map((alert) => renderRow(alert, tab === 0))}</TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography className={classes.empty}>
                {tab === 0 ? t('alertsEmpty') : t('alertsHistoryEmpty')}
              </Typography>
            )}
          </Box>
        </Box>
        {compact && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textAlign: 'center', pb: 0.75 }}
          >
            {t('sharedScrollHorizontal')}
          </Typography>
        )}
      </div>
    </Dialog>
  );
};

export default AlertsPage;
