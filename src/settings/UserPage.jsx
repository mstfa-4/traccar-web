import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Switch,
  FormGroup,
  TextField,
  Button,
  InputAdornment,
  IconButton,
  OutlinedInput,
  Dialog,
  DialogContent,
  DialogActions,
} from '@mui/material';
import SectionCard from './components/SectionCard';
import DeleteForeverIcon from '@mui/icons-material/DeleteForever';
import CachedIcon from '@mui/icons-material/Cached';
import CloseIcon from '@mui/icons-material/Close';
import { useDispatch, useSelector } from 'react-redux';
import EditItemView from './components/EditItemView';
import EditAttributesCard from './components/EditAttributesCard';
import { useTranslation } from '../common/components/LocalizationProvider';
import useUserAttributes from '../common/attributes/useUserAttributes';
import { sessionActions } from '../store';
import SelectField from '../common/components/SelectField';
import PasswordField from '../common/components/PasswordField';
import PaletteSwitcher from '../common/components/PaletteSwitcher';
import JalaliDateTimeField from '../common/components/JalaliDateTimeField';
import { getThemeSettings } from '../common/theme/palettes';
import TotpQrCodeButton from '../common/components/TotpQrCodeButton';
import SettingsMenu from './components/SettingsMenu';
import useCommonUserAttributes from '../common/attributes/useCommonUserAttributes';
import { useAdministrator, useRestriction, useManager } from '../common/util/permissions';
import { useCatch } from '../reactHelper';
import useMapStyles from '../map/core/useMapStyles';
import { map } from '../map/core/MapView';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { REPORT_TYPES, setReportEnabled } from '../common/util/reportPermissions';
import { UI_PERMISSION_ACTIONS, UI_PERMISSION_PAGES, UI_PERMISSION_SECTIONS, isUiSuperUser } from '../common/util/uiPermissions';

