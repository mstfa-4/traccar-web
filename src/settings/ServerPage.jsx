import { useState } from 'react';
import TextField from '@mui/material/TextField';
import {
  Typography,
  Button,
  FormControl,
  Container,
  Checkbox,
  FormControlLabel,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  List,
  ListItem,
  ListItemText,
  IconButton,
  Stack,
  Box,
  Alert,
} from '@mui/material';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import LoadingScreenCard from './components/LoadingScreenCard';
import LoginSettingsCard from './components/LoginSettingsCard';
import AiSettingsCard from './components/AiSettingsCard';
import ServerDeployCard from './components/ServerDeployCard';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import FileInput from '../common/components/FileInput';
import RemoveDialog from '../common/components/RemoveDialog';
import { sessionActions } from '../store';
import EditAttributesCard from './components/EditAttributesCard';
import { useTranslation } from '../common/components/LocalizationProvider';
import SelectField from '../common/components/SelectField';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import useCommonDeviceAttributes from '../common/attributes/useCommonDeviceAttributes';
import useCommonUserAttributes from '../common/attributes/useCommonUserAttributes';
import { useAsyncTask, useCatch } from '../reactHelper';
import useServerAttributes from '../common/attributes/useServerAttributes';
import useMapStyles from '../map/core/useMapStyles';
import { map } from '../map/core/MapView';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useUiPermission, isPrimaryAdministrator } from '../common/util/uiPermissions';

