export default {
  sidebarWidth: '28%',
  sidebarWidthTablet: '52px',
  drawerWidthDesktop: '360px',
  // عرض پنل لیست دستگاه‌ها در صفحه اصلی (جدول + ستون فیلترها) — requirement #1
  // سایدبار صفحه نقشه دقیقاً 25 درصد عرض صفحه نمایش کاربر است: width، minWidth
  // و maxWidth هر سه در MainPage برابر 25vw قرار می‌گیرند تا حداقل و حداکثر
  // عرض پنل مستقل از محتوای آن همیشه 25vw باقی بماند.
  devicePanelWidthDesktop: '25vw',
  // عرض نوار نقشه در صفحه اصلی؛ مابقی عرض صفحه پس از سایدبار 25vw با همان
  // حاشیه‌های 12 پیکسلی دو طرف پنل‌ها:
  // 12px + 25vw + 12px + عرض نوار نقشه = 100vw → عرض = calc(75vw - 24px).
  mapPanelWidthDesktop: 'calc(75vw - 24px)',
  drawerWidthTablet: '320px',
  drawerHeightPhone: '250px',
  filterFormWidth: '160px',
  eventsDrawerWidth: '320px',
  bottomBarHeight: 56,
  popupMapOffset: 300,
  // عرض کارت پاپ‌آپ روی نقشه؛ حالا تمام‌عرض‌تر و وب‌گونه (requirement #2)
  popupMaxWidth: 440,
  popupImageHeight: 144,
  cardContentMaxHeight: '40vh',
  qrCodeSize: 192,
};
