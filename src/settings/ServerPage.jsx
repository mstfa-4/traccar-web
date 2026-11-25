import { useState } from 'react';
import TextField from '@mui/material/TextField';
import {
  Box,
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
import { fetchLoadingInfo, getLoadingDuration, isVideoFile } from '../login/loadingScreen';

const LOADING_PLATFORM_PREFIX = {
  windows: 'loading-windows',
  mobile: 'loading-mobile',
};

const LOADING_MEDIA_ACCEPT = '.gif,.mp4,.webm,.png,.webp,.jpg,.jpeg';

// Maps the selected file to a canonical loading animation name: the platform
// prefix plus an upload timestamp keeps every version cache-bustable and lets
// the backend pick the newest file automatically.
const getLoadingFileName = (platform, file) => {
  const typeMap = {
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
  };
  const dot = file.name.lastIndexOf('.');
  const extension = (
    dot >= 0 ? file.name.slice(dot + 1) : typeMap[file.type] || 'gif'
  ).toLowerCase();
  return `${LOADING_PLATFORM_PREFIX[platform]}-${Date.now()}.${extension}`;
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
  const [loadingInfo, setLoadingInfo] = useState(null);

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/server/file', { signal });
    setFiles(await response.json());
  }, []);

  useAsyncTask(async ({ signal }) => {
    // Public endpoint, also used by the login splash.
    const response = await fetch('api/server/loading', { signal, cache: 'no-cache' });
    if (response.ok) {
      setLoadingInfo(await response.json());
    }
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

  // Uploads a platform loading animation (gif/mp4), then removes older files
  // with the same prefix so the server always resolves the newest animation.
  const uploadLoadingFile = async (platform, file) => {
    const newName = getLoadingFileName(platform, file);
    await fetchOrThrow(`api/server/file/${encodeURIComponent(newName)}`, {
      method: 'POST',
      body: file,
    });
    const prefix = LOADING_PLATFORM_PREFIX[platform];
    const oldFiles = files.filter((name) => name.startsWith(prefix) && name !== newName);
    await Promise.all(
      oldFiles.map((name) =>
        fetchOrThrow(`api/server/file/${encodeURIComponent(name)}`, { method: 'DELETE' }).catch(
          () => {},
        ),
      ),
    );
    setFiles((previous) =>
      [...new Set([...previous.filter((name) => !name.startsWith(prefix)), newName])].sort(),
    );
    setLoadingInfo(await fetchLoadingInfo(true));
  };

  const handleLoadingWindowsChange = useCatch((file) => uploadLoadingFile('windows', file));

  const handleLoadingMobileChange = useCatch((file) => uploadLoadingFile('mobile', file));

  // Duration of the loading animation in milliseconds is stored in the server
  // attributes; the field is edited in seconds. Falls back to the value the
  // server reports (or 4.5 s by default) when the attribute is not set yet.
  const storedLoadingDuration = Number(item.attributes?.loadingDuration);
  const loadingDurationMs =
    Number.isFinite(storedLoadingDuration) && storedLoadingDuration > 0
      ? storedLoadingDuration
      : getLoadingDuration(loadingInfo);
  const loadingDurationSeconds = loadingDurationMs / 1000;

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
      <Container maxWidth="xs" className={classes.container}>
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
                  <Typography variant="subtitle1">{t('serverLoadingScreen')}</Typography>
                </>
              }
            >
              <Typography variant="caption" color="textSecondary">
                {t('loadingScreenHint')}
              </Typography>
              <Box>
                <Typography variant="body2">{t('loadingScreenWindows')}</Typography>
                {loadingInfo?.windows && (
                  <Box
                    sx={{
                      mt: 1,
                      mb: 0.5,
                      borderRadius: 2,
                      overflow: 'hidden',
                      border: '1px solid',
                      borderColor: 'divider',
                      maxHeight: 220,
                    }}
                  >
                    {isVideoFile(loadingInfo.windows.name) ? (
                      <video
                        src={loadingInfo.windows.url}
                        autoPlay
                        muted
                        loop
                        playsInline
                        style={{
                          width: '100%',
                          maxHeight: 220,
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                    ) : (
                      <img
                        src={loadingInfo.windows.url}
                        alt=""
                        style={{
                          width: '100%',
                          maxHeight: 220,
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                    )}
                  </Box>
                )}
                <Typography variant="caption" color="textSecondary" component="div">
                  {loadingInfo?.windows
                    ? `${t('loadingScreenCurrent')}: ${loadingInfo.windows.name}`
                    : t('loadingScreenNone')}
                </Typography>
                <FileInput
                  placeholder={t('sharedSelectFile')}
                  value={null}
                  slotProps={{ htmlInput: { accept: LOADING_MEDIA_ACCEPT } }}
                  onChange={handleLoadingWindowsChange}
                />
              </Box>
              <Box>
                <Typography variant="body2">{t('loadingScreenMobile')}</Typography>
                {loadingInfo?.mobile && (
                  <Box
                    sx={{
                      mt: 1,
                      mb: 0.5,
                      borderRadius: 2,
                      overflow: 'hidden',
                      border: '1px solid',
                      borderColor: 'divider',
                      maxHeight: 220,
                    }}
                  >
                    {isVideoFile(loadingInfo.mobile.name) ? (
                      <video
                        src={loadingInfo.mobile.url}
                        autoPlay
                        muted
                        loop
                        playsInline
                        style={{
                          width: '100%',
                          maxHeight: 220,
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                    ) : (
                      <img
                        src={loadingInfo.mobile.url}
                        alt=""
                        style={{
                          width: '100%',
                          maxHeight: 220,
                          objectFit: 'contain',
                          display: 'block',
                        }}
                      />
                    )}
                  </Box>
                )}
                <Typography variant="caption" color="textSecondary" component="div">
                  {loadingInfo?.mobile
                    ? `${t('loadingScreenCurrent')}: ${loadingInfo.mobile.name}`
                    : t('loadingScreenNone')}
                </Typography>
                <FileInput
                  placeholder={t('sharedSelectFile')}
                  value={null}
                  slotProps={{ htmlInput: { accept: LOADING_MEDIA_ACCEPT } }}
                  onChange={handleLoadingMobileChange}
                />
              </Box>
              <TextField
                type="number"
                label={t('loadingScreenDuration')}
                value={loadingDurationSeconds}
                slotProps={{ htmlInput: { step: 0.5, min: 0.5, max: 60 } }}
                onChange={(event) => {
                  const seconds = Number(event.target.value);
                  setItem({
                    ...item,
                    attributes: {
                      ...item.attributes,
                      loadingDuration:
                        Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 4500,
                    },
                  });
                }}
                helperText={t('loadingScreenDurationHint')}
              />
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
