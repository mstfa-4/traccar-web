# اصلاح خطای بیلد رابط وب

خطای گزارش‌شده مربوط به حل نشدن مسیر زیر بود:

`@mui/icons-material/DeleteOutline`

در `src/settings/OfflineMapsPage.jsx` این import و استفاده از آن به `@mui/icons-material/Delete` تغییر داده شد. آیکن `Delete` در همین پروژه در چند فایل دیگر نیز استفاده شده است؛ بنابراین نیازی به افزودن وابستگی جدید یا تغییر package-lock نیست.

پس از جایگزینی، روی سرور دستور `npm run build` را دوباره اجرا کنید.
