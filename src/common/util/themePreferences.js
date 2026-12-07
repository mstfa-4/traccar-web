import { sessionActions } from '../../store';
import fetchOrThrow from './fetchOrThrow';

/* ذخیره ظاهر انتخاب‌شده در ویژگی‌های همان کاربر؛ تنظیمات ظاهری برای حساب فقط‌خواندنی نیز مجاز است. */
export const saveUserThemePreferences = async (dispatch, user, { themeSelection, themeColors }, { updateSession = true } = {}) => {
  if (!user) {
    return null;
  }
  const attributes = { ...(user.attributes || {}) };
  delete attributes.palette;
  delete attributes.themeMode;
  if (themeSelection) {
    attributes.themeSelection = themeSelection;
    if (themeSelection !== 'custom') {
      delete attributes.themeColors;
    }
  }
  if (themeColors && themeSelection === 'custom') {
    attributes.themeColors = themeColors;
  }
  const response = await fetchOrThrow(`api/users/${user.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...user, attributes }),
  });
  const updated = await response.json();
  if (updateSession && dispatch) {
    dispatch(sessionActions.updateUser(updated));
  }
  return updated;
};
