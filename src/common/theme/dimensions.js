export default {
  sidebarWidth: '28%',
  sidebarWidthTablet: '52px',
  drawerWidthDesktop: '360px',
  // عرض پنل لیست دستگاه‌ها در صفحه اصلی (جدول + ستون فیلتر) — requirement #1
  // جدول دستگاه‌ها همیشه دقیقاً 40vw (40 درصد عرض صفحه نمایش) است؛ عرض پنل به
  // اندازه همان جدول به‌علاوه ستون فیلترها (176px) و حاشیه‌ها محاسبه می‌شود.
  devicePanelWidthDesktop: 'calc(40vw + 200px)',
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
