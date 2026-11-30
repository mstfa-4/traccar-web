export default {
  sidebarWidth: '28%',
  sidebarWidthTablet: '52px',
  drawerWidthDesktop: '360px',
  // عرض پنل لیست دستگاه‌ها در صفحه اصلی (جدول + ستون فیلتر) — requirement #1
  // چیدمان صفحه نقشه به‌صورت دو پنل مجزا است: نوار نقشه دقیقاً 30vw (30 درصد
  // عرض صفحه نمایش کاربر) در سمت پایان (چپ در RTL) و پنل سایدبار (جدول + ستون
  // فیلترها) مابقی صفحه در سمت آغاز (راست در RTL). عرض پنل با احتساب حاشیه‌های
  // 12 پیکسلی دو طرف آن طوری محاسبه می‌شود که یک فاصله 12 پیکسلی تا نوار نقشه
  // باقی بماند: 12px + عرض + 12px + 30vw = 100vw → عرض = calc(70vw - 24px).
  devicePanelWidthDesktop: 'calc(70vw - 24px)',
  // عرض نوار نقشه در صفحه اصلی؛ دقیقاً 30 درصد عرض صفحه نمایش کاربر
  mapPanelWidthDesktop: '30vw',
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
