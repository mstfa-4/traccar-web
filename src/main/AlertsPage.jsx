import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  IconButton,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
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
import CloseIcon from '@mui/icons-material/Close';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { devicesActions } from '../store';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatTime } from '../common/util/formatter';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';
import { canUiAction, canUiSection } from '../common/util/uiPermissions';

const useStyles = makeStyles()((theme) => ({
  root: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    paddingBottom: 'calc(78px + env(safe-area-inset-bottom, 0px))',
    background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.055)}, transparent 280px)`,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    margin: theme.spacing(1.25, 1.5, 0),
    padding: theme.spacing(1.35, 1.75),
    flexWrap: 'wrap',
    borderRadius: 18,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
    background: `linear-gradient(125deg, ${alpha(theme.palette.primary.main, 0.14)}, ${alpha(theme.palette.background.paper, 0.96)} 64%, ${alpha(theme.palette.secondary.main, 0.06)})`,
    boxShadow: `0 9px 28px ${alpha(theme.palette.primary.main, 0.08)}, 0 2px 8px rgba(15, 23, 42, 0.04)`,
  },
  title: {
    fontWeight: 900,
    fontSize: '1.12rem',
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
    maxWidth: 1080,
    width: '100%',
    margin: '0 auto',
    padding: theme.spacing(1.5, 1.75, 2.5),
  },
  alertItem: {
    position: 'relative',
    borderRadius: 18,
    marginBottom: theme.spacing(1.25),
    border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}`,
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing(1.25),
    padding: theme.spacing(1.5),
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
      minWidth: 42,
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
    width: 40,
    height: 40,
    color: theme.palette.primary.main,
    background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.17)}, ${alpha(theme.palette.primary.main, 0.07)})`,
    border: `1px solid ${alpha(theme.palette.primary.main, 0.13)}`,
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, 0.18),
    },
  },
  alertTitle: {
    fontWeight: 850,
    fontSize: '0.95rem',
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
    fontSize: '0.84rem',
    lineHeight: 1.8,
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
  },
  meta: {
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    lineHeight: 1.7,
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
    padding: theme.spacing(5, 2),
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
const AlertsPage = ({ open = false, onClose = () => {} }) => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();


  const [tab, setTab] = useState(0);
  const [newAlerts, setNewAlerts] = useState([]);
  const [historyAlerts, setHistoryAlerts] = useState([]);
  const [timestamp, setTimestamp] = useState(0);
  const currentUser = useSelector((state) => state.session.user);
  const showNewAlerts = canUiSection(currentUser, 'alerts.new');
  const showAlertHistory = canUiSection(currentUser, 'alerts.history');
  const canMarkAlertsRead = canUiAction(currentUser, 'alerts.markRead');
  const canShowAlertDeviceOnMap = canUiAction(currentUser, 'alerts.showOnMap');
  const activeTab = showNewAlerts && showAlertHistory ? tab : 0;
  const activeKind = showNewAlerts ? (activeTab === 0 ? 'new' : 'history') : showAlertHistory ? 'history' : 'none';

  const loadAlerts = useCatch(async ({ signal } = {}) => {
    const requests = [];
    if (showNewAlerts) {
      requests.push(
        fetchOrThrow('api/alerts?read=false', { signal })
          .then((response) => response.json())
          .then(setNewAlerts),
      );
    } else {
      setNewAlerts([]);
    }
    if (showAlertHistory) {
      requests.push(
        fetchOrThrow('api/alerts?read=true', { signal })
          .then((response) => response.json())
          .then(setHistoryAlerts),
      );
    } else {
      setHistoryAlerts([]);
    }
    await Promise.all(requests);
  });

  useEffect(() => {
    if (open) loadAlerts();
    return undefined;
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [open, timestamp]);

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
        dispatch(devicesActions.selectId(deviceId));
        navigate('/map');
        onClose();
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
        {canShowAlertDeviceOnMap && (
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
        )}
        <ListItemText
          className={classes.alertText}
          disableTypography
          primary={
            <Typography className={classes.alertTitle}>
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
        {unread && canMarkAlertsRead && (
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
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      scroll="paper"
      aria-labelledby="alerts-dialog-title"
      sx={{
        '& .MuiDialog-container': { alignItems: 'flex-end' },
        '& .MuiDialog-paper': {
          m: { xs: 1, sm: 2 },
          mb: { xs: 'calc(78px + env(safe-area-inset-bottom, 0px))', sm: 2 },
          width: '100%',
          maxHeight: 'min(76vh, 760px)',
          height: 'min(76vh, 760px)',
          borderRadius: { xs: 3, sm: 4 },
          overflow: 'hidden',
        },
      }}
    >
      <DialogContent sx={{ p: 0, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        <div className={classes.root} style={{ width: '100%', height: '100%', paddingBottom: 0 }}>
          <Paper elevation={0} className={classes.header}>
            <Typography id="alerts-dialog-title" className={classes.title}>{t('alertsTitle')}</Typography>
            <IconButton size="small" aria-label="بستن" onClick={onClose}><CloseIcon /></IconButton>
            {activeKind === 'new' && unreadCount > 0 && canMarkAlertsRead && (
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
            value={activeTab}
            onChange={(event, value) => setTab(value)}
            variant="fullWidth"
            sx={{
              mx: 1.5,
              mt: 1.1,
              px: 0.55,
              minHeight: 48,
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
                minHeight: 46,
                borderRadius: 12,
                fontSize: '0.82rem',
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
            {showNewAlerts && (
              <Tab
                label={
                  <Badge color="error" badgeContent={unreadCount} max={99}>
                    {t('alertsNew')}
                  </Badge>
                }
              />
            )}
            {showAlertHistory && <Tab label={t('alertsHistory')} />}
          </Tabs>
          <Box className={classes.scroll}>
            <List className={classes.list}>
              {activeKind === 'new' &&
                (newAlerts.length ? (
                  newAlerts.map((alert) => renderAlert(alert, true))
                ) : (
                  <Typography className={classes.empty}>{t('alertsEmpty')}</Typography>
                ))}
              {activeKind === 'history' &&
                (historyAlerts.length ? (
                  historyAlerts.map((alert) => renderAlert(alert, false))
                ) : (
                  <Typography className={classes.empty}>{t('alertsHistoryEmpty')}</Typography>
                ))}
              {activeKind === 'none' && <Typography className={classes.empty}>نمایش بخش‌های اعلانات برای حساب شما غیرفعال است.</Typography>}
            </List>
          </Box>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AlertsPage;
