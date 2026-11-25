import { useEffect, useRef, useState } from 'react';
import TextField from '@mui/material/TextField';
import {
  Typography,
  Button,
  Box,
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
  CircularProgress,
} from '@mui/material';
import SectionCard from './components/SectionCard';
import DeleteIcon from '@mui/icons-material/Delete';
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
import { purgeLoadingCache, resolveLoadingMedia } from '../common/util/loadingMedia';

/*
 * بخش «صفحه بارگذاری ورود» (requirement #4 و #5): مدیر برای هر پلتفرم
 * (نسخه ویندوز و نسخه موبایل) یک فایل GIF یا MP4 انتخاب می‌کند و مدت زمان
 * پخش آن را تنظیم می‌نماید (پیش‌فرض ۴.۵ ثانیه). فایل روی سرور ذخیره و نام آن
 * در ویژگی‌های سرور نگه داشته می‌شود و در مرورگر کش می‌شود تا در دفعات بعد
 * سریع‌تر بارگذاری شود.
 */
const LOADING_ATTRIBUTE_KEYS = {
  windows: 'loading.windows.file',
  mobile: 'loading.mobile.file',
};

const LOADING_DURATION_KEYS = {
  windows: 'loading.windows.duration',
  mobile: 'loading.mobile.duration',
};

const LOADING_NAME_PREFIX = 'loading';

const LOADING_MAX_SIZE = 25 * 1024 * 1024;

const DEFAULT_LOADING_DURATION = 4.5;

/* پیش‌نمایش فایل فعال صفحه بارگذاری (از هر دو سرویس سرور با کش مرورگر) */
const LoadingPreview = ({ name, noneText }) => {
  const [media, setMedia] = useState(null);
  const mediaUrlRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    if (!name) {
      setMedia(null);
      return undefined;
    }
    resolveLoadingMedia(name).then((result) => {
      if (!cancelled) {
        setMedia(result);
        mediaUrlRef.current = result?.url?.startsWith('data:') ? null : result?.url;
      }
    });
    return () => {
      cancelled = true;
      if (mediaUrlRef.current) {
        URL.revokeObjectURL(mediaUrlRef.current);
        mediaUrlRef.current = null;
      }
    };
  }, [name]);

  if (!name) {
    return (
      <Typography variant="caption" color="textSecondary">
        {noneText}
      </Typography>
    );
  }
  if (!media) {
    return <CircularProgress size={22} />;
  }
  return media.kind === 'video' ? (
    <video
      src={media.url}
      controls
      muted
      loop
      style={{
        maxWidth: '100%',
        maxHeight: 160,
        borderRadius: 12,
        border: '1px solid rgba(15, 23, 42, 0.12)',
        display: 'block',
      }}
    />
  ) : (
    <img
      src={media.url}
      alt={name}
      style={{
        maxWidth: '100%',
        maxHeight: 160,
        borderRadius: 12,
        border: '1px solid rgba(15, 23, 42, 0.12)',
        display: 'block',
      }}
    />
  );
};

/* ستون تنظیمات یک پلتفرم (ویندوز یا موبایل) در بخش صفحه بارگذاری */
const LoadingPlatformSection = ({
  platform,
  title,
  fileName,
  duration,
  busy,
  onFileChange,
  onDurationChange,
}) => {
  const t = useTranslation();

  return (
    <Box
      sx={(theme) => ({
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing(1.5),
        padding: theme.spacing(1.5),
        borderRadius: 14,
        border: `1px solid ${theme.palette.glass.hairline}`,
        backgroundColor: 'transparent',
      })}
    >
      <Typography variant="subtitle2">{title}</Typography>
      <LoadingPreview name={fileName} noneText={t('serverLoadingNone')} />
      <FileInput
        placeholder={t('serverLoadingSelect')}
        value={fileName}
        disabled={busy}
        slotProps={{ htmlInput: { accept: '.gif,.mp4,image/gif,video/mp4' } }}
        onChange={(file) => onFileChange(platform, file)}
      />
      <TextField
        type="number"
        label={t('serverLoadingDuration')}
        value={duration}
        disabled={busy}
        slotProps={{
          htmlInput: { min: 0.5, max: 120, step: 0.5 },
        }}
        onChange={(event) => onDurationChange(platform, event.target.value)}
        helperText={t('serverLoadingDurationHint')}
      />
    </Box>
  );
};

