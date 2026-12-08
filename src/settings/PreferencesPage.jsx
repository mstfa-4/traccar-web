import { useState } from 'react';
import dayjs from 'dayjs';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Typography,
  Container,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  FormControlLabel,
  FormGroup,
  InputAdornment,
  IconButton,
  OutlinedInput,
  Autocomplete,
  TextField,
  Box,
  createFilterOptions,
  Button,
} from '@mui/material';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import CachedIcon from '@mui/icons-material/Cached';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { useTranslation, useTranslationKeys } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import usePositionAttributes from '../common/attributes/usePositionAttributes';
import { prefixString, unprefixString } from '../common/util/stringUtils';
import SelectField from '../common/components/SelectField';
import JalaliDateTimeField from '../common/components/JalaliDateTimeField';
import useMapStyles from '../map/core/useMapStyles';
import useMapOverlays from '../map/overlay/useMapOverlays';
import { useCatch } from '../reactHelper';
import { sessionActions } from '../store';
import { useAdministrator, useRestriction } from '../common/util/permissions';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useUiActionAllowed } from '../common/util/uiPermissions';
import {
  KEYHAN_PRESETS, KEYHAN_DEFAULT_PALETTE, KEYHAN_THEME_FIELDS, KEYHAN_THEME_FIELD_GROUPS,
} from '../common/theme/palettes';

const deviceFields = [
  { id: 'name', name: 'sharedName' },
  { id: 'uniqueId', name: 'deviceIdentifier' },
  { id: 'phone', name: 'sharedPhone' },
  { id: 'model', name: 'deviceModel' },
  { id: 'contact', name: 'deviceContact' },
  { id: 'geofenceIds', name: 'sharedGeofence' },
  { id: 'driverUniqueId', name: 'sharedDriver' },
  { id: 'motion', name: 'positionMotion' },
];

