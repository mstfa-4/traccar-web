import { createElement } from 'react';
import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Box, Typography } from '@mui/material';

export const UI_PERMISSION_PAGES = [
  { key: 'dashboard', label: 'پیشخوان' },
  { key: 'map', label: 'نقشه زنده' },
  { key: 'alerts', label: 'اعلانات' },
  { key: 'replay', label: 'بازپخش' },
  { key: 'geofences', label: 'محدوده‌های جغرافیایی' },
  { key: 'emulator', label: 'شبیه‌ساز' },
  { key: 'stream', label: 'پخش زنده' },
  { key: 'position', label: 'جزئیات موقعیت' },
  { key: 'network', label: 'اطلاعات شبکه' },
  { key: 'event', label: 'جزئیات رویداد' },
  { key: 'reports.combined', label: 'گزارش ترکیبی' },
  { key: 'reports.performance', label: 'گزارش عملکرد' },
  { key: 'reports.chart', label: 'گزارش نموداری' },
  { key: 'reports.events', label: 'گزارش رویدادها' },
  { key: 'reports.geofences', label: 'گزارش محدوده‌ها' },
  { key: 'reports.route', label: 'گزارش مسیر' },
  { key: 'reports.stops', label: 'گزارش توقف‌ها' },
  { key: 'reports.summary', label: 'گزارش خلاصه' },
  { key: 'reports.trips', label: 'گزارش سفرها' },
  { key: 'reports.scheduled', label: 'گزارش‌های زمان‌بندی‌شده' },
  { key: 'reports.statistics', label: 'آمار دستگاه‌ها' },
  { key: 'reports.audit', label: 'گزارش ممیزی' },
  { key: 'reports.logs', label: 'گزارش لاگ‌ها' },
  { key: 'settings.account', label: 'تنظیمات حساب کاربری' },
  { key: 'settings.preferences', label: 'تنظیمات ترجیحات' },
  { key: 'settings.maps', label: 'مدیریت نقشه‌ها' },
  { key: 'settings.server', label: 'تنظیمات سرور' },
  { key: 'settings.users', label: 'فهرست کاربران' },
  { key: 'settings.user', label: 'مدیریت کاربر' },
  { key: 'settings.devices', label: 'فهرست دستگاه‌ها' },
  { key: 'settings.device', label: 'مدیریت دستگاه' },
  { key: 'settings.groups', label: 'فهرست گروه‌ها' },
  { key: 'settings.group', label: 'مدیریت گروه' },
  { key: 'settings.drivers', label: 'فهرست رانندگان' },
  { key: 'settings.driver', label: 'مدیریت راننده' },
  { key: 'settings.geofences', label: 'فهرست محدوده‌ها' },
  { key: 'settings.geofence', label: 'مدیریت محدوده' },
  { key: 'settings.commands', label: 'فهرست فرمان‌ها' },
  { key: 'settings.command', label: 'مدیریت فرمان' },
  { key: 'settings.calendars', label: 'فهرست تقویم‌ها' },
  { key: 'settings.calendar', label: 'مدیریت تقویم' },
  { key: 'settings.attributes', label: 'ویژگی‌های محاسباتی' },
  { key: 'settings.attribute', label: 'مدیریت ویژگی محاسباتی' },
  { key: 'settings.maintenances', label: 'فهرست سرویس‌ها' },
  { key: 'settings.maintenance', label: 'مدیریت سرویس' },
  { key: 'settings.notifications', label: 'فهرست اعلان‌ها' },
  { key: 'settings.notification', label: 'مدیریت اعلان' },
  { key: 'settings.protocols', label: 'پروتکل‌ها' },
  { key: 'settings.accumulators', label: 'مسافت‌شمارها' },
  { key: 'settings.announcement', label: 'اطلاعیه‌ها' },
  { key: 'settings.backups', label: 'پشتیبان‌گیری' },
  { key: 'settings.connections', label: 'اتصالات کاربران و دستگاه‌ها' },
];

