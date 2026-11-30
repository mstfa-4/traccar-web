export default async (input, init) => {
  /*
   * پاسخ‌های API هرگز نباید از کش HTTP مرورگر سرو شوند؛ در محیطی که برنامه پشت CDN قرار دارد، یک پاسخ ۴۰۱/۴۰۴ ذخیره‌شده می‌توانست حتی پس از ورود کاربر
   * به‌صورت محلی بازپخش شود و خطای ۴۰۱ در تمام صفحات را ایجاد کند. اگر caller
   * صریحاً گزینه cache را داده باشد، مقدار او محترم شمرده می‌شود.
   */
  const response = await fetch(input, { cache: 'no-store', ...init });
  if (!response.ok) {
    /*
     * بدنه خطا همیشه متن نیست: پاسخ خالی (مثلاً 502 از پراکسی) باعث می‌شد
     * Error با پیام خالی ساخته شود و کاربر هیچ پیامی در Snackbar نبیند؛
     * پاسخ HTML (صفحه خطای Nginx) هم به‌صورت تگ خام نمایش داده می‌شد.
     */
    let message = '';
    try {
      const text = await response.text();
      if (text && !/^\s*</.test(text)) {
        message = text.slice(0, 300);
      }
    } catch {
      message = '';
    }
    if (!message) {
      message = `${response.status} ${response.statusText || ''}`.trim() || 'Request failed';
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response;
};
