import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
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
import { UiRouteGuard } from './common/util/uiPermissions';
import UpdateController from './UpdateController';

const CombinedReportPage = lazy(() => import('./reports/CombinedReportPage'));
const PerformanceReportPage = lazy(() => import('./reports/PerformanceReportPage'));
const DeviceDataReportPage = lazy(() => import('./reports/DeviceDataReportPage'));
const PositionsReportPage = lazy(() => import('./reports/PositionsReportPage'));
const ServerPage = lazy(() => import('./settings/ServerPage'));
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
const MapsPage = lazy(() => import('./settings/MapsPage'));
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

/*
 * Guards a report route: if the report type is disabled for the current user
 * through the per-user report permissions, the page is not rendered and the
 * user is redirected to the main page.
 */
const ReportRoute = ({ reportKey, children }) => {
  const disabled = useReportDisabled(reportKey);
  if (disabled) {
    return <Navigate to="/" replace />;
  }
  return children;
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
          <Route element={<UiRouteGuard />}>
          {/*
           * صفحه نقشه از ریشه سایت (SITE) به مسیر SITE/map منتقل شده و مسیر
           * ریشه به پیشخوان (SITE/dashboard) هدایت می‌شود که اولین صفحه پس از
           * ورود کاربر است.
           */}
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="alerts" element={<Navigate to="/dashboard" replace />} />
          <Route path="map" element={<MainPage />} />

          <Route path="position/:id" element={<PositionPage />} />
          <Route path="network/:positionId" element={<NetworkPage />} />
          <Route path="event/:id" element={<EventPage />} />
          <Route
            path="replay"
            element={
              <ReportRoute reportKey="replay">
                <ReplayPage />
              </ReportRoute>
            }
          />
          <Route path="geofences" element={<GeofencesPage />} />
          <Route path="emulator" element={<EmulatorPage />} />
          <Route path="stream" element={<StreamPage />} />

          <Route path="settings">
            <Route path="account" element={<AccountPage />} />
            <Route path=":type/:id/share" element={<SharePage />} />
            <Route path="accumulators/:deviceId" element={<AccumulatorsPage />} />
            <Route path="announcement" element={<AnnouncementPage />} />
            <Route path="protocols" element={<ProtocolsPage />} />
            <Route path="calendars" element={<CalendarsPage />} />
            <Route path="calendar/:id" element={<CalendarPage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="commands" element={<CommandsPage />} />
            <Route path="command/:id" element={<CommandPage />} />
            <Route path="command" element={<CommandPage />} />
            <Route path="attributes" element={<ComputedAttributesPage />} />
            <Route path="attribute/:id" element={<ComputedAttributePage />} />
            <Route path="attribute" element={<ComputedAttributePage />} />
            <Route path="devices" element={<DevicesPage />} />
            <Route path="device/:id/connections" element={<DeviceConnectionsPage />} />
            <Route path="device/:id/command" element={<CommandDevicePage />} />
            <Route path="device/:id" element={<DevicePage />} />
            <Route path="device" element={<DevicePage />} />
            <Route path="drivers" element={<DriversPage />} />
            <Route path="driver/:id" element={<DriverPage />} />
            <Route path="driver" element={<DriverPage />} />
            <Route path="geofence/:id" element={<GeofencePage />} />
            <Route path="geofence" element={<GeofencePage />} />
            <Route path="groups" element={<GroupsPage />} />
            <Route path="group/:id/connections" element={<GroupConnectionsPage />} />
            <Route path="group/:id/command" element={<CommandGroupPage />} />
            <Route path="group/:id" element={<GroupPage />} />
            <Route path="group" element={<GroupPage />} />
            <Route path="maintenances" element={<MaintenancesPage />} />
            <Route path="maintenance/:id" element={<MaintenancePage />} />
            <Route path="maintenance" element={<MaintenancePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="notification/:id" element={<NotificationPage />} />
            <Route path="notification" element={<NotificationPage />} />
            <Route path="preferences" element={<PreferencesPage />} />
            <Route path="maps" element={<MapsPage />} />
            <Route path="backups" element={<BackupsPage />} />
            <Route path="server" element={<ServerPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="user/:id/connections" element={<UserConnectionsPage />} />
            <Route path="user/:id" element={<UserPage />} />
            <Route path="user" element={<UserPage />} />
          </Route>

          <Route path="reports">
            <Route
              path="combined"
              element={
                <ReportRoute reportKey="combined">
                  <CombinedReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="performance"
              element={
                <ReportRoute reportKey="performance">
                  <PerformanceReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="device-data"
              element={
                <ReportRoute reportKey="performance">
                  <DeviceDataReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="chart"
              element={
                <ReportRoute reportKey="chart">
                  <ChartReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="events"
              element={
                <ReportRoute reportKey="events">
                  <EventReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="geofences"
              element={
                <ReportRoute reportKey="geofences">
                  <GeofenceReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="route"
              element={
                <ReportRoute reportKey="route">
                  <PositionsReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="stops"
              element={
                <ReportRoute reportKey="stops">
                  <StopReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="summary"
              element={
                <ReportRoute reportKey="summary">
                  <SummaryReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="trips"
              element={
                <ReportRoute reportKey="trips">
                  <TripReportPage />
                </ReportRoute>
              }
            />
            <Route
              path="scheduled"
              element={
                <ReportRoute reportKey="scheduled">
                  <ScheduledPage />
                </ReportRoute>
              }
            />
            <Route
              path="statistics"
              element={
                <ReportRoute reportKey="statistics">
                  <StatisticsPage />
                </ReportRoute>
              }
            />
            <Route
              path="device-statistics"
              element={
                <ReportRoute reportKey="statistics">
                  <DeviceStatisticsPage />
                </ReportRoute>
              }
            />
            <Route
              path="audit"
              element={
                <ReportRoute reportKey="audit">
                  <AuditPage />
                </ReportRoute>
              }
            />
            <Route
              path="logs"
              element={
                <ReportRoute reportKey="logs">
                  <LogsPage />
                </ReportRoute>
              }
            />
          </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
};

export default Navigation;