const UserPage = () => {
  const { classes } = useSettingsStyles();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();

  const admin = useAdministrator();
  const manager = useManager();
  const fixedEmail = useRestriction('fixedEmail');

  const currentUser = useSelector((state) => state.session.user);
  const isMasterAdmin = isUiSuperUser(currentUser);
  const server = useSelector((state) => state.session.server);
  const registrationEnabled = useSelector((state) => state.session.server.registration);
  const openIdForced = useSelector((state) => state.session.server.openIdForce);
  const totpEnable = useSelector((state) => state.session.server.attributes?.totpEnable);
  const totpForce = useSelector((state) => state.session.server.attributes?.totpForce);

  const mapStyles = useMapStyles();
  const commonUserAttributes = useCommonUserAttributes(t);
  const userAttributes = useUserAttributes(t);

  const { id } = useParams();
  const [item, setItem] = useState(id === currentUser.id.toString() ? currentUser : null);

  const [deleteEmail, setDeleteEmail] = useState();
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [revokeDialogOpen, setRevokeDialogOpen] = useState(false);
  const [revokeToken, setRevokeToken] = useState('');

  const paletteLabel = getThemeSettings(item?.attributes).label;

  const handleDelete = useCatch(async () => {
    if (deleteEmail === currentUser.email) {
      setDeleteFailed(false);
      await fetchOrThrow(`api/users/${currentUser.id}`, { method: 'DELETE' });
      navigate('/login');
      dispatch(sessionActions.updateUser(null));
    } else {
      setDeleteFailed(true);
    }
  });

  const handleGenerateTotp = useCatch(async () => {
    const response = await fetchOrThrow('api/users/totp', { method: 'POST' });
    setItem({ ...item, totpKey: await response.text() });
  });

  const closeRevokeDialog = () => {
    setRevokeDialogOpen(false);
    setRevokeToken('');
  };

  const handleRevokeToken = useCatch(async () => {
    await fetchOrThrow('api/session/token/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: revokeToken }).toString(),
    });
    closeRevokeDialog();
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const attribute = searchParams.get('attribute');

  useEffect(() => {
    if (item && attribute) {
      // attribute از آدرس (پس از کلیک روی سبک نقشه‌ی ناموجود) فقط یک بار
      // باید اعمال شود و در هر حالت از آدرس حذف گردد؛ قبلاً اگر ویژگی از قبل
      // وجود داشت پارامتر در آدرس باقی می‌ماند و شرط هر رندر دوباره اجرا می‌شد.
      if (!Object.prototype.hasOwnProperty.call(item.attributes || {}, attribute)) {
        setItem({ ...item, attributes: { ...(item.attributes || {}), [attribute]: '' } });
      }
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('attribute');
      setSearchParams(newParams, { replace: true });
    }
  }, [item, searchParams, setSearchParams, attribute]);

  const onItemSaved = (result) => {
    if (result.id === currentUser.id) {
      dispatch(sessionActions.updateUser(result));
    }
  };

  const validate = () =>
    item &&
    item.name &&
    item.email &&
    (item.id || item.password || openIdForced) &&
    (admin || !totpForce || item.totpKey);

  const setUiPermission = (category, key, allowed) => {
    setItem((previous) => ({
      ...previous,
      attributes: {
        ...(previous.attributes || {}),
        uiPermissions: {
          ...(previous.attributes?.uiPermissions || {}),
          [category]: {
            ...(previous.attributes?.uiPermissions?.[category] || {}),
            [key]: allowed,
          },
        },
      },
    }));
  };

  return (
    <EditItemView
      endpoint="users"
      item={item}
      setItem={setItem}
      defaultItem={admin ? { deviceLimit: -1 } : {}}
      validate={validate}
      onItemSaved={onItemSaved}
      menu={<SettingsMenu />}
      breadcrumbs={['settingsTitle', 'settingsUser']}
    >
      {item && (
        <>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedRequired')}</Typography>
              </>
            }
          >
            <TextField
              value={item.name || ''}
              onChange={(e) => setItem({ ...item, name: e.target.value })}
              label={t('sharedName')}
            />
            <TextField
              value={item.email || ''}
              onChange={(e) => setItem({ ...item, email: e.target.value })}
              label={t('userEmail')}
              disabled={fixedEmail && item.id === currentUser.id}
            />
            {!openIdForced && (
              <PasswordField
                onChange={(e) => setItem({ ...item, password: e.target.value })}
                label={t('userPassword')}
              />
            )}
            {totpEnable && (
              <FormControl>
                <InputLabel>{t('loginTotpKey')}</InputLabel>
                <OutlinedInput
                  readOnly
                  label={t('loginTotpKey')}
                  value={item.totpKey || ''}
                  endAdornment={
                    <InputAdornment position="end">
                      <TotpQrCodeButton email={item.email} totpKey={item.totpKey} />
                      <IconButton size="small" edge="end" onClick={handleGenerateTotp}>
                        <CachedIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        edge="end"
                        onClick={() => setItem({ ...item, totpKey: null })}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  }
                />
              </FormControl>
            )}
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedPreferences')}</Typography>
              </>
            }
          >
            <FormControl>
              <InputLabel>{t('settingsAppearance')}</InputLabel>
              <OutlinedInput
                label={t('settingsAppearance')}
                value={paletteLabel || ''}
                readOnly
                endAdornment={
                  <InputAdornment position="end">
                    <PaletteSwitcher user={item} onSaved={setItem} />
                  </InputAdornment>
                }
              />
            </FormControl>
            <TextField
              value={item.phone || ''}
              onChange={(e) => setItem({ ...item, phone: e.target.value })}
              label={t('sharedPhone')}
            />
            <FormControl>
              <InputLabel>{t('mapDefault')}</InputLabel>
              <Select
                label={t('mapDefault')}
                value={item.map || 'openFreeMap'}
                onChange={(e) => setItem({ ...item, map: e.target.value })}
              >
                {mapStyles
                  .filter((style) => style.available)
                  .map((style) => (
                    <MenuItem key={style.id} value={style.id}>
                      <Typography component="span">{style.title}</Typography>
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('settingsCoordinateFormat')}</InputLabel>
              <Select
                label={t('settingsCoordinateFormat')}
                value={item.coordinateFormat || 'dd'}
                onChange={(e) => setItem({ ...item, coordinateFormat: e.target.value })}
              >
                <MenuItem value="dd">{t('sharedDecimalDegrees')}</MenuItem>
                <MenuItem value="ddm">{t('sharedDegreesDecimalMinutes')}</MenuItem>
                <MenuItem value="dms">{t('sharedDegreesMinutesSeconds')}</MenuItem>
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('settingsSpeedUnit')}</InputLabel>
              <Select
                label={t('settingsSpeedUnit')}
                value={(item.attributes && item.attributes.speedUnit) || 'kn'}
                onChange={(e) =>
                  setItem({
                    ...item,
                    attributes: { ...item.attributes, speedUnit: e.target.value },
                  })
                }
              >
                <MenuItem value="kn">{t('sharedKn')}</MenuItem>
                <MenuItem value="kmh">{t('sharedKmh')}</MenuItem>
                <MenuItem value="mph">{t('sharedMph')}</MenuItem>
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('settingsDistanceUnit')}</InputLabel>
              <Select
                label={t('settingsDistanceUnit')}
                value={(item.attributes && item.attributes.distanceUnit) || 'km'}
                onChange={(e) =>
                  setItem({
                    ...item,
                    attributes: { ...item.attributes, distanceUnit: e.target.value },
                  })
                }
              >
                <MenuItem value="km">{t('sharedKm')}</MenuItem>
                <MenuItem value="mi">{t('sharedMi')}</MenuItem>
                <MenuItem value="nmi">{t('sharedNmi')}</MenuItem>
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('settingsAltitudeUnit')}</InputLabel>
              <Select
                label={t('settingsAltitudeUnit')}
                value={(item.attributes && item.attributes.altitudeUnit) || 'm'}
                onChange={(e) =>
                  setItem({
                    ...item,
                    attributes: { ...item.attributes, altitudeUnit: e.target.value },
                  })
                }
              >
                <MenuItem value="m">{t('sharedMeters')}</MenuItem>
                <MenuItem value="ft">{t('sharedFeet')}</MenuItem>
              </Select>
            </FormControl>
            <FormControl>
              <InputLabel>{t('settingsVolumeUnit')}</InputLabel>
              <Select
                label={t('settingsVolumeUnit')}
                value={(item.attributes && item.attributes.volumeUnit) || 'ltr'}
                onChange={(e) =>
                  setItem({
                    ...item,
                    attributes: { ...item.attributes, volumeUnit: e.target.value },
                  })
                }
              >
                <MenuItem value="ltr">{t('sharedLiter')}</MenuItem>
                <MenuItem value="usGal">{t('sharedUsGallon')}</MenuItem>
                <MenuItem value="impGal">{t('sharedImpGallon')}</MenuItem>
              </Select>
            </FormControl>
            <SelectField
              value={item.attributes && item.attributes.timezone}
              onChange={(e) =>
                setItem({ ...item, attributes: { ...item.attributes, timezone: e.target.value } })
              }
              endpoint="api/server/timezones"
              keyGetter={(it) => it}
              titleGetter={(it) => it}
              label={t('sharedTimezone')}
            />
            <TextField
              value={item.poiLayer || ''}
              onChange={(e) => setItem({ ...item, poiLayer: e.target.value })}
              label={t('mapPoiLayer')}
            />
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedLocation')}</Typography>
              </>
            }
          >
            <TextField
              type="number"
              value={item.latitude || 0}
              onChange={(e) => setItem({ ...item, latitude: Number(e.target.value) })}
              label={t('positionLatitude')}
            />
            <TextField
              type="number"
              value={item.longitude || 0}
              onChange={(e) => setItem({ ...item, longitude: Number(e.target.value) })}
              label={t('positionLongitude')}
            />
            <TextField
              type="number"
              value={item.zoom || 0}
              onChange={(e) => setItem({ ...item, zoom: Number(e.target.value) })}
              label={t('serverZoom')}
            />
            <Button
              variant="outlined"
              color="primary"
              onClick={() => {
                const { lng, lat } = map.getCenter();
                setItem({
                  ...item,
                  latitude: Number(lat.toFixed(6)),
                  longitude: Number(lng.toFixed(6)),
                  zoom: Number(map.getZoom().toFixed(1)),
                });
              }}
            >
              {t('mapCurrentLocation')}
            </Button>
          </SectionCard>
          <SectionCard
            title={
              <>
                <Typography variant="subtitle1">{t('sharedPermissions')}</Typography>
              </>
            }
          >
            <JalaliDateTimeField
              label={t('userExpirationTime')}
              type="date"
              value={item.expirationTime || '2099-01-01'}
              onChange={(value) => {
                if (value) {
                  setItem({ ...item, expirationTime: value });
                }
              }}
              disabled={!manager}
            />
            <TextField
              type="number"
              value={item.deviceLimit || 0}
              onChange={(e) => setItem({ ...item, deviceLimit: Number(e.target.value) })}
              label={t('userDeviceLimit')}
              disabled={!admin}
            />
            <TextField
              type="number"
              value={item.userLimit || 0}
              onChange={(e) => setItem({ ...item, userLimit: Number(e.target.value) })}
              label={t('userUserLimit')}
              disabled={!admin}
            />
            <Button variant="outlined" color="primary" onClick={() => setRevokeDialogOpen(true)}>
              {t('userRevokeToken')}
            </Button>
            <FormGroup>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.disabled}
                    onChange={(e) => setItem({ ...item, disabled: e.target.checked })}
                  />
                }
                label={t('sharedDisabled')}
                disabled={!manager}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={!!item.blocked}
                    onChange={(e) => setItem({ ...item, blocked: e.target.checked })}
                  />
                }
                label={t('sharedBlocked')}
                disabled={!admin}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.administrator}
                    onChange={(e) => setItem({ ...item, administrator: e.target.checked })}
                  />
                }
                label={t('userAdmin')}
                disabled={!admin}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.readonly}
                    onChange={(e) => setItem({ ...item, readonly: e.target.checked })}
                  />
                }
                label={t('serverReadonly')}
                disabled={!manager}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.deviceReadonly}
                    onChange={(e) => setItem({ ...item, deviceReadonly: e.target.checked })}
                  />
                }
                label={t('userDeviceReadonly')}
                disabled={!manager}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.limitCommands}
                    onChange={(e) => setItem({ ...item, limitCommands: e.target.checked })}
                  />
                }
                label={t('userLimitCommands')}
                disabled={!manager}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.disableReports}
                    onChange={(e) => setItem({ ...item, disableReports: e.target.checked })}
                  />
                }
                label={t('userDisableReports')}
                disabled={!manager}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={item.fixedEmail}
                    onChange={(e) => setItem({ ...item, fixedEmail: e.target.checked })}
                  />
                }
                label={t('userFixedEmail')}
                disabled={!manager}
              />
            </FormGroup>
          </SectionCard>
          {manager && (
            <SectionCard
              title={
                <>
                  <Typography variant="subtitle1">{t('userReportPermissions')}</Typography>
                </>
              }
            >
              {REPORT_TYPES.map((report) => (
                <FormControlLabel
                  key={report.key}
                  control={
                    <Switch
                      checked={!(item.attributes?.disabledReports || []).includes(report.key)}
                      onChange={(e) =>
                        setItem(setReportEnabled(item, report.key, e.target.checked))
                      }
                    />
                  }
                  label={t(report.title)}
                  disabled={!admin && item.id === currentUser.id}
                />
              ))}
            </SectionCard>
          )}
          {isMasterAdmin && (
            <>
              <SectionCard
                title={<Typography variant="subtitle1">سطح دسترسی صفحه‌ها و بخش‌ها</Typography>}
              >
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  این تنظیمات برای تمام کاربران، از جمله مدیران دیگر، اعمال می‌شود. گزینه‌های فعال به‌صورت پیش‌فرض مجاز هستند.
                </Typography>
                <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: 2 }}>
                  {UI_PERMISSION_PAGES.map((permission) => (
                    <FormControlLabel
                      key={permission.key}
                      control={(
                        <Switch
                          checked={item.attributes?.uiPermissions?.pages?.[permission.key] !== false}
                          onChange={(event) => setUiPermission('pages', permission.key, event.target.checked)}
                        />
                      )}
                      label={permission.label}
                    />
                  ))}
                </FormGroup>
              </SectionCard>
              <SectionCard
                title={<Typography variant="subtitle1">سطح دسترسی دکمه‌ها و عملیات</Typography>}
              >
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  دسترسی ایجاد، ویرایش و حذف در API نیز بررسی می‌شود؛ سایر گزینه‌ها مربوط به نمایش و عملکرد اجزای رابط کاربری هستند.
                </Typography>
                <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: 2 }}>
                  {UI_PERMISSION_ACTIONS.map((permission) => (
                    <FormControlLabel
                      key={permission.key}
                      control={(
                        <Switch
                          checked={item.attributes?.uiPermissions?.actions?.[permission.key] !== false}
                          onChange={(event) => setUiPermission('actions', permission.key, event.target.checked)}
                        />
                      )}
                      label={permission.label}
                    />
                  ))}
                </FormGroup>
              </SectionCard>
              <SectionCard
                title={<Typography variant="subtitle1">سطح دسترسی اجزای داخلی صفحه‌ها</Typography>}
              >
                <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: 2 }}>
                  {UI_PERMISSION_SECTIONS.map((permission) => (
                    <FormControlLabel
                      key={permission.key}
                      control={(
                        <Switch
                          checked={item.attributes?.uiPermissions?.sections?.[permission.key] !== false}
                          onChange={(event) => setUiPermission('sections', permission.key, event.target.checked)}
                        />
                      )}
                      label={permission.label}
                    />
                  ))}
                </FormGroup>
              </SectionCard>
            </>
          )}
          <EditAttributesCard
            attribute={attribute}
            attributes={item.attributes}
            setAttributes={(attributes) => setItem({ ...item, attributes })}
            definitions={{ ...commonUserAttributes, ...userAttributes }}
            focusAttribute={attribute}
          />
          {registrationEnabled && item.id === currentUser.id && !manager && (
            <SectionCard
              title={
                <>
                  <Typography variant="subtitle1" color="error">
                    {t('userDeleteAccount')}
                  </Typography>
                </>
              }
            >
              <TextField
                value={deleteEmail}
                onChange={(e) => setDeleteEmail(e.target.value)}
                label={t('userEmail')}
                error={deleteFailed}
              />
              <Button
                variant="outlined"
                color="error"
                onClick={handleDelete}
                startIcon={<DeleteForeverIcon />}
              >
                {t('userDeleteAccount')}
              </Button>
            </SectionCard>
          )}
        </>
      )}
      <Dialog open={revokeDialogOpen} onClose={closeRevokeDialog} fullWidth maxWidth="xs">
        <DialogContent className={classes.details}>
          <TextField
            value={revokeToken}
            onChange={(e) => setRevokeToken(e.target.value)}
            label={t('userToken')}
            autoFocus
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeRevokeDialog}>{t('sharedCancel')}</Button>
          <Button onClick={handleRevokeToken} disabled={!revokeToken} variant="contained">
            {t('userRevokeToken')}
          </Button>
        </DialogActions>
      </Dialog>
    </EditItemView>
  );
};

export default UserPage;