const ServerPage = () => {
  const { classes } = useSettingsStyles();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();
  const canEditServer = useUiPermission('settings.serverEdit', 'actions');
  /*
   * کارت «به‌روزرسانی سرور» (requirement #1) فقط برای مدیر اصلی (user id 1)
   * رندر می‌شود؛ سرور هم همه endpointهای deploy را به همین کاربر محدود می‌کند.
   */
  const primaryAdmin = useSelector((state) => isPrimaryAdministrator(state.session.user));

  const mapStyles = useMapStyles();
  const commonUserAttributes = useCommonUserAttributes(t);
  const commonDeviceAttributes = useCommonDeviceAttributes(t);
  const serverAttributes = useServerAttributes(t);

  const original = useSelector((state) => state.session.server);
  const [item, setItem] = useState({ ...original });

  const [files, setFiles] = useState([]);
  const [removedFile, setRemovedFile] = useState(null);
  /*
   * برای پیش‌نمایش فاوآیکن، هر بارگذاری موفق یک نسخه‌ی جدید می‌سازد تا تصویر
   * کش‌شده‌ی مرورگر به‌روز شود.
   */
  const [faviconVersion, setFaviconVersion] = useState(0);
  const [faviconUploaded, setFaviconUploaded] = useState(null);

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/server/file', { signal });
    setFiles(await response.json());
  }, []);

  const handleFileChange = useCatch(async (newFile) => {
    if (!canEditServer) return;
    if (newFile) {
      await fetchOrThrow(`api/server/file/${encodeURIComponent(newFile.name)}`, {
        method: 'POST',
        body: newFile,
      });
      setFiles((previous) => [...new Set([...previous, newFile.name])].sort());
      if (/\.(ico|png)$/i.test(newFile.name)) {
        setItem((previous) => ({
          ...previous,
          attributes: { ...previous.attributes, 'ui.favicon': newFile.name },
        }));
      }
    }
  });

  /*
   * بارگذاری مستقیم فایل فاوآیکن در کارت «آیکن سربرگ مرورگر» (درخواست ۱):
   * فایل ICO/PNG از کامپیوتر کاربر انتخاب، در فضای ذخیره‌سازی سرور
   * (پوشه override) ذخیره و بلافاصله به‌عنوان فاوآیکن انتخاب می‌شود. اعمال
   * نهایی با ذخیره‌ی تنظیمات سرور انجام می‌شود.
   */
  const handleFaviconUpload = useCatch(async (newFile) => {
    if (!canEditServer || !newFile) return;
    if (!/\.(ico|png)$/i.test(newFile.name)) {
      throw new Error('فرمت فایل فاوآیکن باید ICO یا PNG باشد.');
    }
    // نام فایل باید با قواعد اعتبارسنجی سرور (ServerResource) هم‌خوانی داشته
    // باشد؛ در غیر این صورت ذخیره‌ی تنظیمات با خطا رد می‌شود.
    if (!/^[\p{L}\p{N} _.-]+$/iu.test(newFile.name.slice(0, newFile.name.lastIndexOf('.')))) {
      throw new Error('نام فایل فقط می‌تواند شامل حروف، رقم، فاصله، نقطه و خط تیره باشد.');
    }
    await fetchOrThrow(`api/server/file/${encodeURIComponent(newFile.name)}`, {
      method: 'POST',
      body: newFile,
    });
    setFiles((previous) => [...new Set([...previous, newFile.name])].sort());
    setItem((previous) => ({
      ...previous,
      attributes: { ...previous.attributes, 'ui.favicon': newFile.name },
    }));
    setFaviconUploaded(newFile.name);
    setFaviconVersion(Date.now());
  });

  const handleSave = useCatch(async () => {
    if (!canEditServer) return;
    const response = await fetchOrThrow('api/server', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });
    dispatch(sessionActions.updateServer(await response.json()));
    navigate(-1);
  });

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsServer']}>
      {/*
       * عرض کامل و چیدمان شبکه‌ای کارت‌ها (requirement #2) + کارت تنظیمات
       * صفحه بارگذاری ورود (requirement #4 و #5).
       */}
      <Container maxWidth="lg" className={classes.container}>
        <CardsGrid>
          {item && (
            <>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('sharedPreferences')}</Typography>
                  </>
                }
              >
                <TextField
                  value={item.mapUrl || ''}
                  onChange={(event) => setItem({ ...item, mapUrl: event.target.value })}
                  label={t('mapCustomLabel')}
                />
                <TextField
                  value={item.overlayUrl || ''}
                  onChange={(event) => setItem({ ...item, overlayUrl: event.target.value })}
                  label={t('mapOverlayCustom')}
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
                    onChange={(event) => setItem({ ...item, coordinateFormat: event.target.value })}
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
                    value={item.attributes?.speedUnit || 'kn'}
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
                    value={item.attributes?.distanceUnit || 'km'}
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
                    value={item.attributes?.altitudeUnit || 'm'}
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
                    value={item.attributes?.volumeUnit || 'ltr'}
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
                  value={item.attributes?.timezone}
                  onChange={(e) =>
                    setItem({
                      ...item,
                      attributes: { ...item.attributes, timezone: e.target.value },
                    })
                  }
                  endpoint="api/server/timezones"
                  keyGetter={(it) => it}
                  titleGetter={(it) => it}
                  label={t('sharedTimezone')}
                />
                <TextField
                  value={item.poiLayer || ''}
                  onChange={(event) => setItem({ ...item, poiLayer: event.target.value })}
                  label={t('mapPoiLayer')}
                />
                <TextField
                  value={item.announcement || ''}
                  onChange={(event) => setItem({ ...item, announcement: event.target.value })}
                  label={t('serverAnnouncement')}
                />
                <FormGroup>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.forceSettings}
                        onChange={(event) =>
                          setItem({ ...item, forceSettings: event.target.checked })
                        }
                      />
                    }
                    label={t('serverForceSettings')}
                  />
                </FormGroup>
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
                  onChange={(event) => setItem({ ...item, latitude: Number(event.target.value) })}
                  label={t('positionLatitude')}
                />
                <TextField
                  type="number"
                  value={item.longitude || 0}
                  onChange={(event) => setItem({ ...item, longitude: Number(event.target.value) })}
                  label={t('positionLongitude')}
                />
                <TextField
                  type="number"
                  value={item.zoom || 0}
                  onChange={(event) => setItem({ ...item, zoom: Number(event.target.value) })}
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
                <FormGroup>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.registration}
                        onChange={(event) =>
                          setItem({ ...item, registration: event.target.checked })
                        }
                      />
                    }
                    label={t('serverRegistration')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.readonly}
                        onChange={(event) => setItem({ ...item, readonly: event.target.checked })}
                      />
                    }
                    label={t('serverReadonly')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.deviceReadonly}
                        onChange={(event) =>
                          setItem({ ...item, deviceReadonly: event.target.checked })
                        }
                      />
                    }
                    label={t('userDeviceReadonly')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.limitCommands}
                        onChange={(event) =>
                          setItem({ ...item, limitCommands: event.target.checked })
                        }
                      />
                    }
                    label={t('userLimitCommands')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.disableReports}
                        onChange={(event) =>
                          setItem({ ...item, disableReports: event.target.checked })
                        }
                      />
                    }
                    label={t('userDisableReports')}
                  />
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={item.fixedEmail}
                        onChange={(e) => setItem({ ...item, fixedEmail: e.target.checked })}
                      />
                    }
                    label={t('userFixedEmail')}
                  />
                </FormGroup>
              </SectionCard>
              <SectionCard
                title={
                  <>
                    <Typography variant="subtitle1">{t('sharedFile')}</Typography>
                  </>
                }
              >
                <FileInput
                  placeholder={t('sharedSelectFile')}
                  value={null}
                  onChange={handleFileChange}
                  disabled={!canEditServer}
                  slotProps={{ htmlInput: { accept: '.ico,.png,image/png,image/x-icon' } }}
                />
                <List disablePadding>
                  {files.map((file) => (
                    <ListItem
                      key={file}
                      disableGutters
                      secondaryAction={
                        <IconButton onClick={() => setRemovedFile(file)} disabled={!canEditServer}>
                          <DeleteIcon />
                        </IconButton>
                      }
                    >
                      <ListItemText primary={file} />
                    </ListItem>
                  ))}
                </List>
                <RemoveDialog
                  open={Boolean(removedFile) && canEditServer}
                  endpoint="server/file"
                  itemId={encodeURIComponent(removedFile || '')}
                  onResult={(removed) => {
                    if (removed) {
                      setFiles((previous) => previous.filter((file) => file !== removedFile));
                      if (item.attributes?.['ui.favicon'] === removedFile) {
                        setItem((previous) => ({
                          ...previous,
                          attributes: { ...previous.attributes, 'ui.favicon': '' },
                        }));
                      }
                    }
                    setRemovedFile(null);
                  }}
                />
              </SectionCard>
              <SectionCard title="آیکن سربرگ مرورگر">
                {/*
                 * انتخاب مستقیم فایل از کامپیوتر + پیش‌نمایش زنده (درخواست ۱).
                 * فایل ابتدا در فضای ذخیره‌سازی سرور بارگذاری و بلافاصله به‌عنوان
                 * فاوآیکن انتخاب می‌شود؛ با ذخیره‌ی تنظیمات در تب مرورگر همه‌ی
                 * کاربران اعمال می‌شود.
                 */}
                <Stack
                  direction="row"
                  spacing={2}
                  alignItems="center"
                  sx={{
                    p: 1.25,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'action.hover',
                  }}
                >
                  <Box
                    component="img"
                    alt="favicon preview"
                    src={
                      item.attributes?.['ui.favicon']
                        ? `api/server/file/${encodeURIComponent(item.attributes['ui.favicon'])}?v=${faviconVersion}`
                        : '/favicon.ico'
                    }
                    sx={{
                      width: 32,
                      height: 32,
                      objectFit: 'contain',
                      borderRadius: 1,
                      bgcolor: 'background.paper',
                      p: 0.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      flex: '0 0 auto',
                    }}
                  />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" fontWeight={800} noWrap>
                      {item.attributes?.['ui.favicon'] || 'favicon.ico (پیش‌فرض سیستم)'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {item.attributes?.['ui.favicon']
                        ? 'این فایل روی سرور ذخیره شده و پس از ذخیره‌ی تنظیمات به‌عنوان آیکن تب مرورگر استفاده می‌شود.'
                        : 'در حال حاضر آیکن پیش‌فرض استفاده می‌شود؛ با انتخاب فایل جدید جایگزین می‌شود.'}
                    </Typography>
                  </Box>
                </Stack>
                <FileInput
                  placeholder="انتخاب فایل ICO یا PNG از کامپیوتر"
                  value={null}
                  onChange={handleFaviconUpload}
                  disabled={!canEditServer}
                  slotProps={{ htmlInput: { accept: '.ico,.png,image/png,image/x-icon' } }}
                />
                {faviconUploaded && (
                  <Alert
                    severity="success"
                    icon={<CheckCircleIcon fontSize="inherit" />}
                    onClose={() => setFaviconUploaded(null)}
                  >
                    {`فایل «${faviconUploaded}» روی سرور ذخیره و انتخاب شد؛ برای اعمال نهایی، تنظیمات را ذخیره کنید.`}
                  </Alert>
                )}
                <FormControl fullWidth disabled={!canEditServer}>
                  <InputLabel id="server-favicon-label">
                    انتخاب favicon از فایل‌های ذخیره‌شده
                  </InputLabel>
                  <Select
                    labelId="server-favicon-label"
                    label="انتخاب favicon از فایل‌های ذخیره‌شده"
                    value={item.attributes?.['ui.favicon'] || ''}
                    onChange={(event) =>
                      setItem({
                        ...item,
                        attributes: { ...item.attributes, 'ui.favicon': event.target.value },
                      })
                    }
                  >
                    <MenuItem value="">استفاده از favicon.ico پیش‌فرض</MenuItem>
                    {files
                      .filter((file) => /\.(ico|png)$/i.test(file))
                      .map((file) => (
                        <MenuItem key={file} value={file}>
                          {file}
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
                  فایل ICO یا PNG را از کامپیوتر خود انتخاب کنید؛ فایل در فضای ذخیره‌سازی سرور ذخیره
                  می‌شود و پس از ذخیره‌ی تنظیمات، در تب مرورگر همه‌ی کاربران نمایش داده می‌شود.
                </Typography>
              </SectionCard>
              <LoadingScreenCard
                attributes={item.attributes}
                setAttributes={(attributes) => setItem({ ...item, attributes })}
              />
              {primaryAdmin && <ServerDeployCard />}
              {/*
                کلیدهای مدیریت‌شده در کارت «صفحه بارگذاری ورود» (loading.*) در
                کارت عمومی ویژگی‌ها به‌صورت خام نمایش داده نمی‌شوند؛ مقادیر آن‌ها
                هنگام ذخیره حفظ می‌شود.
              */}
              {/*
                کارت «تنظیمات login» (requirement #3، #4 و #5): سوییچ نمایش
                سایدبار صفحه ورود و انتخاب پیش‌زمینه فرم ورود و سایدبار برای
                نسخه دسکتاپ و موبایل. کلیدهای login.* نیز در کارت عمومی ویژگی‌ها
                نمایش داده نمی‌شوند و هنگام ذخیره حفظ می‌شوند.
              */}
              <LoginSettingsCard
                attributes={item.attributes}
                setAttributes={(attributes) => setItem({ ...item, attributes })}
              />
              {/*
                کارت «هوش مصنوعی گزارش عملکرد»: مدل زبانی، آدرس سرویس و
                استراتژی تخمین؛ مقادیر در ویژگی‌های report.performance.ai.*
                سرور ذخیره می‌شوند و بلافاصله بدون ری‌استارت اعمال می‌شوند.
                کلیدهای همین کارت در کارت عمومی ویژگی‌ها نمایش داده نمی‌شوند.
              */}
              <AiSettingsCard
                attributes={item.attributes}
                setAttributes={(attributes) => setItem({ ...item, attributes })}
              />
              <EditAttributesCard
                attributes={Object.fromEntries(
                  Object.entries(item.attributes || {}).filter(
                    ([key]) =>
                      !key.startsWith('loading.') &&
                      !key.startsWith('login.') &&
                      !key.startsWith('report.performance.ai.') &&
                      key !== 'ui.favicon',
                  ),
                )}
                setAttributes={(attributes) =>
                  setItem({
                    ...item,
                    attributes: {
                      ...Object.fromEntries(
                        Object.entries(item.attributes || {}).filter(
                          ([key]) =>
                            key.startsWith('loading.') ||
                            key.startsWith('login.') ||
                            key.startsWith('report.performance.ai.') ||
                            key === 'ui.favicon',
                        ),
                      ),
                      ...attributes,
                    },
                  })
                }
                definitions={{
                  ...commonUserAttributes,
                  ...commonDeviceAttributes,
                  ...serverAttributes,
                }}
              />
            </>
          )}
        </CardsGrid>
        <div className={classes.buttons}>
          <Button type="button" color="primary" variant="outlined" onClick={() => navigate(-1)}>
            {t('sharedCancel')}
          </Button>
          <Button
            type="button"
            color="primary"
            variant="contained"
            onClick={handleSave}
            disabled={!canEditServer}
          >
            {t('sharedSave')}
          </Button>
        </div>
      </Container>
    </PageLayout>
  );
};

export default ServerPage;
