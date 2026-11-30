/*
 * برابری انتخابی برای useSelector روی دیکشنری دستگاه‌ها.
 *
 * نسخه قبلی فقط طول مجموعه را مقایسه می‌کرد؛ بنابراین اگر در یک به‌روزرسانی
 * هم‌زمان یک دستگاه حذف و دستگاه دیگری اضافه می‌شد (تعداد ثابت)، تغییر تشخیص
 * داده نمی‌شد و فهرست دستگاه‌ها (و نام‌های گزارش‌ها) تا به‌روزرسانی بعدی قدیمی
 * می‌ماند. اکنون علاوه بر فیلدهای انتخابی، وجود کلیدها در هر دو طرف مقایسه
 * می‌شود.
 */
export const deviceEquality =
  (fields) =>
  (previous = {}, next = {}) => {
    if (previous === next) {
      return true;
    }

    const previousIds = Object.keys(previous);
    if (previousIds.length !== Object.keys(next).length) {
      return false;
    }

    for (const id of previousIds) {
      if (!Object.prototype.hasOwnProperty.call(next, id) || !next[id] || !previous[id]) {
        return false;
      }

      for (const field of fields) {
        if (previous[id][field] !== next[id][field]) {
          return false;
        }
      }
    }

    return true;
  };
