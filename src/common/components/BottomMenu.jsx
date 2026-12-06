import { useEffect, useState } from 'react';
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
import { useFirstEnabledReport } from '../util/reportPermissions';
import { nativePostMessage } from './NativeInterface';

const BottomMenu = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const t = useTranslation();
  const theme = useTheme();

  const readonly = useRestriction('readonly');
  const disableReports = useRestriction('disableReports');
  const firstReport = useFirstEnabledReport();
  const devices = useSelector((state) => state.devices.items);
  const user = useSelector((state) => state.session.user);
  const socket = useSelector((state) => state.session.socket);
  const selectedDeviceId = useSelector((state) => state.devices.selectedId);

  const [anchorEl, setAnchorEl] = useState(null);

  /*
   * تعداد اعلان‌های خوانده‌نشده (بج آیکن «اعلانات») با هر تغییر مسیر و سپس هر
   * ۶۰ ثانیه تازه می‌شود. تایمر مستقل از مسیر است تا با هر ناوبری بازنشانی
   * نشود و پاسخ نامعتبر (JSON غیرآرایه یا خطای شبکه) هرگز استثنا ندهد.
   */
  const [alertCount, setAlertCount] = useState(0);
  useEffect(() => {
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
  }, [location.pathname]);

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
        navigate('/alerts');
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
        position: 'relative',
        zIndex: theme.zIndex.appBar,
        overflow: 'hidden',
        borderRadius: '18px 18px 0 0',
        borderTop: `1px solid ${alpha(theme.palette.divider, 0.75)}`,
        background: `linear-gradient(180deg, ${alpha(theme.palette.background.paper, 0.94)}, ${alpha(theme.palette.background.paper, 0.99)})`,
        backdropFilter: 'blur(22px) saturate(180%)',
        WebkitBackdropFilter: 'blur(22px) saturate(180%)',
        boxShadow: '0 -10px 34px rgba(15, 23, 42, 0.075)',
      }}
    >
      <BottomNavigation
        value={currentSelection()}
        onChange={handleSelection}
        showLabels
        sx={{
          height: 74,
          minHeight: 74,
          px: { xs: 0.4, sm: 1.5 },
          gap: { xs: 0.15, sm: 0.75 },
          bgcolor: 'transparent',
          '& .MuiBottomNavigationAction-root': {
            minWidth: 0,
            maxWidth: 'none',
            flex: 1,
            mx: 0.2,
            my: 0.8,
            px: 0.5,
            borderRadius: 2.5,
            color: theme.palette.text.secondary,
            transition: 'background-color 180ms ease, color 180ms ease, transform 180ms ease',
            '&:hover': {
              backgroundColor: alpha(theme.palette.primary.main, 0.055),
            },
            '& .MuiSvgIcon-root': {
              fontSize: 22,
              transition: 'transform 180ms ease',
            },
            '& .MuiBottomNavigationAction-label': {
              fontSize: '0.66rem',
              fontWeight: 700,
              opacity: 0.82,
              transform: 'none',
              mt: 0.35,
              whiteSpace: 'nowrap',
            },
            '&.Mui-selected': {
              color: theme.palette.primary.main,
              backgroundColor: alpha(theme.palette.primary.main, 0.105),
              boxShadow: `inset 0 0 0 1px ${alpha(theme.palette.primary.main, 0.12)}`,
              '& .MuiSvgIcon-root': {
                transform: 'translateY(-1px) scale(1.05)',
              },
              '& .MuiBottomNavigationAction-label': {
                fontSize: '0.69rem',
                fontWeight: 800,
                opacity: 1,
              },
            },
          },
        }}
      >
        {/*
         * آیتم «پیشخوان» در فوتر سایدبار، پیش از آیتم «نقشه» نمایش داده می‌شود
         * (صفحه پیشخوان SITE/dashboard اولین صفحه پس از ورود است).
         */}
        <BottomNavigationAction
          label={t('dashboardTitle')}
          icon={<DashboardIcon />}
          value="dashboard"
        />
        <BottomNavigationAction
          label={t('mapTitle')}
          icon={
            <Badge color="error" variant="dot" overlap="circular" invisible={socket !== false}>
              <MapIcon />
            </Badge>
          }
          value="map"
        />
        {!disableReports && firstReport != null && (
          <BottomNavigationAction
            label={t('reportTitle')}
            icon={<DescriptionIcon />}
            value="reports"
          />
        )}
        {!readonly && (
          <BottomNavigationAction
            label={t('settingsTitle')}
            icon={<SettingsIcon />}
            value="settings"
          />
        )}
        {/*
         * آیتم «اعلانات» پیش از آیتم «حساب کاربری» نمایش داده می‌شود؛ بج قرمز
         * تعداد اعلان‌های خوانده‌نشده را نشان می‌دهد.
         */}
        <BottomNavigationAction
          label={t('alertsTitle')}
          icon={
            <Badge color="error" badgeContent={alertCount} max={99} invisible={alertCount === 0}>
              <NotificationsIcon />
            </Badge>
          }
          value="alerts"
        />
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
    </Paper>
  );
};

export default BottomMenu;
