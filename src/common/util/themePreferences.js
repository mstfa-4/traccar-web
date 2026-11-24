import { sessionActions } from '../../store';
import { storePaletteLocally, storeThemeModeLocally } from '../theme/palettes';
import fetchOrThrow from './fetchOrThrow';

/*
 * ذخیره تنظیمات ظاهری (پالت رنگی و تم روشن/تیره) به‌صورت اختصاصی برای هر کاربر.
 * مقادیر در attributes همان کاربر (user meta) ذخیره می‌شوند تا برای سایر
 * کاربران اعمال نشود (requirement #3) و همزمان روی همین دستگاه هم اعمال
 * می‌شوند تا تغییر بلافاصله دیده شود.
 */
export const saveUserThemePreferences = async (dispatch, user, { palette, themeMode }) => {
  if (palette) {
    storePaletteLocally(palette);
  }
  if (themeMode) {
    storeThemeModeLocally(themeMode);
  }
  if (!user || user.readonly) {
    return null;
  }
  const attributes = { ...user.attributes };
  if (palette) {
    attributes.palette = palette;
  }
  if (themeMode) {
    attributes.themeMode = themeMode;
  }
  const response = await fetchOrThrow(`api/users/${user.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...user, attributes }),
  });
  const updated = await response.json();
  dispatch(sessionActions.updateUser(updated));
  return updated;
};
