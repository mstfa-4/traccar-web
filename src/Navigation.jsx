import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import MainPage from './main/MainPage';
import DashboardPage from './main/DashboardPage';
import App from './App';
import Loader from './common/components/Loader';
import { useAsyncTask } from './reactHelper';
import { devicesActions } from './store';
import { generateLoginToken } from './common/components/NativeInterface';
import { useLocalization } from './common/components/LocalizationProvider';
import fetchOrThrow from './common/util/fetchOrThrow';
import { useReportDisabled } from './common/util/reportPermissions';
import {
  hasUiPermission,
  useUiPermission,
  isPrimaryAdministrator,
} from './common/util/uiPermissions';
import { alpha, useTheme } from '@mui/material/styles';
import { Box, Button, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { useAdministrator } from './common/util/permissions';
import UpdateController from './UpdateController';

const CombinedReportPage = lazy(() => import('./reports/CombinedReportPage'));
const PerformanceReportPage = lazy(() => import('./reports/PerformanceReportPage'));
const AntennaCoverageReportPage = lazy(() => import('./reports/AntennaCoverageReportPage'));
const DeviceDataReportPage = lazy(() => import('./reports/DeviceDataReportPage'));
const PositionsReportPage = lazy(() => import('./reports/PositionsReportPage'));
const ServerPage = lazy(() => import('./settings/ServerPage'));
const ServerStatusPage = lazy(() => import('./settings/ServerStatusPage'));
const DataCollectionPage = lazy(() => import('./settings/DataCollectionPage'));
const UsersPage = lazy(() => import('./settings/UsersPage'));
const DevicePage = lazy(() => import('./settings/DevicePage'));
const UserPage = lazy(() => import('./settings/UserPage'));
const NotificationsPage = lazy(() => import('./settings/NotificationsPage'));
const NotificationPage = lazy(() => import('./settings/NotificationPage'));
const GroupsPage = lazy(() => import('./settings/GroupsPage'));
const GroupPage = lazy(() => import('./settings/GroupPage'));
const PositionPage = lazy(() => import('./other/PositionPage'));
const NetworkPage = lazy(() => import('./other/NetworkPage'));
const EventReportPage = lazy(() => import('./reports/EventReportPage'));
const GeofenceReportPage = lazy(() => import('./reports/GeofenceReportPage'));
const ReplayPage = lazy(() => import('./other/ReplayPage'));
const TripReportPage = lazy(() => import('./reports/TripReportPage'));
const StopReportPage = lazy(() => import('./reports/StopReportPage'));
const SummaryReportPage = lazy(() => import('./reports/SummaryReportPage'));
const ChartReportPage = lazy(() => import('./reports/ChartReportPage'));
const DriversPage = lazy(() => import('./settings/DriversPage'));
const DriverPage = lazy(() => import('./settings/DriverPage'));
const ProtocolsPage = lazy(() => import('./settings/ProtocolsPage'));
const CalendarsPage = lazy(() => import('./settings/CalendarsPage'));
const CalendarPage = lazy(() => import('./settings/CalendarPage'));
const ComputedAttributesPage = lazy(() => import('./settings/ComputedAttributesPage'));
const ComputedAttributePage = lazy(() => import('./settings/ComputedAttributePage'));
const MaintenancesPage = lazy(() => import('./settings/MaintenancesPage'));
const MaintenancePage = lazy(() => import('./settings/MaintenancePage'));
const CommandsPage = lazy(() => import('./settings/CommandsPage'));
const CommandPage = lazy(() => import('./settings/CommandPage'));
const DeviceStatisticsPage = lazy(() => import('./reports/DeviceStatisticsPage'));
const StatisticsPage = lazy(() => import('./reports/StatisticsPage'));
const LoginPage = lazy(() => import('./login/LoginPage'));
const AccountPage = lazy(() => import('./settings/AccountPage'));
const RegisterPage = lazy(() => import('./login/RegisterPage'));
const ResetPasswordPage = lazy(() => import('./login/ResetPasswordPage'));
const GeofencesPage = lazy(() => import('./other/GeofencesPage'));
const GeofencePage = lazy(() => import('./settings/GeofencePage'));
const EventPage = lazy(() => import('./other/EventPage'));
const PreferencesPage = lazy(() => import('./settings/PreferencesPage'));
const AccumulatorsPage = lazy(() => import('./settings/AccumulatorsPage'));
const CommandDevicePage = lazy(() => import('./settings/CommandDevicePage'));
const CommandGroupPage = lazy(() => import('./settings/CommandGroupPage'));
const ChangeServerPage = lazy(() => import('./login/ChangeServerPage'));
const DevicesPage = lazy(() => import('./settings/DevicesPage'));
const ScheduledPage = lazy(() => import('./reports/ScheduledPage'));
const DeviceConnectionsPage = lazy(() => import('./settings/DeviceConnectionsPage'));
const GroupConnectionsPage = lazy(() => import('./settings/GroupConnectionsPage'));
const UserConnectionsPage = lazy(() => import('./settings/UserConnectionsPage'));
const LogsPage = lazy(() => import('./reports/LogsPage'));
const SharePage = lazy(() => import('./settings/SharePage'));
const AnnouncementPage = lazy(() => import('./settings/AnnouncementPage'));
const EmulatorPage = lazy(() => import('./other/EmulatorPage'));
const StreamPage = lazy(() => import('./other/StreamPage'));
const AuditPage = lazy(() => import('./reports/AuditPage'));
const BackupsPage = lazy(() => import('./settings/BackupsPage'));
const OfflineMapsPage = lazy(() => import('./settings/OfflineMapsPage'));

/*
 * Guards a report route: if the report type is disabled for the current user,
 * render the shared access-denied screen and let it choose an allowed fallback.
 */
const ReportRoute = ({ reportKey, children }) => {
  const disabled = useReportDisabled(reportKey);
  if (disabled) {
    return <AccessDenied message="دسترسی شما به این صفحه توسط مدیر سیستم محدود شده است." />;
  }
  return children;
};

const ACCESS_FALLBACKS = [
  { path: '/dashboard', permissions: ['dashboard'] },
  { path: '/map', permissions: ['map'] },
  { path: '/geofences', permissions: ['geofences'] },
  { path: '/stream', permissions: ['stream'] },
  { path: '/emulator', permissions: ['emulator'] },
  { path: '/replay', permissions: ['replay'], reportKey: 'replay' },
  {
    path: '/reports/combined',
    permissions: ['reports', 'reports.combined'],
    reportKey: 'combined',
  },
  {
    path: '/reports/performance',
    permissions: ['reports', 'reports.performance'],
    reportKey: 'performance',
  },
  {
    path: '/reports/antenna-coverage',
    permissions: ['reports', 'reports.antennaCoverage'],
    reportKey: 'antennaCoverage',
  },
  {
    path: '/reports/device-data',
    permissions: ['reports', 'reports.performance', 'reports.deviceData'],
    reportKey: 'performance',
  },
  { path: '/reports/chart', permissions: ['reports', 'reports.chart'], reportKey: 'chart' },
  { path: '/reports/events', permissions: ['reports', 'reports.events'], reportKey: 'events' },
  {
    path: '/reports/geofences',
    permissions: ['reports', 'reports.geofences'],
    reportKey: 'geofences',
  },
  { path: '/reports/route', permissions: ['reports', 'reports.positions'], reportKey: 'route' },
  { path: '/reports/stops', permissions: ['reports', 'reports.stops'], reportKey: 'stops' },
  { path: '/reports/summary', permissions: ['reports', 'reports.summary'], reportKey: 'summary' },
  { path: '/reports/trips', permissions: ['reports', 'reports.trips'], reportKey: 'trips' },
  {
    path: '/reports/scheduled',
    permissions: ['reports', 'reports.scheduled'],
    reportKey: 'scheduled',
  },
  {
    path: '/reports/statistics',
    permissions: ['reports', 'reports.statistics'],
    reportKey: 'statistics',
  },
  { path: '/reports/audit', permissions: ['reports', 'reports.audit'], reportKey: 'audit' },
  { path: '/reports/logs', permissions: ['reports', 'reports.logs'], reportKey: 'logs' },
  { path: '/settings/preferences', permissions: ['settings', 'settings.preferences'] },
  { path: '/settings/account', permissions: ['settings', 'settings.account'] },
  { path: '/settings/data-collection', permissions: ['settings', 'settings.dataCollection'] },
  { path: '/settings/users', permissions: ['settings', 'settings.users'] },
  { path: '/settings/user', permissions: ['settings', 'settings.user'] },
  { path: '/settings/devices', permissions: ['settings', 'settings.devices'] },
  { path: '/settings/groups', permissions: ['settings', 'settings.groups'] },
  { path: '/settings/geofence', permissions: ['settings', 'settings.geofences'] },
  { path: '/settings/drivers', permissions: ['settings', 'settings.drivers'] },
  { path: '/settings/calendars', permissions: ['settings', 'settings.calendars'] },
  { path: '/settings/attributes', permissions: ['settings', 'settings.attributes'] },
  { path: '/settings/maintenances', permissions: ['settings', 'settings.maintenance'] },
  { path: '/settings/commands', permissions: ['settings', 'settings.commands'] },
  { path: '/settings/notifications', permissions: ['settings', 'settings.notifications'] },
  { path: '/settings/protocols', permissions: ['settings', 'settings.protocols'] },
  { path: '/settings/announcement', permissions: ['settings', 'settings.announcement'] },
  { path: '/settings/server', permissions: ['settings', 'settings.server'] },
  {
    path: '/settings/server-status',
    permissions: ['settings', 'settings.serverStatus'],
    administratorOnly: true,
  },
  /*
   * صفحه پشتیبان‌گیری (requirement #3) فقط مخصوص مدیر اصلی (user id 1) است؛
   * حتی مدیران دیگر (user id != 1) اجازه ورود به آن را ندارند و سرور هم همه
   * endpointهای api/backups را به همین کاربر محدود می‌کند.
   */
  {
    path: '/settings/backups',
    permissions: ['settings', 'settings.backups'],
    primaryAdminOnly: true,
  },
  { path: '/settings/maps', permissions: ['settings', 'settings.maps'], administratorOnly: true },
];

const getPermittedDestination = (user, currentPath) => {
  const match = ACCESS_FALLBACKS.find(
    ({ path, permissions, administratorOnly, primaryAdminOnly, reportKey }) =>
      path !== currentPath &&
      (!administratorOnly || user?.administrator) &&
      (!primaryAdminOnly || isPrimaryAdministrator(user)) &&
      (!reportKey || !user?.attributes?.disabledReports?.includes(reportKey)) &&
      permissions.every((permission) => hasUiPermission(user, permission)),
  );
  // If the account has no permitted page, return to the sign-in entry point.
  return match?.path || '/login';
};

const AccessDenied = ({ message }) => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state) => state.session.user);
  const destination = useMemo(
    () => getPermittedDestination(user, location.pathname),
    [user, location.pathname],
  );
  const [remaining, setRemaining] = useState(5000);

  useEffect(() => {
    setRemaining(5000);
    const deadline = Date.now() + 5000;
    const timer = window.setInterval(() => {
      const next = Math.max(0, deadline - Date.now());
      setRemaining(next);
      if (next === 0) {
        window.clearInterval(timer);
        navigate(destination, { replace: true });
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [destination, location.pathname, navigate]);

  const percentRemaining = (remaining / 5000) * 100;
  const secondsRemaining = Math.ceil(remaining / 1000);

  return (
    <Box
      sx={{
        width: '100%',
        minHeight: 'min(68vh, 620px)',
        display: 'grid',
        placeItems: 'center',
        p: { xs: 2, sm: 3 },
      }}
    >
      <Paper
        role="alert"
        elevation={0}
        sx={{
          width: 'min(100%, 560px)',
          p: { xs: 2.5, sm: 4 },
          textAlign: 'center',
          borderRadius: 4,
          border: `1px solid ${alpha(theme.palette.primary.main, 0.18)}`,
          background: `linear-gradient(145deg, ${alpha(theme.palette.background.paper, 0.98)}, ${alpha(theme.palette.primary.main, 0.045)})`,
          boxShadow: `0 18px 55px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.24 : 0.08)}`,
          backdropFilter: 'blur(18px)',
        }}
      >
        <Stack alignItems="center" spacing={2}>
          <Box
            sx={{
              width: 76,
              height: 76,
              display: 'grid',
              placeItems: 'center',
              borderRadius: '24px',
              color: theme.palette.primary.contrastText,
              background: `linear-gradient(145deg, ${theme.palette.primary.light}, ${theme.palette.primary.dark})`,
              boxShadow: `0 10px 24px ${alpha(theme.palette.primary.main, 0.28)}`,
            }}
          >
            <LockRoundedIcon sx={{ fontSize: 38 }} />
          </Box>
          <Typography variant="h6" fontWeight={800}>
            {message}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420, lineHeight: 2 }}>
            برای ادامه، به‌صورت خودکار به اولین صفحه‌ای که مجوز استفاده از آن را دارید منتقل
            می‌شوید.
          </Typography>
          <Box sx={{ width: '100%', mt: 1 }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 1 }}
            >
              <Typography variant="caption" color="text.secondary">
                انتقال خودکار
              </Typography>
              <Typography variant="subtitle2" color="primary.main" fontWeight={800}>
                {secondsRemaining} ثانیه
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={percentRemaining}
              sx={{
                height: 9,
                borderRadius: 20,
                bgcolor: alpha(theme.palette.primary.main, 0.12),
                '& .MuiLinearProgress-bar': {
                  borderRadius: 20,
                  transition: 'transform 100ms linear',
                },
              }}
            />
          </Box>
          <Button
            variant="contained"
            endIcon={<ArrowForwardRoundedIcon />}
            onClick={() => navigate(destination, { replace: true })}
            sx={{
              mt: 1,
              px: 3,
              borderRadius: 3,
              boxShadow: `0 7px 18px ${alpha(theme.palette.primary.main, 0.22)}`,
            }}
          >
            انتقال به صفحه مجاز
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
};

const UiRoute = ({ permission, children }) => {
  const allowed = useUiPermission(permission);
  return allowed ? (
    children
  ) : (
    <AccessDenied message="دسترسی شما به این صفحه توسط مدیر سیستم محدود شده است." />
  );
};

const AdminUiRoute = ({ permission, children }) => {
  const administrator = useAdministrator();
  const allowed = useUiPermission(permission);
  return administrator && allowed ? (
    children
  ) : (
    <AccessDenied message="دسترسی شما به این صفحه توسط مدیر سیستم محدود شده است." />
  );
};

/*
 * مسیر مخصوص مدیر اصلی (requirement #3): فقط کاربر مدیر با user id 1 عبور
 * می‌کند؛ مدیران دیگر (user id != 1) حتی اگر مجوز settings.backups برایشان
 * فعال شده باشد، به صفحه پشتیبان‌گیری راه ندارند.
 */
const PrimaryAdminUiRoute = ({ permission, children }) => {
  const administrator = useAdministrator();
  const allowed = useUiPermission(permission);
  const primary = useSelector((state) => isPrimaryAdministrator(state.session.user));
  return administrator && primary && allowed ? (
    children
  ) : (
    <AccessDenied message="صفحه پشتیبان‌گیری فقط در دسترس مدیر اصلی سیستم (کاربر شماره ۱) است." />
  );
};

const Navigation = () => {
  const dispatch = useDispatch();
  const { setLocalLanguage } = useLocalization();

  const [searchParams, setSearchParams] = useSearchParams();

  const hasQueryParams = ['locale', 'token', 'uniqueId', 'openid', '__sw_refresh'].some((key) =>
    searchParams.has(key),
  );

  useAsyncTask(
    async ({ signal }) => {
      if (!hasQueryParams) {
        return;
      }

      const newParams = new URLSearchParams(searchParams);
      // Remove the one-time cache-busting query even if another query action
      // (for example, token exchange) fails below.
      newParams.delete('__sw_refresh');

      /*
       * پارامترهای آدرس در finally پاک می‌شوند. قبلاً اگر یکی از درخواست‌ها
       * (مثلاً توکن اشتراک نامعتبر) شکست می‌خورد، setSearchParams اجرا نمی‌شد،
       * hasQueryParams همچنان true می‌ماند و صفحه برای همیشه روی Loader
       * گیر می‌کرد. همچنین پاسخ درخواست توکن بررسی می‌شود تا خطا به کاربر
       * نمایش داده شود (fetchOrThrow) و توکن در آدرس باقی نماند.
       */
      try {
        if (searchParams.has('locale')) {
          setLocalLanguage(searchParams.get('locale'));
          newParams.delete('locale');
        }

        if (searchParams.has('token')) {
          await fetchOrThrow(`api/session?token=${encodeURIComponent(searchParams.get('token'))}`, {
            signal,
          });
          newParams.delete('token');
        }

        if (searchParams.has('uniqueId')) {
          const response = await fetchOrThrow(
            `api/devices?uniqueId=${searchParams.get('uniqueId')}`,
            { signal },
          );
          const items = await response.json();
          if (items.length > 0) {
            dispatch(devicesActions.selectId(items[0].id));
          }
          newParams.delete('uniqueId');
        }

        if (searchParams.has('openid')) {
          if (searchParams.get('openid') === 'success') {
            generateLoginToken();
          }
          newParams.delete('openid');
        }
      } finally {
        setSearchParams(newParams, { replace: true });
      }
    },
    [hasQueryParams, searchParams, setSearchParams, dispatch, setLocalLanguage],
  );

  if (hasQueryParams) {
    return <Loader />;
  }
  return (
    <Suspense fallback={<Loader />}>
      {/*
       * Register the service worker at the root, before authentication, so
       * the login page images (loading animations and backgrounds) are
       * precached and served from cache from the very first visit
       * (requirement #4). UpdateController renders null itself.
       */}
      <UpdateController />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/change-server" element={<ChangeServerPage />} />
        <Route path="/" element={<App />}>
          {/*
           * صفحه نقشه از ریشه سایت (SITE) به مسیر SITE/map منتقل شده و مسیر
           * ریشه به پیشخوان (SITE/dashboard) هدایت می‌شود که اولین صفحه پس از
           * ورود کاربر است.
           */}
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route
            path="dashboard"
            element={
              <UiRoute permission="dashboard">
                <DashboardPage />
              </UiRoute>
            }
          />
          <Route path="alerts" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="map"
            element={
              <UiRoute permission="map">
                <MainPage />
              </UiRoute>
            }
          />

          <Route
            path="position/:id"
            element={
              <UiRoute permission="events">
                <PositionPage />
              </UiRoute>
            }
          />
          <Route
            path="network/:positionId"
            element={
              <UiRoute permission="network">
                <NetworkPage />
              </UiRoute>
            }
          />
          <Route
            path="event/:id"
            element={
              <UiRoute permission="events">
                <EventPage />
              </UiRoute>
            }
          />
          <Route
            path="replay"
            element={
              <ReportRoute reportKey="replay">
                <UiRoute permission="replay">
                  <ReplayPage />
                </UiRoute>
              </ReportRoute>
            }
          />
          <Route
            path="geofences"
            element={
              <UiRoute permission="geofences">
                <GeofencesPage />
              </UiRoute>
            }
          />
          <Route
            path="emulator"
            element={
              <UiRoute permission="emulator">
                <EmulatorPage />
              </UiRoute>
            }
          />
          <Route
            path="stream"
            element={
              <UiRoute permission="stream">
                <StreamPage />
              </UiRoute>
            }
          />

          <Route
            path="settings"
            element={
              <UiRoute permission="settings">
                <Outlet />
              </UiRoute>
            }
          >
            <Route
              path="account"
              element={
                <UiRoute permission="settings.account">
                  <AccountPage />
                </UiRoute>
              }
            />
            <Route
              path=":type/:id/share"
              element={
                <UiRoute permission="settings.user">
                  <SharePage />
                </UiRoute>
              }
            />
            <Route
              path="accumulators/:deviceId"
              element={
                <UiRoute permission="settings.accumulators">
                  <AccumulatorsPage />
                </UiRoute>
              }
            />
            <Route
              path="announcement"
              element={
                <UiRoute permission="settings.announcement">
                  <AnnouncementPage />
                </UiRoute>
              }
            />
            <Route
              path="protocols"
              element={
                <UiRoute permission="settings.protocols">
                  <ProtocolsPage />
                </UiRoute>
              }
            />
            <Route
              path="calendars"
              element={
                <UiRoute permission="settings.calendars">
                  <CalendarsPage />
                </UiRoute>
              }
            />
            <Route
              path="calendar/:id"
              element={
                <UiRoute permission="settings.calendars">
                  <CalendarPage />
                </UiRoute>
              }
            />
            <Route
              path="calendar"
              element={
                <UiRoute permission="settings.calendars">
                  <CalendarPage />
                </UiRoute>
              }
            />
            <Route
              path="commands"
              element={
                <UiRoute permission="settings.commands">
                  <CommandsPage />
                </UiRoute>
              }
            />
            <Route
              path="command/:id"
              element={
                <UiRoute permission="settings.commands">
                  <CommandPage />
                </UiRoute>
              }
            />
            <Route
              path="command"
              element={
                <UiRoute permission="settings.commands">
                  <CommandPage />
                </UiRoute>
              }
            />
            <Route
              path="attributes"
              element={
                <UiRoute permission="settings.attributes">
                  <ComputedAttributesPage />
                </UiRoute>
              }
            />
            <Route
              path="attribute/:id"
              element={
                <UiRoute permission="settings.attributes">
                  <ComputedAttributePage />
                </UiRoute>
              }
            />
            <Route
              path="attribute"
              element={
                <UiRoute permission="settings.attributes">
                  <ComputedAttributePage />
                </UiRoute>
              }
            />
            <Route
              path="devices"
              element={
                <UiRoute permission="settings.devices">
                  <DevicesPage />
                </UiRoute>
              }
            />
            <Route
              path="device/:id/connections"
              element={
                <UiRoute permission="settings.devices">
                  <DeviceConnectionsPage />
                </UiRoute>
              }
            />
            <Route
              path="device/:id/command"
              element={
                <UiRoute permission="settings.devices">
                  <CommandDevicePage />
                </UiRoute>
              }
            />
            <Route
              path="device/:id"
              element={
                <UiRoute permission="settings.devices">
                  <DevicePage />
                </UiRoute>
              }
            />
            <Route
              path="device"
              element={
                <UiRoute permission="settings.devices">
                  <DevicePage />
                </UiRoute>
              }
            />
            <Route
              path="drivers"
              element={
                <UiRoute permission="settings.drivers">
                  <DriversPage />
                </UiRoute>
              }
            />
            <Route
              path="driver/:id"
              element={
                <UiRoute permission="settings.drivers">
                  <DriverPage />
                </UiRoute>
              }
            />
            <Route
              path="driver"
              element={
                <UiRoute permission="settings.drivers">
                  <DriverPage />
                </UiRoute>
              }
            />
            <Route
              path="geofence/:id"
              element={
                <UiRoute permission="settings.geofences">
                  <GeofencePage />
                </UiRoute>
              }
            />
            <Route
              path="geofence"
              element={
                <UiRoute permission="settings.geofences">
                  <GeofencePage />
                </UiRoute>
              }
            />
            <Route
              path="groups"
              element={
                <UiRoute permission="settings.groups">
                  <GroupsPage />
                </UiRoute>
              }
            />
            <Route
              path="group/:id/connections"
              element={
                <UiRoute permission="settings.groups">
                  <GroupConnectionsPage />
                </UiRoute>
              }
            />
            <Route
              path="group/:id/command"
              element={
                <UiRoute permission="settings.groups">
                  <CommandGroupPage />
                </UiRoute>
              }
            />
            <Route
              path="group/:id"
              element={
                <UiRoute permission="settings.groups">
                  <GroupPage />
                </UiRoute>
              }
            />
            <Route
              path="group"
              element={
                <UiRoute permission="settings.groups">
                  <GroupPage />
                </UiRoute>
              }
            />
            <Route
              path="maintenances"
              element={
                <UiRoute permission="settings.maintenance">
                  <MaintenancesPage />
                </UiRoute>
              }
            />
            <Route
              path="maintenance/:id"
              element={
                <UiRoute permission="settings.maintenance">
                  <MaintenancePage />
                </UiRoute>
              }
            />
            <Route
              path="maintenance"
              element={
                <UiRoute permission="settings.maintenance">
                  <MaintenancePage />
                </UiRoute>
              }
            />
            <Route
              path="notifications"
              element={
                <UiRoute permission="settings.notifications">
                  <NotificationsPage />
                </UiRoute>
              }
            />
            <Route
              path="notification/:id"
              element={
                <UiRoute permission="settings.notifications">
                  <NotificationPage />
                </UiRoute>
              }
            />
            <Route
              path="notification"
              element={
                <UiRoute permission="settings.notifications">
                  <NotificationPage />
                </UiRoute>
              }
            />
            <Route
              path="preferences"
              element={
                <UiRoute permission="settings.preferences">
                  <PreferencesPage />
                </UiRoute>
              }
            />
            <Route
              path="backups"
              element={
                <PrimaryAdminUiRoute permission="settings.backups">
                  <BackupsPage />
                </PrimaryAdminUiRoute>
              }
            />
            <Route
              path="maps"
              element={
                <AdminUiRoute permission="settings.maps">
                  <OfflineMapsPage />
                </AdminUiRoute>
              }
            />
            <Route
              path="server"
              element={
                <UiRoute permission="settings.server">
                  <ServerPage />
                </UiRoute>
              }
            />
            <Route
              path="server-status"
              element={
                <AdminUiRoute permission="settings.serverStatus">
                  <ServerStatusPage />
                </AdminUiRoute>
              }
            />
            <Route
              path="data-collection"
              element={
                <UiRoute permission="settings.dataCollection">
                  <DataCollectionPage />
                </UiRoute>
              }
            />
            <Route
              path="users"
              element={
                <UiRoute permission="settings.users">
                  <UsersPage />
                </UiRoute>
              }
            />
            <Route
              path="user/:id/connections"
              element={
                <UiRoute permission="settings.user">
                  <UserConnectionsPage />
                </UiRoute>
              }
            />
            <Route
              path="user/:id"
              element={
                <UiRoute permission="settings.user">
                  <UserPage />
                </UiRoute>
              }
            />
            <Route
              path="user"
              element={
                <UiRoute permission="settings.user">
                  <UserPage />
                </UiRoute>
              }
            />
          </Route>

          <Route
            path="reports"
            element={
              <UiRoute permission="reports">
                <Outlet />
              </UiRoute>
            }
          >
            <Route
              path="combined"
              element={
                <ReportRoute reportKey="combined">
                  <UiRoute permission="reports.combined">
                    <CombinedReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="performance"
              element={
                <ReportRoute reportKey="performance">
                  <UiRoute permission="reports.performance">
                    <PerformanceReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="antenna-coverage"
              element={
                <ReportRoute reportKey="antennaCoverage">
                  <UiRoute permission="reports.antennaCoverage">
                    <AntennaCoverageReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="device-data"
              element={
                <ReportRoute reportKey="performance">
                  <UiRoute permission="reports.deviceData">
                    <DeviceDataReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="chart"
              element={
                <ReportRoute reportKey="chart">
                  <UiRoute permission="reports.chart">
                    <ChartReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="events"
              element={
                <ReportRoute reportKey="events">
                  <UiRoute permission="reports.events">
                    <EventReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="geofences"
              element={
                <ReportRoute reportKey="geofences">
                  <UiRoute permission="reports.geofences">
                    <GeofenceReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="route"
              element={
                <ReportRoute reportKey="route">
                  <UiRoute permission="reports.positions">
                    <PositionsReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="stops"
              element={
                <ReportRoute reportKey="stops">
                  <UiRoute permission="reports.stops">
                    <StopReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="summary"
              element={
                <ReportRoute reportKey="summary">
                  <UiRoute permission="reports.summary">
                    <SummaryReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="trips"
              element={
                <ReportRoute reportKey="trips">
                  <UiRoute permission="reports.trips">
                    <TripReportPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="scheduled"
              element={
                <ReportRoute reportKey="scheduled">
                  <UiRoute permission="reports.scheduled">
                    <ScheduledPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="statistics"
              element={
                <ReportRoute reportKey="statistics">
                  <UiRoute permission="reports.statistics">
                    <StatisticsPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="device-statistics"
              element={
                <ReportRoute reportKey="statistics">
                  <UiRoute permission="reports.statistics">
                    <DeviceStatisticsPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="audit"
              element={
                <ReportRoute reportKey="audit">
                  <UiRoute permission="reports.audit">
                    <AuditPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
            <Route
              path="logs"
              element={
                <ReportRoute reportKey="logs">
                  <UiRoute permission="reports.logs">
                    <LogsPage />
                  </UiRoute>
                </ReportRoute>
              }
            />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
};

export default Navigation;