const ServerPage = () => {
  const { classes } = useSettingsStyles();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const t = useTranslation();

  const mapStyles = useMapStyles();
  const commonUserAttributes = useCommonUserAttributes(t);
  const commonDeviceAttributes = useCommonDeviceAttributes(t);
  const serverAttributes = useServerAttributes(t);

  const original = useSelector((state) => state.session.server);
  const [item, setItem] = useState({ ...original });

  const [files, setFiles] = useState([]);
  const [removedFile, setRemovedFile] = useState(null);
  const [loadingBusy, setLoadingBusy] = useState(false);

  const getLoadingFileName = (platform) => item.attributes?.[LOADING_ATTRIBUTE_KEYS[platform]];

  const getLoadingDuration = (platform) =>
    item.attributes?.[LOADING_DURATION_KEYS[platform]] ?? DEFAULT_LOADING_DURATION;

  /* بارگذاری فایل روی سرور: ابتدا سرویس اختصاصی، سپس سرویس فایل موجود */
  const uploadLoadingFile = async (name, file) => {
    const endpoints = [
      `api/server/loading/${encodeURIComponent(name)}`,
      `api/server/file/${encodeURIComponent(name)}`,
    ];
    let lastError = null;
    for (const url of endpoints) {
      try {
        await fetchOrThrow(url, { method: 'POST', body: file });
        return;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('upload failed');
  };

  /* حذف فایل از سرور (بهترین تلاش روی هر دو سرویس) */
  const deleteLoadingFile = async (name) => {
    purgeLoadingCache(name);
    for (const base of ['api/server/loading/', 'api/server/file/']) {
      try {
        await fetchOrThrow(`${base}${encodeURIComponent(name)}`, { method: 'DELETE' });
        break;
      } catch {
        // تلاش برای سرویس بعدی
      }
    }
  };

  const handleLoadingFileChange = useCatch(async (platform, file) => {
    const attrKey = LOADING_ATTRIBUTE_KEYS[platform];
    const previousName = item.attributes?.[attrKey];
    if (!file) {
      // پاک کردن فایل فعلی: حذف از سرور و حذف ویژگی
      if (previousName && !previousName.startsWith('data:')) {
        await deleteLoadingFile(previousName);
      }
      setItem({ ...item, attributes: { ...item.attributes, [attrKey]: undefined } });
      return;
    }
    if (!/\.(gif|mp4)$/i.test(file.name)) {
      throw Error(t('serverLoadingInvalidType'));
    }
    if (file.size > LOADING_MAX_SIZE) {
      throw Error(t('serverLoadingTooLarge'));
    }
    setLoadingBusy(true);
    try {
      const extension = file.name.toLowerCase().endsWith('.mp4') ? '.mp4' : '.gif';
      // پسوند زمانی در نام فایل باعث می‌شود کش مرورگر نسخه جدید را بارگذاری کند
      const name = `${LOADING_NAME_PREFIX}-${platform}-${Date.now()}${extension}`;
      await uploadLoadingFile(name, file);
      if (previousName && previousName !== name) {
        purgeLoadingCache(previousName);
      }
      setItem({ ...item, attributes: { ...item.attributes, [attrKey]: name } });
    } finally {
      setLoadingBusy(false);
    }
  });

  const handleLoadingDurationChange = (platform, value) => {
    const attrKey = LOADING_DURATION_KEYS[platform];
    const seconds = Number(value);
    setItem({
      ...item,
      attributes: {
        ...item.attributes,
        [attrKey]: value !== '' && Number.isFinite(seconds) ? seconds : undefined,
      },
    });
  };

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/server/file', { signal });
    setFiles(await response.json());
  }, []);

  const handleFileChange = useCatch(async (newFile) => {
    if (newFile) {
      await fetchOrThrow(`api/server/file/${encodeURIComponent(newFile.name)}`, {
        method: 'POST',
        body: newFile,
      });
      setFiles((previous) => [...new Set([...previous, newFile.name])].sort());
    }
  });

  const handleSave = useCatch(async () => {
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
      <Container maxWidth="lg" className={classes.container}>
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
                  value={item.attributes.speedUnit || 'kn'}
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
                  value={item.attributes.distanceUnit || 'km'}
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
                  value={item.attributes.altitudeUnit || 'm'}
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
                  value={item.attributes.volumeUnit || 'ltr'}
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
                value={item.attributes.timezone}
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
                      onChange={(event) => setItem({ ...item, registration: event.target.checked })}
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
                  <Typography variant="subtitle1">{t('serverLoadingTitle')}</Typography>
                </>
              }
            >
              <LoadingPlatformSection
                platform="windows"
                title={t('serverLoadingWindows')}
                fileName={getLoadingFileName('windows')}
                duration={getLoadingDuration('windows')}
                busy={loadingBusy}
                onFileChange={handleLoadingFileChange}
                onDurationChange={handleLoadingDurationChange}
              />
              <LoadingPlatformSection
                platform="mobile"
                title={t('serverLoadingMobile')}
                fileName={getLoadingFileName('mobile')}
                duration={getLoadingDuration('mobile')}
                busy={loadingBusy}
                onFileChange={handleLoadingFileChange}
                onDurationChange={handleLoadingDurationChange}
              />
              <Typography variant="caption" color="textSecondary" sx={{ gridColumn: '1 / -1' }}>
                {t('serverLoadingHint')}
              </Typography>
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
              />
              <List disablePadding>
                {files.map((file) => (
                  <ListItem
                    key={file}
                    disableGutters
                    secondaryAction={
                      <IconButton onClick={() => setRemovedFile(file)}>
                        <DeleteIcon />
                      </IconButton>
                    }
                  >
                    <ListItemText primary={file} />
                  </ListItem>
                ))}
              </List>
              <RemoveDialog
                open={Boolean(removedFile)}
                endpoint="server/file"
                itemId={encodeURIComponent(removedFile || '')}
                onResult={(removed) => {
                  if (removed)
                    setFiles((previous) => previous.filter((file) => file !== removedFile));
                  setRemovedFile(null);
                }}
              />
            </SectionCard>
            <EditAttributesCard
              attributes={item.attributes}
              setAttributes={(attributes) => setItem({ ...item, attributes })}
              definitions={{
                ...commonUserAttributes,
                ...commonDeviceAttributes,
                ...serverAttributes,
              }}
            />
          </>
        )}
        <div className={classes.buttons}>
          <Button type="button" color="primary" variant="outlined" onClick={() => navigate(-1)}>
            {t('sharedCancel')}
          </Button>
          <Button type="button" color="primary" variant="contained" onClick={handleSave}>
            {t('sharedSave')}
          </Button>
        </div>
      </Container>
    </PageLayout>
  );
};

export default ServerPage;
