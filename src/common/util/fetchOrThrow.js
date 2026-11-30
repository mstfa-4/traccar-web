export default async (input, init) => {
  const response = await fetch(input, init);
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