const PreferencesPage = () => {
  const { classes } = useSettingsStyles();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const t = useTranslation();

  const admin = useAdministrator();
  const readonly = useRestriction('readonly');
  const canUseCustomMaps = useUiActionAllowed('map.useCustomMaps');
  const canChangeMapStyle = useUiActionAllowed('map.changeStyle');

  const user = useSelector((state) => state.session.user);
  const [attributes, setAttributes] = useState(user.attributes || {});
  const themeSelection = attributes.themeSelection || 'default';
  const customThemeColors = { ...KEYHAN_DEFAULT_PALETTE, ...(attributes.themeColors || {}) };

  const versionApp = import.meta.env.VITE_APP_VERSION;
  const versionServer = useSelector((state) => state.session.server.version);
  const socket = useSelector((state) => state.session.socket);

  const [token, setToken] = useState(null);
  const [tokenExpiration, setTokenExpiration] = useState(() =>
    dayjs().add(1, 'week').locale('en').format('YYYY-MM-DD'),
  );

  const mapStyles = useMapStyles();
  const mapOverlays = useMapOverlays();

  const positionAttributes = usePositionAttributes(t);

  const filter = createFilterOptions();

  const generateToken = useCatch(async () => {
    const expiration = dayjs(tokenExpiration, 'YYYY-MM-DD').toISOString();
    const response = await fetchOrThrow('api/session/token', {
      method: 'POST',
      body: new URLSearchParams(`expiration=${expiration}`),
    });
    setToken(await response.text());
  });

  const alarms = useTranslationKeys((it) => it.startsWith('alarm')).map((it) => ({
    key: unprefixString('alarm', it),
    name: t(it),
  }));

  const handleSave = useCatch(async () => {
    const savedAttributes = { ...attributes, themeSelection };
    delete savedAttributes.palette;
    delete savedAttributes.themeMode;
    if (themeSelection !== 'custom') {
      delete savedAttributes.themeColors;
    }
    const response = await fetchOrThrow(`api/users/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, attributes: savedAttributes }),
    });
    dispatch(sessionActions.updateUser(await response.json()));
    navigate(-1);
  });

  const handleReboot = useCatch(async () => {
    // fetch فقط در خطای شبکه reject می‌شود؛ نسخه قبلی همین‌جا بی‌قیدوشرط
    // throw می‌کرد و حتی وقتی سرور درخواست راه‌اندازی مجدد را می‌پذیرفت،
    // پیام خطا نشان داده می‌شد.
    const response = await fetch('api/server/reboot', { method: 'POST' });
    if (!response.ok) {
      throw Error(response.statusText || t('errorGeneral'));
    }
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'sharedPreferences']}>
      <Container maxWidth="lg" className={classes.container}>
        <CardsGrid>
          {!readonly && (
            <>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('settingsAppearance')}</Typography>
                  </>
                }
              >
                <FormControl>
                  <InputLabel>{t('settingsAppearance')}</InputLabel>
                  <Select
                    label={t('settingsAppearance')}
                    value={themeSelection}
                    onChange={(event) => {
                      const selection = event.target.value;
                      setAttributes({
                        ...attributes,
                        themeSelection: selection,
                        ...(selection === 'custom' && !attributes.themeColors
                          ? { themeColors: { ...KEYHAN_DEFAULT_PALETTE } }
                          : {}),
                      });
                    }}
                  >
                    <MenuItem value="default">پیش‌فرض سامانه</MenuItem>
                    {Object.entries(KEYHAN_PRESETS).map(([key, preset]) => (
                      <MenuItem key={key} value={key}>
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                          <Box
                            component="span"
                            sx={{
                              width: 34,
                              height: 14,
                              borderRadius: 1,
                              background: `linear-gradient(90deg, ${preset.colors.page_background} 0 25%, ${preset.colors.content_background} 25% 50%, ${preset.colors.accent_color} 50% 75%, ${preset.colors.sidebar_background} 75% 100%)`,
                              border: '1px solid',
                              borderColor: 'divider',
                            }}
                          />
                          {preset.name}
                        </Box>
                      </MenuItem>
                    ))}
                    <MenuItem value="custom">رنگ دلخواه من</MenuItem>
                  </Select>
                </FormControl>
                {themeSelection === 'custom' && (
                  <Box sx={{ display: 'grid', gap: 2, mt: 1 }}>
                    {KEYHAN_THEME_FIELD_GROUPS.map((group) => (
                      <Box key={group.title} sx={{ display: 'grid', gap: 1 }}>
                        <Typography variant="subtitle2" color="text.secondary">
                          {group.title}
                        </Typography>
                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                            gap: 1.25,
                          }}
                        >
                          {group.fields.map((field) => (
                            <TextField
                              key={field}
                              type="color"
                              label={KEYHAN_THEME_FIELDS[field]}
                              value={customThemeColors[field]}
                              onChange={(event) =>
                                setAttributes({
                                  ...attributes,
                                  themeSelection: 'custom',
                                  themeColors: {
                                    ...customThemeColors,
                                    [field]: event.target.value,
                                  },
                                })
                              }
                              InputLabelProps={{ shrink: true }}
                              size="small"
                            />
                          ))}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                )}
                <Typography variant="caption" color="text.secondary">
                  انتخاب تم و رنگ‌های دلخواه در حساب کاربری ذخیره می‌شود و روی تنظیمات سایر کاربران یا تنظیمات سرور اثری ندارد.
                </Typography>
              </SectionCard>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('mapTitle')}</Typography>
                  </>
                }
              >
                <FormControl>
                  <InputLabel>{t('mapActive')}</InputLabel>
                  <Select
                    label={t('mapActive')}
                    value={
                      attributes.activeMapStyles?.split(',') || [
                        'locationIqStreets',
                        'locationIqDark',
                        'openFreeMap',
                      ]
                    }
                    onChange={(e, child) => {
                      // mapStyles ممکن است پیش از بارگذاری سبک‌ها خالی باشد؛
                      // دسترسی مستقیم به clicked.available خطا می‌داد.
                      const clicked = mapStyles?.find((s) => s.id === child?.props?.value);
                      if (!clicked) {
                        return;
                      }
                      if (clicked.available) {
                        setAttributes({ ...attributes, activeMapStyles: e.target.value.join(',') });
                      } else if (clicked.id !== 'custom' && clicked.attribute) {
                        const query = new URLSearchParams({ attribute: clicked.attribute });
                        navigate(`/settings/user/${user.id}?${query.toString()}`);
                      }
                    }}
                    multiple
                    disabled={!canChangeMapStyle}
                  >
                    {mapStyles.filter((style) => canUseCustomMaps || (!style.savedMap && !style.offline)).map((style) => (
                      <MenuItem key={style.id} value={style.id}>
                        <Typography
                          component="span"
                          color={style.available ? 'textPrimary' : 'error'}
                        >
                          {style.title}
                        </Typography>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl>
                  <InputLabel>{t('mapOverlay')}</InputLabel>
                  <Select
                    label={t('mapOverlay')}
                    value={attributes.selectedMapOverlay?.split(',') || []}
                    onChange={(e, child) => {
                      const clicked = mapOverlays?.find((o) => o.id === child?.props?.value);
                      if (!clicked) {
                        return;
                      }
                      if (clicked.available) {
                        setAttributes({
                          ...attributes,
                          selectedMapOverlay: e.target.value.join(','),
                        });
                      } else if (clicked.id !== 'custom' && clicked.attribute) {
                        const query = new URLSearchParams({ attribute: clicked.attribute });
                        navigate(`/settings/user/${user.id}?${query.toString()}`);
                      }
                    }}
                    multiple
                  >
                    {mapOverlays.map((overlay) => (
                      <MenuItem key={overlay.id} value={overlay.id}>
                        <Typography
                          component="span"
                          color={overlay.available ? 'textPrimary' : 'error'}
                        >
                          {overlay.title}
                        </Typography>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <Autocomplete
                  multiple
                  freeSolo
                  options={Object.keys(positionAttributes)}
                  getOptionLabel={(option) => {
                    if (typeof option === 'object' && option.inputValue) {
                      return option.inputValue;
                    }
                    return positionAttributes[option]?.name || option;
                  }}
                  value={
                    attributes.positionItems?.split(',') || [
                      'fixTime',
                      'address',
                      'speed',
                      'totalDistance',
                    ]
                  }
                  onChange={(_, newValue) => {
                    setAttributes({
                      ...attributes,
                      positionItems: newValue
                        .map((x) => (typeof x === 'string' ? x : x.inputValue))
                        .join(','),
                    });
                  }}
                  filterOptions={(options, params) => {
                    const filtered = filter(options, params);
                    if (params.inputValue && !options.includes(params.inputValue)) {
                      filtered.push({
                        inputValue: params.inputValue,
                        name: `${t('sharedAdd')} "${params.inputValue}"`,
                      });
                    }
                    return filtered;
                  }}
                  renderOption={(props, option) => (
                    <li {...props}>
                      {option.name ? option.name : positionAttributes[option]?.name || option}
                    </li>
                  )}
                  renderInput={(params) => (
                    <TextField {...params} label={t('attributePopupInfo')} />
                  )}
                />
                <FormControl>
                  <InputLabel>{t('mapLiveRoutes')}</InputLabel>
                  <Select
                    label={t('mapLiveRoutes')}
                    value={attributes.mapLiveRoutes || 'none'}
                    onChange={(e) =>
                      setAttributes({ ...attributes, mapLiveRoutes: e.target.value })
                    }
                  >
                    <MenuItem value="none">{t('sharedDisabled')}</MenuItem>
                    <MenuItem value="selected">{t('deviceSelected')}</MenuItem>
                    <MenuItem value="all">{t('notificationAlways')}</MenuItem>
                  </Select>
                </FormControl>
                <FormControl>
                  <InputLabel>{t('mapDirection')}</InputLabel>
                  <Select
                    label={t('mapDirection')}
                    value={attributes.mapDirection || 'selected'}
                    onChange={(e) => setAttributes({ ...attributes, mapDirection: e.target.value })}
                  >
                    <MenuItem value="none">{t('sharedDisabled')}</MenuItem>
                    <MenuItem value="selected">{t('deviceSelected')}</MenuItem>
                    <MenuItem value="all">{t('notificationAlways')}</MenuItem>
                  </Select>
                </FormControl>
                <FormGroup>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={
                          Object.prototype.hasOwnProperty.call(attributes, 'mapFollow')
                            ? attributes.mapFollow
                            : false
                        }
                        onChange={(e) =>
                          setAttributes({ ...attributes, mapFollow: e.target.checked })
                        }
                      />
                    }
                    label={t('deviceFollow')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={
                          Object.prototype.hasOwnProperty.call(attributes, 'mapCluster')
                            ? attributes.mapCluster
                            : true
                        }
                        onChange={(e) =>
                          setAttributes({ ...attributes, mapCluster: e.target.checked })
                        }
                      />
                    }
                    label={t('mapClustering')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={
                          Object.prototype.hasOwnProperty.call(attributes, 'mapOnSelect')
                            ? attributes.mapOnSelect
                            : true
                        }
                        onChange={(e) =>
                          setAttributes({ ...attributes, mapOnSelect: e.target.checked })
                        }
                      />
                    }
                    label={t('mapOnSelect')}
                  />
                </FormGroup>
              </SectionCard>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('deviceTitle')}</Typography>
                  </>
                }
              >
                <SelectField
                  value={attributes.devicePrimary || 'name'}
                  onChange={(e) => setAttributes({ ...attributes, devicePrimary: e.target.value })}
                  data={deviceFields}
                  titleGetter={(it) => t(it.name)}
                  label={t('devicePrimaryInfo')}
                />
                <SelectField
                  value={attributes.deviceSecondary}
                  onChange={(e) =>
                    setAttributes({ ...attributes, deviceSecondary: e.target.value })
                  }
                  data={deviceFields}
                  titleGetter={(it) => t(it.name)}
                  label={t('deviceSecondaryInfo')}
                />
              </SectionCard>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('sharedSound')}</Typography>
                  </>
                }
              >
                <SelectField
                  multiple
                  value={attributes.soundEvents?.split(',') || []}
                  onChange={(e) =>
                    setAttributes({ ...attributes, soundEvents: e.target.value.join(',') })
                  }
                  endpoint="api/notifications/types"
                  keyGetter={(it) => it.type}
                  titleGetter={(it) => t(prefixString('event', it.type))}
                  label={t('eventsSoundEvents')}
                />
                <SelectField
                  multiple
                  value={attributes.soundAlarms?.split(',') || ['sos']}
                  onChange={(e) =>
                    setAttributes({ ...attributes, soundAlarms: e.target.value.join(',') })
                  }
                  data={alarms}
                  keyGetter={(it) => it.key}
                  label={t('eventsSoundAlarms')}
                />
              </SectionCard>
            </>
          )}
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('userToken')}</Typography>
              </>
            }
          >
            <JalaliDateTimeField
              label={t('userExpirationTime')}
              type="date"
              value={tokenExpiration}
              onChange={(value) => {
                setTokenExpiration(value || dayjs().add(1, 'week').format('YYYY-MM-DD'));
                setToken(null);
              }}
            />
            <FormControl>
              <OutlinedInput
                multiline
                rows={6}
                readOnly
                type="text"
                value={token || ''}
                endAdornment={
                  <InputAdornment position="end">
                    <div className={classes.verticalActions}>
                      <IconButton
                        size="small"
                        edge="end"
                        onClick={generateToken}
                        disabled={!!token}
                      >
                        <CachedIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        edge="end"
                        onClick={() => navigator.clipboard.writeText(token)}
                        disabled={!token}
                      >
                        <ContentCopyIcon fontSize="small" />
                      </IconButton>
                    </div>
                  </InputAdornment>
                }
              />
            </FormControl>
          </SectionCard>
          {!readonly && (
            <>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('sharedInfoTitle')}</Typography>
                  </>
                }
              >
                <TextField value={versionApp} label={t('settingsAppVersion')} disabled />
                <TextField
                  value={versionServer || '-'}
                  label={t('settingsServerVersion')}
                  disabled
                />
                <TextField
                  value={socket ? t('deviceStatusOnline') : t('deviceStatusOffline')}
                  label={t('settingsConnection')}
                  disabled
                />
                <Button variant="outlined" color="primary" onClick={() => navigate('/emulator')}>
                  {t('sharedEmulator')}
                </Button>
                {admin && (
                  <Button variant="outlined" color="error" onClick={handleReboot}>
                    {t('serverReboot')}
                  </Button>
                )}
              </SectionCard>
              <div className={classes.buttons}>
                <Button
                  type="button"
                  color="primary"
                  variant="outlined"
                  onClick={() => navigate(-1)}
                >
                  {t('sharedCancel')}
                </Button>
                <Button type="button" color="primary" variant="contained" onClick={handleSave}>
                  {t('sharedSave')}
                </Button>
              </div>
            </>
          )}
        </CardsGrid>
      </Container>
    </PageLayout>
  );
};

export default PreferencesPage;
