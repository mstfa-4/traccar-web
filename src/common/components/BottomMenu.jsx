import { lazy, Suspense, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { alpha, useTheme } from '@mui/material/styles';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Paper,
  BottomNavigation,
  BottomNavigationAction,
  Menu,
  MenuItem,
  Typography,
  Badge,
} from '@mui/material';

import DescriptionIcon from '@mui/icons-material/Description';
import SettingsIcon from '@mui/icons-material/Settings';
import MapIcon from '@mui/icons-material/Map';
import PersonIcon from '@mui/icons-material/Person';
import DashboardIcon from '@mui/icons-material/Dashboard';
import NotificationsIcon from '@mui/icons-material/Notifications';

import { sessionActions } from '../../store';
import { useTranslation } from './LocalizationProvider';
import { useRestriction } from '../util/permissions';
import { useUiPermission } from '../util/uiPermissions';
import { useFirstEnabledReport } from '../util/reportPermissions';
import { nativePostMessage } from './NativeInterface';

/*
 * کشوی اعلانات فقط با اولین باز شدن بارگذاری می‌شود (requirement #2 - سرعت):
 * کد این کشو در bundle اولیه نیست و صفحه‌پایین روی همه صفحات سبک‌تر می‌شود.
 */
const AlertsPage = lazy(() => import('../../main/AlertsPage'));

