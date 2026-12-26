import { useEffect } from 'react';
import { bootFinish, bootShow } from '../util/bootProgress';

/*
 * مدیریت صفحه بارگذاری اولیه (requirement #2):
 *
 * تصویر واقعی «در حال بارگذاری» یک کارت شیشه‌ای ثابت بیرون از #root در
 * index.html است (نوار پیشرفت مرحله‌ای + وضعیت فارسی). این کامپوننت فقط
 * هماهنگ‌کننده نمایش آن است:
 *   - با هر mount، صفحه بارگذاری دوباره نمایان می‌شود (مثلاً پس از خطای
 *     سرور و تلاش دوباره)؛
 *   - با unmount آخرین نمونه (تمام داده‌های راه‌اندازی آماده شده‌اند)، نوار
 *     به ۱۰۰٪ می‌رسد و صفحه بارگذاری نرم محو می‌شود.
 *
 * شمارنده ماژول‌سطح لازم است چون در مسیر راه‌اندازی معمولی دو نمونه هم‌زمان
 * فعال هستند (ServerProvider تا رسیدن api/server و App تا رسیدن api/session)؛
 * محو‌شدن فقط وقتی درست است که هر دو آماده شده باشند.
 */

let activeLoaders = 0;

const Loader = () => {
  useEffect(() => {
    activeLoaders += 1;
    bootShow();
    return () => {
      activeLoaders -= 1;
      if (activeLoaders <= 0) {
        bootFinish();
      }
    };
  }, []);
  return null;
};

export default Loader;
