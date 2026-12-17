import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Chip,
  Dialog,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Pagination,
  Tab,
  Tabs,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { makeStyles } from 'tss-react/mui';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { devicesActions } from '../store';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatTime } from '../common/util/formatter';
import { useUiPermission } from '../common/util/uiPermissions';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    maxHeight: '100%',
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
    background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.055)}, transparent 280px)`,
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
    boxShadow: `0 9px 28px ${alpha(theme.palette.primary.main, 0.08)}, 0 2px 8px rgba(15, 23, 42, 0.04)`,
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
  list: {
    maxWidth: 800,
    width: '100%',
    margin: '0 auto',
    padding: theme.spacing(0.85, 1.1, 1.5),
  },
  alertItem: {
    position: 'relative',
    borderRadius: 14,
    marginBottom: theme.spacing(0.75),
    border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}`,
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing(0.8),
    padding: theme.spacing(0.85, 1),
    flexWrap: 'wrap',
    background: `linear-gradient(140deg, ${alpha(theme.palette.background.paper, 0.96)}, ${alpha(theme.palette.primary.main, 0.045)})`,
    boxShadow: `0 7px 22px ${alpha(theme.palette.primary.main, 0.055)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.3)}`,
    transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
    '&:hover': {
      transform: 'translateY(-2px)',
      borderColor: alpha(theme.palette.primary.main, 0.32),
      boxShadow: `0 12px 28px ${alpha(theme.palette.primary.main, 0.1)}`,
    },
    '& .MuiListItemAvatar-root': {
      minWidth: 34,
      marginTop: 1,
    },
  },
  unreadAlert: {
    borderInlineStart: `4px solid ${theme.palette.error.main}`,
  },
  readAlert: {
    opacity: 0.92,
  },
  alertIcon: {
    width: 32,
    height: 32,
    color: theme.palette.primary.main,
    background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.17)}, ${alpha(theme.palette.primary.main, 0.07)})`,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.13)}`,
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, 0.18),
    },
  },
  alertTitle: {
    fontWeight: 850,
    fontSize: '0.84rem',
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    flexWrap: 'wrap',
    color: theme.palette.text.primary,
    marginBottom: theme.spacing(0.55),
  },
  alertText: {
    minWidth: 180,
    margin: 0,
    '& .MuiListItemText-secondary': {
      marginTop: theme.spacing(0.2),
    },
  },
  deviceChip: {
    maxWidth: '100%',
    height: 25,
    borderRadius: 999,
    color: theme.palette.primary.main,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.22)}`,
    backgroundColor: alpha(theme.palette.primary.main, 0.09),
    fontWeight: 800,
    '& .MuiChip-label': {
      px: 1.1,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    },
  },
  alertBody: {
    color: theme.palette.text.primary,
    fontSize: '0.78rem',
    lineHeight: 1.65,
    whiteSpace: 'normal',
    overflowWrap: 'break-word',
  },
  meta: {
    color: theme.palette.text.secondary,
    fontSize: '0.68rem',
    lineHeight: 1.55,
    fontVariantNumeric: 'tabular-nums',
    marginTop: theme.spacing(0.45),
  },
  imei: {
    direction: 'ltr',
    unicodeBidi: 'embed',
    fontVariantNumeric: 'tabular-nums',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: theme.palette.error.main,
    flexShrink: 0,
    boxShadow: `0 0 0 4px ${alpha(theme.palette.error.main, 0.12)}`,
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

/*
 * صفحه اعلانات (SITE/alerts) با دو بخش:
 *  ۱) اعلانات جدید — اعلان‌های خوانده‌نشده؛ برای هر دستگاه ردیابی که بیش از
 *     24 ساعت هیچ ارتباطی با سرور نداشته باشد، برای هر کاربر دارای دسترسی
 *     (مستقیم یا از طریق گروه) یک اعلان مجزا صادر می‌شود و اگر دستگاه آنلاین
 *     نشده بود هر 24 ساعت اعلان جدید صادر می‌شود.
 *  ۲) تاریخچه اعلانات — اعلان‌هایی که کاربر خوانده‌شده علامت‌گذاری کرده است.
 */
const AlertsPage = ({ open = false, onClose }) => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();
  const canMarkRead = useUiPermission('alerts.markRead', 'actions');
  const canMarkAllRead = useUiPermission('alerts.markAllRead', 'actions');

  const [tab, setTab] = useState(0);
  const [newAlerts, setNewAlerts] = useState([]);
  const [historyAlerts, setHistoryAlerts] = useState([]);
  const [timestamp, setTimestamp] = useState(0);
  /*
   * صفحه‌بندی تاریخچه اعلانات (requirement #2): حداکثر ۱۰ رکورد در هر
   * صفحه نمایش داده می‌شود و با هر بارگیری مجدد اعلان‌ها، صفحه به
   * نخستین صفحه بازمی‌گردد.
   */
  const [historyPage, setHistoryPage] = useState(1);
  const historyPageSize = 10;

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

  const historyTotal = historyAlerts.length;
  const historyTotalPages = Math.max(1, Math.ceil(historyTotal / historyPageSize));
  const historyFrom = historyTotal === 0 ? 0 : (historyPage - 1) * historyPageSize + 1;
  const historyTo = Math.min(historyPage * historyPageSize, historyTotal);
  const historyPageItems = historyAlerts.slice(
    (historyPage - 1) * historyPageSize,
    historyPage * historyPageSize,
  );

  useEffect(() => {
    setHistoryPage(1);
  }, [historyAlerts]);

  const historyScrollRef = useRef(null);
  const onHistoryPageChange = (_, value) => {
    setHistoryPage(value);
    historyScrollRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (open) loadAlerts();
    return undefined;
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [timestamp, open]);

  /*
   * علامت‌گذاری اعلان‌ها با مقاوم‌سازی شبکه‌ای (requirement #4):
   *  ۱) آدرس به‌صورت مطلق از document.baseURI ساخته می‌شود تا در هر صفحه‌ای
   *     با هر مسیری آدرس نهایی درست ساخته شود؛
   *  ۲) خطاهای شبکه‌ای گذرا (TypeError: Failed to fetch) یک بار با فاصله
   *     کوتاه دوباره تلاش می‌شوند؛
   *  ۳) اگر تلاش دوم هم شکست بخورد، به‌جای پیام خام «Failed to fetch» پیام
   *     فارسی روشنی نمایش داده می‌شود؛
   *  ۴) پاسخ‌های ناموفق سرور (مثل 404 وقتی نقطه پایانی روی سرور موجود نیست)
   *     با کد وضعیت و پیام متنی سرور (در صورت JSON بودن) نمایش داده می‌شوند.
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

  const renderAlert = (alert, unread) => {
    const deviceName = alert.deviceName || t('sharedDevice');
    const lastUpdate = alert.deviceLastUpdate ? formatTime(alert.deviceLastUpdate, 'minutes') : '';
    const created = alert.creationTime ? formatTime(alert.creationTime, 'minutes') : '';
    const readTime = alert.readTime ? formatTime(alert.readTime, 'minutes') : '';
    return (
      <ListItem
        key={alert.id}
        disablePadding
        className={`${classes.alertItem} ${unread ? classes.unreadAlert : classes.readAlert}`}
      >
        <ListItemAvatar>
          <Tooltip title={t('dashboardShowOnMap')} placement="left">
            <IconButton
              size="small"
              className={classes.alertIcon}
              onClick={() => onShowOnMap(alert.deviceId)}
            >
              <Badge color="error" variant="dot" overlap="circular" invisible={!unread}>
                <NotificationsActiveIcon />
              </Badge>
            </IconButton>
          </Tooltip>
        </ListItemAvatar>
        <ListItemText
          className={classes.alertText}
          disableTypography
          primary={
            <Typography className={classes.alertTitle} component="div">
              {unread && <span className={classes.unreadDot} />}
              {t('alertOfflineTitle')}
              <Chip size="small" label={deviceName} className={classes.deviceChip} />
            </Typography>
          }
          secondary={
            <>
              <Typography className={classes.alertBody}>
                {t('alertOfflineBody')} «{deviceName}» (
                <span className={classes.imei}>{alert.deviceUniqueId}</span>)
                {lastUpdate && (
                  <>
                    {' '}
                    {t('alertLastContact')} {lastUpdate}
                  </>
                )}
              </Typography>
              <Typography className={classes.meta}>
                {t('alertCreationTime')} {created}
                {readTime && (
                  <>
                    {' · '}
                    {t('alertReadTime')} {readTime}
                  </>
                )}
              </Typography>
            </>
          }
        />
        {unread && canMarkRead && (
          <Button
            size="small"
            variant="outlined"
            onClick={() => markRead(alert.id)}
            sx={{
              borderRadius: 2.5,
              fontWeight: 800,
              px: 1.5,
              alignSelf: 'center',
              borderColor: alpha(theme.palette.primary.main, 0.38),
            }}
          >
            {t('alertMarkRead')}
          </Button>
        )}
      </ListItem>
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
          width: 'min(560px, calc(100vw - 24px))',
          height: 'min(56dvh, 520px)',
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
        <Box className={classes.scroll} ref={historyScrollRef}>
          <List className={classes.list}>
            {tab === 0 &&
              (newAlerts.length ? (
                newAlerts.map((alert) => renderAlert(alert, true))
              ) : (
                <Typography className={classes.empty}>{t('alertsEmpty')}</Typography>
              ))}
            {tab === 1 &&
              (historyAlerts.length ? (
                historyPageItems.map((alert) => renderAlert(alert, false))
              ) : (
                <Typography className={classes.empty}>{t('alertsHistoryEmpty')}</Typography>
              ))}
          </List>
        </Box>
        {tab === 1 && historyTotal > historyPageSize && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1,
              px: 1.5,
              py: 0.75,
              borderTop: `1px solid ${alpha(theme.palette.primary.main, 0.14)}`,
            }}
          >
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`${t('paginationShowing')} ${historyFrom} ${t('paginationTo')} ${historyTo} ${t('paginationOf')} ${historyTotal} ${t('paginationRecords')}`}
            </Typography>
            <Pagination
              count={historyTotalPages}
              page={historyPage}
              onChange={onHistoryPageChange}
              size="small"
              color="primary"
              showFirstButton
              showLastButton
              siblingCount={1}
            />
          </Box>
        )}
      </div>
    </Dialog>
  );
};

export default AlertsPage;
