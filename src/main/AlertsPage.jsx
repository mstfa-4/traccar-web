import { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Chip,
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
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { devicesActions } from '../store';
import { useTranslation } from '../common/components/LocalizationProvider';
import { formatTime } from '../common/util/formatter';
import BottomMenu from '../common/components/BottomMenu';
import useFeatures from '../common/util/useFeatures';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useCatch } from '../reactHelper';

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
    justifyContent: 'space-between',
    gap: theme.spacing(1),
    padding: theme.spacing(1, 1.5),
    flexWrap: 'wrap',
  },
  title: {
    fontWeight: 600,
    fontSize: '1.05rem',
  },
  scroll: {
    flex: 1,
    overflow: 'auto',
    minHeight: 0,
  },
  list: {
    maxWidth: 960,
    width: '100%',
    margin: '0 auto',
    padding: theme.spacing(1),
  },
  alertItem: {
    borderRadius: theme.shape.borderRadius,
    marginBottom: theme.spacing(1),
    border: `1px solid ${theme.palette.divider}`,
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    padding: theme.spacing(1),
    flexWrap: 'wrap',
  },
  alertTitle: {
    fontWeight: 600,
    fontSize: '0.9rem',
    display: 'flex',
    alignItems: 'center',
    gap: theme.spacing(0.5),
  },
  alertBody: {
    color: theme.palette.text.secondary,
    fontSize: '0.8rem',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
  },
  meta: {
    color: theme.palette.text.secondary,
    fontSize: '0.72rem',
    fontVariantNumeric: 'tabular-nums',
  },
  imei: {
    direction: 'ltr',
    unicodeBidi: 'embed',
    fontVariantNumeric: 'tabular-nums',
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: '50%',
    backgroundColor: theme.palette.error.main,
    flexShrink: 0,
  },
  empty: {
    color: theme.palette.text.secondary,
    textAlign: 'center',
    padding: theme.spacing(4),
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
const AlertsPage = () => {
  const { classes } = useStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const t = useTranslation();

  const features = useFeatures();

  const desktop = useMediaQuery(theme.breakpoints.up('md'));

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
    loadAlerts();
    return undefined;
    // eslint-disable-next-line @eslint-react/exhaustive-deps
  }, [timestamp]);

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
      }
    },
    [devices, dispatch, navigate],
  );

  const renderAlert = (alert, unread) => {
    const deviceName = alert.deviceName || t('sharedDevice');
    const lastUpdate = alert.deviceLastUpdate ? formatTime(alert.deviceLastUpdate, 'minutes') : '';
    const created = alert.creationTime ? formatTime(alert.creationTime, 'minutes') : '';
    const readTime = alert.readTime ? formatTime(alert.readTime, 'minutes') : '';
    return (
      <ListItem key={alert.id} disablePadding className={classes.alertItem}>
        <ListItemAvatar>
          <Tooltip title={t('dashboardShowOnMap')} placement="left">
            <IconButton size="small" onClick={() => onShowOnMap(alert.deviceId)}>
              <Badge color="error" variant="dot" overlap="circular" invisible={!unread}>
                <NotificationsActiveIcon />
              </Badge>
            </IconButton>
          </Tooltip>
        </ListItemAvatar>
        <ListItemText
          disableTypography
          primary={
            <Typography className={classes.alertTitle}>
              {unread && <span className={classes.unreadDot} />}
              {t('alertOfflineTitle')}
              <Chip size="small" label={deviceName} />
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
        {unread && (
          <Button size="small" variant="outlined" onClick={() => markRead(alert.id)}>
            {t('alertMarkRead')}
          </Button>
        )}
      </ListItem>
    );
  };

  const unreadCount = newAlerts.length;

  return (
    <div className={classes.root}>
      <Paper square elevation={3} className={classes.header}>
        <Typography className={classes.title}>{t('alertsTitle')}</Typography>
        {tab === 0 && unreadCount > 0 && (
          <Button size="small" startIcon={<DoneAllIcon />} onClick={markAllRead}>
            {t('alertMarkAllRead')}
          </Button>
        )}
      </Paper>
      <Tabs value={tab} onChange={(event, value) => setTab(value)} variant="fullWidth">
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
        <List className={classes.list}>
          {tab === 0 &&
            (newAlerts.length ? (
              newAlerts.map((alert) => renderAlert(alert, true))
            ) : (
              <Typography className={classes.empty}>{t('alertsEmpty')}</Typography>
            ))}
          {tab === 1 &&
            (historyAlerts.length ? (
              historyAlerts.map((alert) => renderAlert(alert, false))
            ) : (
              <Typography className={classes.empty}>{t('alertsHistoryEmpty')}</Typography>
            ))}
        </List>
      </Box>
      {/*
       * در دسکتاپ همان منوی پایین سایدبار (پیشخوان، نقشه، گزارش‌ها، تنظیمات،
       * اعلانات، حساب کاربری) در انتهای صفحه اعلانات نیز نمایش داده می‌شود؛
       * در موبایل BottomMenu توسط App رندر می‌شود.
       */}
      {desktop && !features.disableTabs && <BottomMenu />}
    </div>
  );
};

export default AlertsPage;
