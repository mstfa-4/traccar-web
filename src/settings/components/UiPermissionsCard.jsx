import { Box, Button, Divider, FormControlLabel, FormGroup, Switch, Typography } from '@mui/material';
import SectionCard from './SectionCard';
import { UI_PERMISSION_ACTIONS, UI_PERMISSION_PAGES } from '../../common/util/uiPermissions';

const legacyReportPermissionPages = {
  combined: 'reports.combined',
  performance: 'reports.performance',
  antennaCoverage: 'reports.antennaCoverage',
  events: 'reports.events',
  geofences: 'reports.geofences',
  trips: 'reports.trips',
  stops: 'reports.stops',
  summary: 'reports.summary',
  chart: 'reports.chart',
  replay: 'replay',
  route: 'reports.positions',
  logs: 'reports.logs',
  scheduled: 'reports.scheduled',
  statistics: 'reports.statistics',
  audit: 'reports.audit',
};

const UiPermissionsCard = ({ item, setItem }) => {
  const storedPermissions = item.attributes?.uiPermissions || {};
  const legacyDisabledReports = Array.isArray(item.attributes?.disabledReports)
    ? item.attributes.disabledReports
    : [];
  const legacyPagePermissions = Object.fromEntries(
    legacyDisabledReports
      .filter((key) => legacyReportPermissionPages[key])
      .map((key) => [legacyReportPermissionPages[key], false]),
  );
  const permissions = {
    ...storedPermissions,
    pages: { ...legacyPagePermissions, ...(storedPermissions.pages || {}) },
  };

  const update = (group, key, value) => {
    const attributes = { ...item.attributes };
    // Migrate old per-report restrictions into the unified UI permission matrix.
    // Explicit entries already stored in uiPermissions take precedence.
    delete attributes.disabledReports;
    setItem({
      ...item,
      attributes: {
        ...attributes,
        uiPermissions: {
          ...permissions,
          [group]: { ...(permissions[group] || {}), [key]: value },
        },
      },
    });
  };

  const selectAll = (group, entries) => {
    const attributes = { ...item.attributes };
    delete attributes.disabledReports;
    const selected = Object.fromEntries(entries.map((entry) => [entry.key, true]));
    setItem({
      ...item,
      attributes: {
        ...attributes,
        uiPermissions: {
          ...permissions,
          [group]: { ...(permissions[group] || {}), ...selected },
        },
      },
    });
  };

  const renderGroup = (group, entries) => (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 0.5 }}>
        <Button size="small" variant="outlined" onClick={() => selectAll(group, entries)}>
          انتخاب همه
        </Button>
      </Box>
      <FormGroup key={group} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 0.25 }}>
      {entries.map((entry) => (
        <FormControlLabel
          key={entry.key}
          sx={{ m: 0, minHeight: 38, '& .MuiFormControlLabel-label': { fontSize: '0.86rem' } }}
          control={(
            <Switch
              size="small"
              checked={permissions[group]?.[entry.key] === true}
              onChange={(event) => update(group, entry.key, event.target.checked)}
            />
          )}
          label={entry.title}
        />
      ))}
      </FormGroup>
    </>
  );

  return (
    <SectionCard title="سطوح دسترسی اختصاصی کاربر">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, lineHeight: 1.9 }}>
        این مجوزها برای مدیران و کاربران عادی اعمال می‌شود. حساب مدیر اصلی (کاربر شماره ۱) از این محدودیت‌ها مستثنا است. همه گزینه‌ها به‌صورت پیش‌فرض خاموش و دسترسی‌ها مسدود هستند. برای دسترسی به زیرصفحه‌های گزارش یا تنظیمات، باید سوییچ اصلی همان بخش و سوییچ صفحه موردنظر هر دو روشن باشند.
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
