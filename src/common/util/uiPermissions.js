import { useSelector } from 'react-redux';

// The first-created administrator account is the immutable UI permission root.
export const isPrimaryAdministrator = (user) => Boolean(user?.id === 1 && user?.administrator);

export const UI_PERMISSION_PAGES = [
  { key: 'dashboard', title: 'پیشخوان' },
  { key: 'map', title: 'نقشه' },
  { key: 'alerts', title: 'اعلانات' },
  { key: 'replay', title: 'بازپخش' },
  { key: 'reports', title: 'گزارش‌ها' },
  { key: 'reports.combined', title: 'گزارش ترکیبی' },
  { key: 'reports.performance', title: 'گزارش عملکرد' },
  { key: 'reports.antennaCoverage', title: 'گزارش پوشش آنتن‌دهی' },
  { key: 'reports.deviceData', title: 'گزارش داده دستگاه' },
  { key: 'reports.positions', title: 'گزارش مسیرها' },
  { key: 'reports.events', title: 'گزارش رویدادها' },
  { key: 'reports.geofences', title: 'گزارش محدوده‌ها' },
  { key: 'reports.trips', title: 'گزارش سفرها' },
  { key: 'reports.stops', title: 'گزارش توقف‌ها' },
  { key: 'reports.summary', title: 'گزارش خلاصه' },
  { key: 'reports.chart', title: 'نمودارها' },
  { key: 'reports.audit', title: 'گزارش ممیزی' },
  { key: 'reports.statistics', title: 'آمار گزارش‌ها' },
  { key: 'settings', title: 'تنظیمات' },
  { key: 'settings.account', title: 'حساب کاربری' },
  { key: 'settings.accumulators', title: 'تجمیع‌کننده‌ها' },
  { key: 'settings.scheduled', title: 'گزارش‌های زمان‌بندی‌شده' },
  { key: 'reports.scheduled', title: 'گزارش‌های زمان‌بندی‌شده' },
  { key: 'reports.logs', title: 'لاگ‌ها' },
  { key: 'settings.preferences', title: 'ترجیحات' },
  { key: 'settings.users', title: 'مدیریت کاربران' },
  { key: 'settings.user', title: 'ویرایش کاربر' },
  { key: 'settings.devices', title: 'دستگاه‌ها' },
  { key: 'settings.groups', title: 'گروه‌ها' },
  { key: 'settings.geofences', title: 'محدوده‌های جغرافیایی' },
  { key: 'settings.drivers', title: 'رانندگان' },
  { key: 'settings.calendars', title: 'تقویم‌ها' },
  { key: 'settings.attributes', title: 'ویژگی‌های محاسباتی' },
  { key: 'settings.maintenance', title: 'تعمیر و نگهداری' },
  { key: 'settings.commands', title: 'دستورات' },
  { key: 'settings.notifications', title: 'اعلان‌ها' },
  { key: 'settings.protocols', title: 'پروتکل‌ها' },
  { key: 'settings.announcement', title: 'اطلاعیه سرور' },
  { key: 'settings.server', title: 'تنظیمات سرور' },
  { key: 'settings.serverStatus', title: 'وضعیت سرور' },
  { key: 'settings.dataCollection', title: 'دریافت داده' },
  { key: 'settings.backups', title: 'پشتیبان‌گیری' },
  { key: 'settings.maps', title: 'نقشه‌های آفلاین' },
  { key: 'geofences', title: 'محدوده‌ها' },
  { key: 'emulator', title: 'شبیه‌ساز' },
  { key: 'stream', title: 'پخش زنده' },
  { key: 'events', title: 'رویدادها' },
  { key: 'network', title: 'اطلاعات شبکه' },
];

export const UI_PERMISSION_ACTIONS = [
  { key: 'device.create', title: 'ایجاد دستگاه' },
  { key: 'device.edit', title: 'ویرایش دستگاه' },
  { key: 'device.delete', title: 'حذف دستگاه' },
  { key: 'dashboard.showOnMap', title: 'نمایش دستگاه روی نقشه' },
  { key: 'dashboard.openReports', title: 'بازکردن گزارش دستگاه' },
  { key: 'dashboard.deviceNotes', title: 'مشاهده و ثبت یادداشت دستگاه' },
  { key: 'alerts.markRead', title: 'خوانده‌شده کردن اعلان' },
  { key: 'alerts.markAllRead', title: 'خوانده‌شده کردن همه اعلان‌ها' },
  { key: 'map.changeStyle', title: 'تغییر سبک نقشه' },
  { key: 'report.export', title: 'دریافت خروجی گزارش' },
  { key: 'settings.userEdit', title: 'ذخیره تغییرات کاربران' },
  { key: 'settings.serverEdit', title: 'ذخیره تنظیمات سرور' },
  { key: 'settings.offlineMapsManage', title: 'مدیریت فایل‌های نقشه آفلاین' },
  { key: 'groups.create', title: 'ایجاد گروه' },
  { key: 'drivers.create', title: 'ایجاد راننده' },
  { key: 'calendars.create', title: 'ایجاد تقویم' },
  { key: 'attributes.create', title: 'ایجاد ویژگی محاسباتی' },
  { key: 'commands.create', title: 'ایجاد دستور' },
  { key: 'notifications.create', title: 'ایجاد اعلان' },
  { key: 'maintenance.create', title: 'ایجاد برنامه نگهداری' },
  { key: 'geofences.create', title: 'ایجاد محدوده جغرافیایی' },
  { key: 'users.create', title: 'ایجاد کاربر' },
  { key: 'geofences.edit', title: 'ویرایش محدوده جغرافیایی' },
  { key: 'geofences.delete', title: 'حذف محدوده جغرافیایی' },
  { key: 'groups.delete', title: 'حذف گروه' },
  { key: 'drivers.delete', title: 'حذف راننده' },
  { key: 'calendars.delete', title: 'حذف تقویم' },
  { key: 'attributes.delete', title: 'حذف ویژگی محاسباتی' },
  { key: 'commands.delete', title: 'حذف دستور' },
  { key: 'notifications.delete', title: 'حذف اعلان' },
  { key: 'maintenance.delete', title: 'حذف برنامه نگهداری' },
  { key: 'users.delete', title: 'حذف کاربر' },
  { key: 'groups.edit', title: 'ویرایش گروه' },
  { key: 'drivers.edit', title: 'ویرایش راننده' },
  { key: 'calendars.edit', title: 'ویرایش تقویم' },
  { key: 'attributes.edit', title: 'ویرایش ویژگی محاسباتی' },
  { key: 'commands.edit', title: 'ویرایش دستور' },
  { key: 'notifications.edit', title: 'ویرایش اعلان' },
  { key: 'maintenance.edit', title: 'ویرایش برنامه نگهداری' },
];

export const hasUiPermission = (user, key, group = 'pages') => {
  if (key === '__unrestricted') return true;
  if (!user) return false;
  if (isPrimaryAdministrator(user)) return true;
  const configured = user.attributes?.uiPermissions?.[group];
  // New and not-yet-configured permissions are denied until explicitly enabled.
  return configured?.[key] === true;
};

export const useUiPermission = (key, group = 'pages') =>
  useSelector((state) => hasUiPermission(state.session.user, key, group));