export const UI_PERMISSION_SECTIONS = [
  { key: 'dashboard.deviceTable', label: 'پیشخوان: جدول دستگاه‌ها' },
  { key: 'dashboard.deviceInfo', label: 'پیشخوان: پنل اطلاعات دستگاه' },
  { key: 'dashboard.filters', label: 'پیشخوان: جستجو و فیلترها' },
  { key: 'map.deviceList', label: 'نقشه: فهرست دستگاه‌ها' },
  { key: 'map.controls', label: 'نقشه: ابزارها و کنترل‌ها' },
  { key: 'map.overlays', label: 'نقشه: لایه‌ها و پوشش‌ها' },
  { key: 'alerts.new', label: 'اعلانات: اعلان‌های جدید' },
  { key: 'alerts.history', label: 'اعلانات: تاریخچه اعلانات' },
  { key: 'replay.timeline', label: 'بازپخش: نوار زمان' },
  { key: 'replay.controls', label: 'بازپخش: کنترل‌های پخش' },
  { key: 'settings.maps', label: 'تنظیمات: مدیریت نقشه‌های سفارشی' },
  { key: 'settings.offlineMaps', label: 'تنظیمات: دانلود نقشه آفلاین' },
  { key: 'reports.filters', label: 'گزارش‌ها: فیلترها' },
  { key: 'reports.export', label: 'گزارش‌ها: خروجی گرفتن' },
];

export const UI_PERMISSION_ACTIONS = [
  { key: 'devices.create', label: 'ایجاد دستگاه' },
  { key: 'devices.edit', label: 'ویرایش دستگاه' },
  { key: 'devices.delete', label: 'حذف دستگاه' },
  { key: 'users.create', label: 'ایجاد کاربر' },
  { key: 'users.edit', label: 'ویرایش کاربر' },
  { key: 'users.delete', label: 'حذف کاربر' },
  { key: 'permissions.manage', label: 'مدیریت دسترسی کاربران و دستگاه‌ها' },
  { key: 'groups.create', label: 'ایجاد گروه' },
  { key: 'groups.edit', label: 'ویرایش گروه' },
  { key: 'groups.delete', label: 'حذف گروه' },
  { key: 'geofences.create', label: 'ایجاد محدوده' },
  { key: 'geofences.edit', label: 'ویرایش محدوده' },
  { key: 'geofences.delete', label: 'حذف محدوده' },
  { key: 'drivers.create', label: 'ایجاد راننده' },
  { key: 'drivers.edit', label: 'ویرایش راننده' },
  { key: 'drivers.delete', label: 'حذف راننده' },
  { key: 'commands.create', label: 'ایجاد فرمان' },
  { key: 'commands.edit', label: 'ویرایش فرمان' },
  { key: 'commands.delete', label: 'حذف فرمان' },
  { key: 'commands.send', label: 'ارسال فرمان به دستگاه' },
  { key: 'calendars.create', label: 'ایجاد تقویم' },
  { key: 'calendars.edit', label: 'ویرایش تقویم' },
  { key: 'calendars.delete', label: 'حذف تقویم' },
  { key: 'maintenances.create', label: 'ایجاد سرویس' },
  { key: 'maintenances.edit', label: 'ویرایش سرویس' },
  { key: 'maintenances.delete', label: 'حذف سرویس' },
  { key: 'attributes.create', label: 'ایجاد ویژگی محاسباتی' },
  { key: 'attributes.edit', label: 'ویرایش ویژگی محاسباتی' },
  { key: 'attributes.delete', label: 'حذف ویژگی محاسباتی' },
  { key: 'notifications.create', label: 'ایجاد اعلان' },
  { key: 'notifications.edit', label: 'ویرایش اعلان' },
  { key: 'notifications.delete', label: 'حذف اعلان' },
  { key: 'alerts.markRead', label: 'علامت‌گذاری اعلان به‌عنوان خوانده‌شده' },
  { key: 'alerts.showOnMap', label: 'نمایش دستگاه اعلان روی نقشه' },
  { key: 'reports.export', label: 'دریافت خروجی گزارش‌ها' },
  { key: 'map.changeStyle', label: 'تغییر سبک نقشه' },
  { key: 'map.useCustomMaps', label: 'استفاده از نقشه‌های ذخیره‌شده' },
];

export const isUiSuperUser = (user) => Number(user?.id) === 1 && user?.administrator === true;

export const canUiPage = (user, key) => (
  !key || isUiSuperUser(user) || user?.attributes?.uiPermissions?.pages?.[key] !== false
);

export const canUiAction = (user, key) => (
  !key || isUiSuperUser(user) || user?.attributes?.uiPermissions?.actions?.[key] !== false
);

export const canUiSection = (user, key) => (
  !key || isUiSuperUser(user) || user?.attributes?.uiPermissions?.sections?.[key] !== false
);