const BottomMenu = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const t = useTranslation();
  const theme = useTheme();

  const readonly = useRestriction('readonly');
  const canDashboard = useUiPermission('dashboard');
  const canMap = useUiPermission('map');
  const canReports = useUiPermission('reports');
  const canSettings = useUiPermission('settings');
  const canAlerts = useUiPermission('alerts');
  const disableReports = useRestriction('disableReports');
  const firstReport = useFirstEnabledReport();
  const devices = useSelector((state) => state.devices.items);
  const user = useSelector((state) => state.session.user);
  const socket = useSelector((state) => state.session.socket);
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const [anchorEl, setAnchorEl] = useState(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  const showAlertsAction =
    location.pathname === '/dashboard' ||
    location.pathname === '/map' ||
    location.pathname.startsWith('/map/');

  useEffect(() => {
    if (!showAlertsAction) setAlertsOpen(false);
  }, [showAlertsAction]);

  useEffect(() => {
    if (alertsOpen) setAlertsLoaded(true);
  }, [alertsOpen]);

  /*
   * تعداد اعلان‌های خوانده‌نشده (بج آیکن «اعلانات») با هر تغییر مسیر و سپس هر
   * ۶۰ ثانیه تازه می‌شود. تایمر مستقل از مسیر است تا با هر ناوبری بازنشانی
   * نشود و پاسخ نامعتبر (JSON غیرآرایه یا خطای شبکه) هرگز استثنا ندهد.
   */
  const [alertCount, setAlertCount] = useState(0);
  useEffect(() => {
    if (!showAlertsAction || !canAlerts) {
      setAlertCount(0);
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    const loadCount = () => {
      fetch('api/alerts?read=false', { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : []))
        .then((items) => {
          if (!cancelled) {
            setAlertCount(Array.isArray(items) ? items.length : 0);
          }
        })
        .catch(() => {});
    };
    loadCount();
    const interval = setInterval(loadCount, 60000);
    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(interval);
    };
  }, [location.pathname, showAlertsAction, canAlerts]);

  const currentSelection = () => {
    if (
      location.pathname === '/settings/account' ||
      location.pathname === `/settings/user/${user.id}`
    ) {
      return 'account';
    }
    if (location.pathname.startsWith('/settings')) {
      return 'settings';
    }
    if (location.pathname.startsWith('/reports') || location.pathname === '/replay') {
      return 'reports';
    }
    if (location.pathname === '/dashboard') {
      return 'dashboard';
    }
    if (location.pathname === '/alerts') {
      return 'alerts';
    }
    /* صفحه نقشه اکنون در مسیر /map است (مسیر قبلی «/» به پیشخوان منتقل شد) */
    if (location.pathname === '/' || location.pathname.startsWith('/map')) {
      return 'map';
    }
    return null;
  };

  /*
   * صفحه حساب کاربری برای همه کاربران (حتی غیر مدیرها) نمایش داده می‌شود
   * و کاربر می‌تواند رمز عبور و تم/پالت اختصاصی خود را تنظیم کند (requirement #2).
   */
  const handleAccount = () => {
    setAnchorEl(null);
    navigate('/settings/account');
  };

  const handleLogout = async () => {
    setAnchorEl(null);

    const notificationToken = window.localStorage.getItem('notificationToken');
    if (notificationToken && !user.readonly) {
      window.localStorage.removeItem('notificationToken');
      const tokens = user.attributes.notificationTokens?.split(',') || [];
      if (tokens.includes(notificationToken)) {
        const updatedUser = {
          ...user,
          attributes: {
            ...user.attributes,
            notificationTokens:
              tokens.length > 1
                ? tokens.filter((it) => it !== notificationToken).join(',')
                : undefined,
          },
        };
        await fetch(`api/users/${user.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedUser),
        });
      }
    }

    await fetch('api/session', { method: 'DELETE' });
    nativePostMessage('logout');
    navigate('/login');
    dispatch(sessionActions.updateUser(null));
  };

  const handleSelection = (event, value) => {
    switch (value) {
      case 'dashboard':
        navigate('/dashboard');
        break;
      case 'map':
        navigate('/map');
        break;
      case 'alerts':
        setAlertsOpen(true);
        break;
      case 'reports': {
        if (firstReport == null) {
          break;
        }
        let id = selectedDeviceId;
        if (id == null) {
          const deviceIds = Object.keys(devices);
          if (deviceIds.length === 1) {
            id = deviceIds[0];
          }
        }

        if (id != null) {
          navigate(`${firstReport.path}?deviceId=${id}`);
        } else {
          navigate(firstReport.path);
        }
        break;
      }
      case 'settings':
        navigate('/settings/preferences?menu=true');
        break;
      case 'account':
        setAnchorEl(event.currentTarget);
        break;
      case 'logout':
        handleLogout();
        break;
      default:
        break;
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'fixed',
        zIndex: theme.zIndex.appBar + 2,
        left: '50%',
        bottom: { xs: 'calc(8px + env(safe-area-inset-bottom, 0px))', sm: 14 },
        transform: 'translateX(-50%)',
        width: { xs: 'calc(100vw - 24px)', sm: 'min(820px, calc(100vw - 40px))' },
        minWidth: 0,
        overflow: 'hidden',
        borderRadius: { xs: 20, sm: 25 },
        isolation: 'isolate',
        border: `1px solid ${alpha(theme.palette.glass.hairline, 0.95)}`,
        background: `linear-gradient(145deg, ${alpha(theme.palette.background.paper, 0.82)}, ${alpha(theme.palette.background.paper, 0.96)})`,
        backdropFilter: 'blur(30px) saturate(195%)',
        WebkitBackdropFilter: 'blur(30px) saturate(195%)',
        boxShadow: `0 18px 48px rgba(15, 23, 42, 0.17), 0 5px 16px ${alpha(theme.palette.primary.main, 0.13)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.38)}`,
        transition: 'background 240ms ease, box-shadow 240ms ease, border-color 240ms ease',
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: '18%',
          right: '18%',
          height: 2,
          borderRadius: 99,
          background: `linear-gradient(90deg, transparent, ${alpha(theme.palette.primary.main, 0.7)}, transparent)`,
          pointerEvents: 'none',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: 'auto 18% 0',
          height: 18,
          borderRadius: '50%',
          background: alpha(theme.palette.primary.main, 0.1),
          filter: 'blur(18px)',
          pointerEvents: 'none',
          zIndex: -1,
        },
      }}
    >
      <BottomNavigation
        value={currentSelection()}
        onChange={handleSelection}
        showLabels
        sx={{
          height: { xs: 58, sm: 68 },
          minHeight: { xs: 58, sm: 68 },
          px: { xs: 0.45, sm: 0.8 },
          py: { xs: 0.45, sm: 0.65 },
          gap: { xs: 0.1, sm: 0.55 },
          bgcolor: 'transparent',
          borderRadius: 'inherit',
          '&.MuiBottomNavigation-root': {
            background: 'transparent',
            overflow: 'hidden',
            paddingBottom: 0,
          },
          '& .MuiBottomNavigationAction-root': {
            position: 'relative',
            minWidth: 0,
            maxWidth: 'none',
            flex: 1,
            mx: 0,
            my: 0.2,
            px: { xs: 0.05, sm: 0.4 },
            py: 0.45,
            borderRadius: { xs: '13px', sm: '16px' },
            minHeight: 52,
            color: theme.palette.text.secondary,
            opacity: 0.82,
            transition:
              'background 220ms ease, color 220ms ease, transform 220ms ease, box-shadow 220ms ease, opacity 220ms ease',
            '&::before': {
              content: '""',
              position: 'absolute',
              top: 2,
              left: '50%',
              width: 0,
              height: 3,
              borderRadius: 99,
              transform: 'translateX(-50%)',
              background: theme.palette.primary.main,
              transition: 'width 220ms ease, opacity 220ms ease',
              opacity: 0,
            },
            '&:hover': {
              opacity: 1,
              color: theme.palette.primary.main,
              transform: 'translateY(-3px)',
              background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.11)}, ${alpha(theme.palette.primary.main, 0.045)})`,
              boxShadow: `0 7px 18px ${alpha(theme.palette.primary.main, 0.09)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.42)}`,
            },
            '&:active': {
              transform: 'translateY(-1px) scale(0.98)',
            },
            '&:focus-visible': {
              outline: `2px solid ${alpha(theme.palette.primary.main, 0.65)}`,
              outlineOffset: 1,
            },
            '& .MuiSvgIcon-root': {
              fontSize: { xs: 18, sm: 20 },
              transition: 'transform 220ms ease, filter 220ms ease',
              filter: 'drop-shadow(0 1px 1px rgba(15, 23, 42, 0.08))',
            },
            '& .MuiBottomNavigationAction-label': {
              /*
               * اندازه فونت برچسب‌ها فقط در موبایل (xs) برای خوانایی بزرگ‌تر شد
               * (requirement #1)؛ مقدار sm که در دسکتاپ اعمال می‌شود عمداً
               * همان مقدار نسخه‌ی اصلی (۰٫۶۲rem) نگه داشته شده است تا ظاهر
               * دسکتاپ هیچ تغییری نکند.
               */
              fontSize: { xs: '0.64rem', sm: '0.62rem' },
              fontWeight: 700,
              opacity: 0.88,
              transform: 'none',
              mt: 0.35,
              whiteSpace: 'nowrap',
              transition: 'font-size 220ms ease, opacity 220ms ease',
            },
            '&.Mui-selected': {
              color: theme.palette.primary.main,
              opacity: 1,
              background: `linear-gradient(145deg, ${alpha(theme.palette.primary.main, 0.22)}, ${alpha(theme.palette.primary.main, 0.09)})`,
              boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.23)}, 0 8px 22px ${alpha(theme.palette.primary.main, 0.13)}, inset 0 1px 0 ${alpha('#FFFFFF', 0.42)}`,
              '&::before': {
                width: 28,
                opacity: 1,
              },
              '& .MuiSvgIcon-root': {
                transform: 'translateY(-2px) scale(1.13)',
                filter: `drop-shadow(0 3px 4px ${alpha(theme.palette.primary.main, 0.22)})`,
              },
              '& .MuiBottomNavigationAction-label': {
                fontSize: { xs: '0.66rem', sm: '0.65rem' },
                fontWeight: 800,
                opacity: 1,
              },
            },
          },
          '@media (max-width: 360px)': {
            '& .MuiBottomNavigationAction-label': { fontSize: '0.58rem' },
            '& .MuiBottomNavigationAction-root': { px: 0, minWidth: 0 },
            '& .MuiBottomNavigationAction-root .MuiSvgIcon-root': { fontSize: 17 },
          },
        }}
      >
        {/* The dashboard remains the first item, followed by the map. */}
        {canDashboard && (
          <BottomNavigationAction
            label={t('dashboardTitle')}
            icon={<DashboardIcon />}
            value="dashboard"
          />
        )}
        {canMap && (
          <BottomNavigationAction
            label={t('mapTitle')}
            icon={
              <Badge color="error" variant="dot" overlap="circular" invisible={socket !== false}>
                <MapIcon />
              </Badge>
            }
            value="map"
          />
        )}
        {canReports && !disableReports && firstReport != null && (
          <BottomNavigationAction
            label={t('reportTitle')}
            icon={<DescriptionIcon />}
            value="reports"
          />
        )}
        {!readonly && canSettings && (
          <BottomNavigationAction
            label={t('settingsTitle')}
            icon={<SettingsIcon />}
            value="settings"
          />
        )}
        {showAlertsAction && canAlerts && (
          <BottomNavigationAction
            label={t('alertsTitle')}
            icon={
              <Badge color="error" badgeContent={alertCount} max={99} invisible={alertCount === 0}>
                <NotificationsIcon />
              </Badge>
            }
            value="alerts"
          />
        )}
        <BottomNavigationAction label={t('settingsUser')} icon={<PersonIcon />} value="account" />
      </BottomNavigation>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        <MenuItem onClick={handleAccount}>
          <Typography color="textPrimary">{t('accountTitle')}</Typography>
        </MenuItem>
        <MenuItem onClick={handleLogout}>
          <Typography color="error">{t('loginLogout')}</Typography>
        </MenuItem>
      </Menu>
      {alertsLoaded && (
        <Suspense fallback={null}>
          <AlertsPage
            open={alertsOpen && showAlertsAction && canAlerts}
            onClose={() => setAlertsOpen(false)}
          />
        </Suspense>
      )}
    </Paper>
  );
};

export default BottomMenu;
