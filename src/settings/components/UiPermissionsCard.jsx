import { Box, Divider, FormControlLabel, FormGroup, Switch, Typography } from '@mui/material';
import SectionCard from './SectionCard';
import { UI_PERMISSION_ACTIONS, UI_PERMISSION_PAGES } from '../../common/util/uiPermissions';

const UiPermissionsCard = ({ item, setItem }) => {
  const permissions = item.attributes?.uiPermissions || {};
  const update = (group, key, value) => {
    setItem({
      ...item,
      attributes: {
        ...item.attributes,
        uiPermissions: {
          ...permissions,
          [group]: { ...(permissions[group] || {}), [key]: value },
        },
      },
    });
  };

  const renderGroup = (group, entries) => (
    <FormGroup key={group} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 0.25 }}>
      {entries.map((entry) => (
        <FormControlLabel
          key={entry.key}
          sx={{ m: 0, minHeight: 38, '& .MuiFormControlLabel-label': { fontSize: '0.86rem' } }}
          control={(
            <Switch
              size="small"
              checked={permissions[group]?.[entry.key] !== false}
              onChange={(event) => update(group, entry.key, event.target.checked)}
            />
          )}
          label={entry.title}
        />
      ))}
    </FormGroup>
  );

  return (
    <SectionCard title="سطوح دسترسی اختصاصی کاربر">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.9 }}>
        این مجوزها برای مدیران و کاربران عادی اعمال می‌شود. حساب مدیر اصلی (کاربر شماره ۱) از این محدودیت‌ها مستثنا است. گزینه‌های فعال به‌صورت پیش‌فرض مجاز هستند.
      </Typography>
      <Typography fontWeight={800} sx={{ mb: 0.75 }}>صفحات و بخش‌ها</Typography>
      {renderGroup('pages', UI_PERMISSION_PAGES)}
      <Divider sx={{ my: 1.75 }} />
      <Typography fontWeight={800} sx={{ mb: 0.75 }}>دکمه‌ها و عملیات</Typography>
      {renderGroup('actions', UI_PERMISSION_ACTIONS)}
      <Box sx={{ mt: 1.5 }}>
        <Typography variant="caption" color="text.secondary">
          در صورت غیرفعال‌کردن هر گزینه، دسترسی به مسیر صفحه یا عملیات متناظر محدود می‌شود. دسترسی‌های ذخیره‌شده در ویژگی uiPermissions پروفایل کاربر نگهداری می‌شوند.
        </Typography>
      </Box>
    </SectionCard>
  );
};

export default UiPermissionsCard;