export const uiResourceKey = (endpoint) => {
  const normalized = String(endpoint || '').replace(/^.*\//, '').toLowerCase();
  const map = {
    device: 'devices', devices: 'devices',
    user: 'users', users: 'users',
    group: 'groups', groups: 'groups',
    geofence: 'geofences', geofences: 'geofences',
    driver: 'drivers', drivers: 'drivers',
    command: 'commands', commands: 'commands',
    calendar: 'calendars', calendars: 'calendars',
    maintenance: 'maintenances', maintenances: 'maintenances',
    notification: 'notifications', notifications: 'notifications',
    attributes: 'attributes', computed: 'attributes',
  };
  return map[normalized] || null;
};

export const getUiPageKey = (pathname) => {
  const path = pathname.replace(/\/$/, '') || '/';
  if (path === '/dashboard' || path === '/') return 'dashboard';
  if (path === '/map' || path.startsWith('/map/')) return 'map';
  if (path === '/alerts') return 'alerts';
  if (path === '/replay') return 'replay';
  if (path === '/geofences') return 'geofences';
  if (path === '/emulator') return 'emulator';
  if (path === '/stream') return 'stream';
  if (path.startsWith('/position/')) return 'position';
  if (path.startsWith('/network/')) return 'network';
  if (path.startsWith('/event/')) return 'event';
  if (path.startsWith('/reports/')) {
    const segment = path.split('/')[2];
    const reportKeys = {
      combined: 'reports.combined', performance: 'reports.performance', 'device-data': 'reports.performance',
      chart: 'reports.chart', events: 'reports.events', geofences: 'reports.geofences',
      route: 'reports.route', stops: 'reports.stops', summary: 'reports.summary', trips: 'reports.trips',
      scheduled: 'reports.scheduled', statistics: 'reports.statistics', 'device-statistics': 'reports.statistics',
      audit: 'reports.audit', logs: 'reports.logs',
    };
    return reportKeys[segment] || null;
  }
  if (path.startsWith('/settings/')) {
    const segments = path.split('/').filter(Boolean);
    const first = segments[1];
    if (segments[3] === 'share' || first === 'user' && segments[3] === 'connections') return 'settings.connections';
    if (first === 'device' && ['connections', 'command'].includes(segments[3])) return 'settings.connections';
    if (first === 'group' && segments[3] === 'command') return 'settings.connections';
    if (first === 'account') return 'settings.account';
    if (first === 'preferences') return 'settings.preferences';
    if (first === 'maps') return 'settings.maps';
    if (first === 'server') return 'settings.server';
    if (first === 'users') return 'settings.users';
    if (first === 'user') return 'settings.user';
    if (first === 'devices') return 'settings.devices';
    if (first === 'device') return 'settings.device';
    if (first === 'groups') return 'settings.groups';
    if (first === 'group') return 'settings.group';
    if (first === 'drivers') return 'settings.drivers';
    if (first === 'driver') return 'settings.driver';
    if (first === 'geofences') return 'settings.geofences';
    if (first === 'geofence') return 'settings.geofence';
    if (first === 'commands') return 'settings.commands';
    if (first === 'command') return 'settings.command';
    if (first === 'calendars') return 'settings.calendars';
    if (first === 'calendar') return 'settings.calendar';
    if (first === 'attributes') return 'settings.attributes';
    if (first === 'attribute') return 'settings.attribute';
    if (first === 'maintenances') return 'settings.maintenances';
    if (first === 'maintenance') return 'settings.maintenance';
    if (first === 'notifications') return 'settings.notifications';
    if (first === 'notification') return 'settings.notification';
    if (first === 'protocols') return 'settings.protocols';
    if (first === 'accumulators') return 'settings.accumulators';
    if (first === 'announcement') return 'settings.announcement';
    if (first === 'backups') return 'settings.backups';
  }
  return null;
};

export const useUiPageAllowed = (key) => {
  const user = useSelector((state) => state.session.user);
  return canUiPage(user, key);
};

export const useUiActionAllowed = (key) => {
  const user = useSelector((state) => state.session.user);
  return canUiAction(user, key);
};

export const useUiSectionAllowed = (key) => {
  const user = useSelector((state) => state.session.user);
  return canUiSection(user, key);
};

export const UiRouteGuard = () => {
  const user = useSelector((state) => state.session.user);
  const { pathname } = useLocation();
  const key = getUiPageKey(pathname);
  if (canUiPage(user, key)) return createElement(Outlet);
  const fallback = ['/dashboard', '/map', '/alerts', '/reports/combined', '/settings/account']
    .find((path) => canUiPage(user, getUiPageKey(path)));
  if (fallback) return createElement(Navigate, { to: fallback, replace: true });
  return createElement(
    Box,
    { sx: { p: 4, textAlign: 'center' } },
    createElement(Typography, { color: 'error', variant: 'h6' }, 'دسترسی به این صفحه برای حساب شما مجاز نیست.'),
  );
};
