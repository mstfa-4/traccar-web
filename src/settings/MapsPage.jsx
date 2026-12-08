import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  Divider,
  FormControlLabel,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import MapIcon from '@mui/icons-material/Map';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import SectionCard from './components/SectionCard';
import useSettingsStyles from './common/useSettingsStyles';
import useMapStyles from '../map/core/useMapStyles';
import { useAdministrator, useRestriction } from '../common/util/permissions';
import { canUiAction, canUiPage, canUiSection } from '../common/util/uiPermissions';
import { sessionActions } from '../store';
import fetchOrThrow from '../common/util/fetchOrThrow';

const DEFAULT_MAP_DRAFT = {
  name: '',
  url: '',
  key: '',
  keyParameter: 'key',
  minZoom: 0,
  maxZoom: 19,
  tileSize: 256,
  attribution: '',
};

const DEFAULT_IRAN_BOUNDS = {
  west: '44',
  south: '25',
  east: '64',
  north: '40',
  minZoom: 0,
  maxZoom: 10,
};

const isRestrictedOfflineTileUrl = (value) => {
  try {
    const sample = String(value).replaceAll('{z}', '1').replaceAll('{x}', '1').replaceAll('{y}', '1');
    const host = new URL(sample).hostname.toLowerCase();
    return host === 'google.com' || host.endsWith('.google.com')
      || host === 'googleapis.com' || host.endsWith('.googleapis.com')
      || host === 'gstatic.com' || host.endsWith('.gstatic.com')
      // OSMF's public standard raster tiles explicitly prohibit bulk/offline downloads.
      || host === 'tile.openstreetmap.org' || host.endsWith('.tile.openstreetmap.org');
  } catch {
    return false;
  }
};

const MapsPage = () => {
  const { classes } = useSettingsStyles();
  const dispatch = useDispatch();
  const user = useSelector((state) => state.session.user);
  const server = useSelector((state) => state.session.server);
  const isAdministrator = useAdministrator();
  const readonly = useRestriction('readonly');
  const isPrimaryUser = Number(user?.id) === 1;
  const canUseCustomMaps = canUiAction(user, 'map.useCustomMaps');
  const canManageMapsSection = canUiSection(user, 'settings.maps');
  const canManageOfflineSection = canUiSection(user, 'settings.offlineMaps');
  const mapStyles = useMapStyles();

  const [mapDraft, setMapDraft] = useState(DEFAULT_MAP_DRAFT);
  const [mapError, setMapError] = useState('');
  const [mapSaving, setMapSaving] = useState(false);
  const [customMaps, setCustomMaps] = useState(user?.attributes?.customMaps || []);

  const [offlineMaps, setOfflineMaps] = useState([]);
  const [offlineSourceId, setOfflineSourceId] = useState('osm');
  const [offlineBounds, setOfflineBounds] = useState(DEFAULT_IRAN_BOUNDS);
  const [offlineLoading, setOfflineLoading] = useState(false);
  const [offlineError, setOfflineError] = useState('');
  const [offlinePermissionConfirmed, setOfflinePermissionConfirmed] = useState(false);

  const [mbtilesName, setMbtilesName] = useState('نقشه آفلاین ایران');
  const [mbtilesFile, setMbtilesFile] = useState(null);
  const [mbtilesLoading, setMbtilesLoading] = useState(false);
  const [mbtilesError, setMbtilesError] = useState('');
  const [mbtilesMaps, setMbtilesMaps] = useState(server?.attributes?.mbtilesMaps || []);

  useEffect(() => {
    setCustomMaps(Array.isArray(user?.attributes?.customMaps) ? user.attributes.customMaps : []);
  }, [user?.id, user?.attributes?.customMaps]);

  useEffect(() => {
    setMbtilesMaps(Array.isArray(server?.attributes?.mbtilesMaps) ? server.attributes.mbtilesMaps : []);
  }, [server?.attributes?.mbtilesMaps]);

  useEffect(() => {
    if (!isAdministrator) return undefined;
    const controller = new AbortController();
    fetchOrThrow('api/maps/offline', { signal: controller.signal })
      .then((response) => response.json())
      .then((items) => setOfflineMaps(Array.isArray(items) ? items : []))
      .catch(() => {});
    return () => controller.abort();
  }, [isAdministrator]);

  useEffect(() => {
    if (!isPrimaryUser) return undefined;
    const controller = new AbortController();
    fetchOrThrow('api/maps/mbtiles', { signal: controller.signal })
      .then((response) => response.json())
      .then((items) => setMbtilesMaps(Array.isArray(items) ? items : []))
      .catch(() => {});
    return () => controller.abort();
  }, [isPrimaryUser]);

  const offlineCandidates = useMemo(() => mapStyles.filter((style) => {
    const tiles = style.style?.sources?.custom?.tiles;
    return style.available && Array.isArray(tiles) && tiles.some((tile) => (
      /^https:\/\//i.test(tile)
      && /\{z\}/.test(tile)
      && /\{x\}/.test(tile)
      && /\{y\}/.test(tile)
      && !isRestrictedOfflineTileUrl(tile)
    ));
  }), [mapStyles]);

  useEffect(() => {
    if (!offlineCandidates.length) return;
    if (!offlineCandidates.some((item) => item.id === offlineSourceId)) {
      setOfflineSourceId(offlineCandidates[0].id);
    }
  }, [offlineCandidates, offlineSourceId]);

  const refreshServer = async () => {
    const response = await fetchOrThrow('api/server');
    const updatedServer = await response.json();
    dispatch(sessionActions.updateServer(updatedServer));
    return updatedServer;
  };

  const persistUserAttributes = async (attributes) => {
    const response = await fetchOrThrow(`api/users/${user.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, attributes }),
    });
    const updatedUser = await response.json();
    dispatch(sessionActions.updateUser(updatedUser));
    return updatedUser;
  };

  const handleAddCustomMap = async () => {
    setMapError('');
    const name = mapDraft.name.trim();
    const url = mapDraft.url.trim();
    if (!name || !url) {
      setMapError('نام نقشه و آدرس وب‌سرویس الزامی است.');
      return;
    }
    const sampleUrl = url.replaceAll('{z}', '1').replaceAll('{x}', '1')
      .replaceAll('{y}', '1').replaceAll('{key}', 'access-key');
    let parsedUrl;
    try {
      parsedUrl = new URL(sampleUrl);
    } catch {
      setMapError('آدرس وب‌سرویس معتبر نیست.');
      return;
    }
    if (!['https:', 'http:'].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
      setMapError('آدرس نقشه باید یک URL کامل HTTP یا HTTPS باشد.');
      return;
    }
    const minZoom = Number(mapDraft.minZoom);
    const maxZoom = Number(mapDraft.maxZoom);
    if (!Number.isInteger(minZoom) || !Number.isInteger(maxZoom)
      || minZoom < 0 || maxZoom < minZoom || maxZoom > 24) {
      setMapError('محدوده بزرگ‌نمایی معتبر نیست.');
      return;
    }

    const entry = {
      ...mapDraft,
      id: `m${Date.now().toString(36)}`,
      name,
      url,
      minZoom,
      maxZoom,
      tileSize: Number(mapDraft.tileSize) || 256,
    };
    const nextMaps = [...customMaps, entry];
    const activeStyles = String(user.attributes?.activeMapStyles || 'openFreeMap,locationIqStreets,locationIqDark')
      .split(',').map((id) => id.trim()).filter(Boolean);
    const styleId = `savedMap-${entry.id}`;
    if (!activeStyles.includes(styleId)) activeStyles.push(styleId);

    setMapSaving(true);
    try {
      await persistUserAttributes({
        ...(user.attributes || {}),
        customMaps: nextMaps,
        activeMapStyles: activeStyles.join(','),
      });
      setCustomMaps(nextMaps);
      setMapDraft(DEFAULT_MAP_DRAFT);
    } catch (error) {
      setMapError(error.message || 'ذخیره نقشه انجام نشد.');
    } finally {
      setMapSaving(false);
    }
  };

  const handleDeleteCustomMap = async (mapId) => {
    const nextMaps = customMaps.filter((item) => item.id !== mapId);
    const activeStyles = String(user.attributes?.activeMapStyles || '')
      .split(',').map((id) => id.trim()).filter((id) => id && id !== `savedMap-${mapId}`);
    try {
      await persistUserAttributes({
        ...(user.attributes || {}),
        customMaps: nextMaps,
        activeMapStyles: activeStyles.join(','),
      });
      setCustomMaps(nextMaps);
    } catch (error) {
      setMapError(error.message || 'حذف نقشه انجام نشد.');
    }
  };

  const handleOfflineDownload = async () => {
    setOfflineLoading(true);
    setOfflineError('');
    try {
      const source = mapStyles.find((style) => style.id === offlineSourceId);
      const tileUrl = source?.style?.sources?.custom?.tiles?.[0];
      if (!tileUrl || isRestrictedOfflineTileUrl(tileUrl)) {
        throw new Error('این منبع برای دانلود انبوه/استفاده آفلاین مجاز نیست یا قابل پشتیبانی نیست. از یک سرویس XYZ که صراحتاً دانلود آفلاین را اجازه می‌دهد استفاده کنید.');
      }
      if (!offlinePermissionConfirmed) {
        throw new Error('ابتدا مجاز بودن دانلود انبوه و ذخیره آفلاین را در شرایط استفاده ارائه‌دهنده تأیید کنید.');
      }
      const bounds = Object.fromEntries(Object.entries(offlineBounds).map(([key, value]) => [key, Number(value)]));
      if (![bounds.west, bounds.south, bounds.east, bounds.north].every(Number.isFinite)
        || bounds.west >= bounds.east || bounds.south >= bounds.north
        || bounds.west < -180 || bounds.east > 180 || bounds.south < -85.0511 || bounds.north > 85.0511
        || bounds.minZoom < 0 || bounds.maxZoom < bounds.minZoom || bounds.maxZoom > 18) {
        throw new Error('محدوده جغرافیایی یا بازه Zoom معتبر نیست.');
      }
      const response = await fetchOrThrow('api/maps/offline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `map-${Date.now().toString(36)}`,
          name: source.title,
          tileUrl,
          minZoom: bounds.minZoom,
          maxZoom: bounds.maxZoom,
          west: bounds.west,
          south: bounds.south,
          east: bounds.east,
          north: bounds.north,
          tileSize: source.style?.sources?.custom?.tileSize || 256,
          attribution: source.style?.sources?.custom?.attribution || '',
          offlinePermissionConfirmed: true,
        }),
      });
      const saved = await response.json();
      setOfflineMaps((previous) => [...previous.filter((item) => item.id !== saved.id), saved]);
      setOfflinePermissionConfirmed(false);
      await refreshServer();
    } catch (error) {
      setOfflineError(error.message || 'دانلود نقشه آفلاین ناموفق بود.');
    } finally {
      setOfflineLoading(false);
    }
  };

  const handleDeleteOfflineMap = async (mapId) => {
    setOfflineError('');
    try {
      await fetchOrThrow(`api/maps/offline/${encodeURIComponent(mapId)}`, { method: 'DELETE' });
      setOfflineMaps((previous) => previous.filter((item) => item.id !== mapId));
      await refreshServer();
    } catch (error) {
      setOfflineError(error.message || 'حذف نقشه آفلاین انجام نشد.');
    }
  };

  const handleUploadMbtiles = async () => {
    setMbtilesError('');
    if (!isPrimaryUser) {
      setMbtilesError('فقط کاربر با شناسه ۱ اجازه بارگذاری MBTiles را دارد.');
      return;
    }
    if (!mbtilesFile || !mbtilesName.trim()) {
      setMbtilesError('نام نقشه و فایل MBTiles را انتخاب کنید.');
      return;
    }
    if (!mbtilesFile.name.toLowerCase().endsWith('.mbtiles')) {
      setMbtilesError('فقط فایل با پسوند .mbtiles پذیرفته می‌شود.');
      return;
    }
    if (mbtilesFile.size <= 0 || mbtilesFile.size > 2 * 1024 * 1024 * 1024) {
      setMbtilesError('حجم فایل باید بیشتر از صفر و حداکثر ۲ گیگابایت باشد.');
      return;
    }

    setMbtilesLoading(true);
    try {
      const response = await fetchOrThrow(`api/maps/mbtiles?name=${encodeURIComponent(mbtilesName.trim())}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: mbtilesFile,
      });
      const saved = await response.json();
      const updatedServer = await refreshServer();
      const activeStyles = String(user.attributes?.activeMapStyles || 'openFreeMap,locationIqStreets,locationIqDark')
        .split(',').map((id) => id.trim()).filter(Boolean);
      const styleId = `mbtiles-${saved.id}`;
      if (!activeStyles.includes(styleId)) activeStyles.push(styleId);
      await persistUserAttributes({ ...(user.attributes || {}), activeMapStyles: activeStyles.join(',') });
      const serverMaps = updatedServer?.attributes?.mbtilesMaps;
      setMbtilesMaps(Array.isArray(serverMaps) ? serverMaps : [...mbtilesMaps.filter((item) => item.id !== saved.id), saved]);
      setMbtilesFile(null);
      setMbtilesError('');
    } catch (error) {
      setMbtilesError(error.message || 'ذخیره فایل MBTiles روی سرور انجام نشد.');
    } finally {
      setMbtilesLoading(false);
    }
  };

  const handleDeleteMbtiles = async (mapId) => {
    if (!isPrimaryUser) return;
    setMbtilesError('');
    try {
      await fetchOrThrow(`api/maps/mbtiles/${encodeURIComponent(mapId)}`, { method: 'DELETE' });
      const updatedServer = await refreshServer();
      const activeStyles = String(user.attributes?.activeMapStyles || '')
        .split(',').map((id) => id.trim()).filter((id) => id && id !== `mbtiles-${mapId}`);
      await persistUserAttributes({ ...(user.attributes || {}), activeMapStyles: activeStyles.join(',') });
      setMbtilesMaps(Array.isArray(updatedServer?.attributes?.mbtilesMaps) ? updatedServer.attributes.mbtilesMaps : []);
    } catch (error) {
      setMbtilesError(error.message || 'حذف نقشه MBTiles انجام نشد.');
    }
  };

  if (!canUiPage(user, 'settings.maps')) return <Navigate to="/dashboard" replace />;

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsMaps']}>
      <Container maxWidth="lg" className={classes.container}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <MapIcon color="primary" />
          <Typography variant="h5" fontWeight={800}>مدیریت نقشه‌ها</Typography>
        </Box>

        <Box className={classes.cardsGrid}>
          <SectionCard title={<Typography variant="subtitle1">نقشه‌های آنلاین XYZ و Style JSON</Typography>}>
            <Alert severity="info">
              نشانی سرویس نقشه را با نام دلخواه و کلید دسترسی ثبت کنید. برای کاشی XYZ از جای‌نگهدارهای {'{z}'}, {'{x}'} و {'{y}'} استفاده کنید. نقشه‌های ذخیره‌شده برای انتخاب در تنظیمات ترجیحات در دسترس خواهند بود.
            </Alert>
            {(!canUseCustomMaps || !canManageMapsSection) && <Alert severity="warning">دسترسی استفاده از نقشه‌های سفارشی برای حساب شما غیرفعال است.</Alert>}
            {!readonly && canUseCustomMaps && canManageMapsSection && <>
              <TextField label="نام دلخواه نقشه" value={mapDraft.name} onChange={(event) => setMapDraft({ ...mapDraft, name: event.target.value })} fullWidth size="small" />
              <TextField
                label="آدرس وب‌سرویس / Style URL / Tile URL"
                value={mapDraft.url}
                onChange={(event) => setMapDraft({ ...mapDraft, url: event.target.value })}
                placeholder="https://tiles.example.com/{z}/{x}/{y}.png?key={key}"
                fullWidth
                size="small"
                helperText="آدرس Style JSON یا الگوی XYZ را وارد کنید. برای XYZ وجود هر سه جای‌نگهدار z، x و y الزامی است."
              />
              <TextField label="کلید دسترسی (API Key)" type="password" value={mapDraft.key} onChange={(event) => setMapDraft({ ...mapDraft, key: event.target.value })} fullWidth size="small" autoComplete="new-password" />
              <TextField label="نام پارامتر کلید (خالی = بدون پارامتر)" value={mapDraft.keyParameter} onChange={(event) => setMapDraft({ ...mapDraft, keyParameter: event.target.value })} fullWidth size="small" helperText="اگر از {key} داخل آدرس استفاده کرده‌اید، این مقدار را خالی بگذارید." />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: 1 }}>
                <TextField label="حداقل Zoom" type="number" size="small" value={mapDraft.minZoom} onChange={(event) => setMapDraft({ ...mapDraft, minZoom: event.target.value })} />
                <TextField label="حداکثر Zoom" type="number" size="small" value={mapDraft.maxZoom} onChange={(event) => setMapDraft({ ...mapDraft, maxZoom: event.target.value })} />
                <TextField label="Tile Size" select size="small" value={mapDraft.tileSize} onChange={(event) => setMapDraft({ ...mapDraft, tileSize: Number(event.target.value) })}>
                  <MenuItem value={256}>256</MenuItem>
                  <MenuItem value={512}>512</MenuItem>
                </TextField>
              </Box>
              <TextField label="متن انتساب / Attribution" value={mapDraft.attribution} onChange={(event) => setMapDraft({ ...mapDraft, attribution: event.target.value })} fullWidth size="small" />
              {mapError && <Alert severity="error">{mapError}</Alert>}
              <Button startIcon={<AddIcon />} variant="contained" onClick={handleAddCustomMap} disabled={mapSaving || !mapDraft.name.trim() || !mapDraft.url.trim()}>
                {mapSaving ? 'در حال ذخیره…' : 'ذخیره نقشه آنلاین'}
              </Button>
            </>}
            <Divider />
            <Typography variant="subtitle2">نقشه‌های آنلاین ثبت‌شده</Typography>
            {canManageMapsSection && customMaps.length ? customMaps.map((savedMap) => (
              <Box key={savedMap.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700}>{savedMap.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{savedMap.url}</Typography>
                </Box>
                {!readonly && <IconButton aria-label={`حذف ${savedMap.name}`} color="error" onClick={() => handleDeleteCustomMap(savedMap.id)} size="small"><DeleteIcon /></IconButton>}
              </Box>
            )) : <Typography variant="body2" color="text.secondary">هنوز نقشه آنلاین سفارشی ثبت نشده است.</Typography>}
          </SectionCard>

          {isAdministrator && canManageOfflineSection && <SectionCard title={<Typography variant="subtitle1">ذخیره نقشه XYZ به‌صورت آفلاین روی سرور</Typography>}>
            <Alert severity="info">
              این بخش فقط برای سرویس‌های کاشی تصویری XYZ با HTTPS است. محدوده پیش‌فرض، محدوده تقریبی ایران است؛ برای کنترل حجم، بازه Zoom را محدود نگه دارید. دانلود آفلاین از کاشی‌های عمومی Google و OpenStreetMap مجاز نیست؛ فقط از منبعی استفاده کنید که صراحتاً ذخیره آفلاین را اجازه می‌دهد.
            </Alert>
            <FormControl fullWidth size="small">
              <InputLabel>منبع نقشه برای دانلود</InputLabel>
              <Select label="منبع نقشه برای دانلود" value={offlineSourceId} onChange={(event) => { setOfflineSourceId(event.target.value); setOfflinePermissionConfirmed(false); }}>
                {offlineCandidates.map((source) => <MenuItem key={source.id} value={source.id}>{source.title}</MenuItem>)}
              </Select>
            </FormControl>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 1 }}>
              {['west', 'south', 'east', 'north'].map((key) => (
                <TextField key={key} type="number" size="small" label={{ west: 'طول غربی', south: 'عرض جنوبی', east: 'طول شرقی', north: 'عرض شمالی' }[key]} value={offlineBounds[key]} onChange={(event) => setOfflineBounds({ ...offlineBounds, [key]: event.target.value })} />
              ))}
              <TextField label="Zoom شروع" type="number" size="small" value={offlineBounds.minZoom} onChange={(event) => setOfflineBounds({ ...offlineBounds, minZoom: event.target.value })} />
              <TextField label="Zoom پایان" type="number" size="small" value={offlineBounds.maxZoom} onChange={(event) => setOfflineBounds({ ...offlineBounds, maxZoom: event.target.value })} />
            </Box>
            <FormControlLabel
              control={<Checkbox checked={offlinePermissionConfirmed} onChange={(event) => setOfflinePermissionConfirmed(event.target.checked)} />}
              label="تأیید می‌کنم ارائه‌دهنده این سرویس، دانلود انبوه و ذخیره آفلاین کاشی‌ها را صراحتاً مجاز کرده است."
            />
            {offlineError && <Alert severity="error">{offlineError}</Alert>}
            <Button variant="contained" startIcon={<DownloadIcon />} onClick={handleOfflineDownload} disabled={offlineLoading || !offlinePermissionConfirmed || !offlineCandidates.length || ['west', 'south', 'east', 'north'].some((key) => offlineBounds[key] === '')}>
              {offlineLoading ? 'در حال دانلود و ذخیره روی سرور…' : 'دانلود و ذخیره نقشه XYZ'}
            </Button>
            <Divider />
            <Typography variant="subtitle2">بسته‌های XYZ ذخیره‌شده</Typography>
            {offlineMaps.length ? offlineMaps.map((offlineMap) => (
              <Box key={offlineMap.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700}>{offlineMap.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{offlineMap.tileCount || 0} کاشی · Zoom {offlineMap.minZoom} تا {offlineMap.maxZoom}</Typography>
                </Box>
                <IconButton color="error" size="small" aria-label={`حذف نقشه ${offlineMap.name}`} onClick={() => handleDeleteOfflineMap(offlineMap.id)}><DeleteIcon /></IconButton>
              </Box>
            )) : <Typography variant="body2" color="text.secondary">هنوز بسته XYZ روی سرور ذخیره نشده است.</Typography>}
          </SectionCard>}

          <SectionCard title={<Typography variant="subtitle1">نقشه آفلاین MBTiles</Typography>}>
            <Alert severity="info">
              فایل MBTiles روی دیسک سرور ذخیره می‌شود و کاشی‌ها از API محلی GPS ارائه می‌شوند. فایل می‌تواند رستری (PNG/JPG/WEBP) یا برداری (PBF) باشد.
            </Alert>
            {!isPrimaryUser && <Alert severity="warning">بارگذاری، فهرست مدیریتی و حذف فایل‌های MBTiles فقط برای کاربر با شناسه ۱ فعال است. نقشه‌های نصب‌شده برای استفاده در اختیار سایر کاربران قرار می‌گیرند.</Alert>}
            {isPrimaryUser && !readonly && <>
              <TextField label="نام نقشه" value={mbtilesName} onChange={(event) => setMbtilesName(event.target.value)} fullWidth size="small" />
              <Button component="label" variant="outlined" startIcon={<UploadFileIcon />}>
                {mbtilesFile ? mbtilesFile.name : 'انتخاب فایل MBTiles'}
                <input hidden type="file" accept=".mbtiles,application/octet-stream" onChange={(event) => setMbtilesFile(event.target.files?.[0] || null)} />
              </Button>
              {mbtilesFile && <Typography variant="caption" color="text.secondary">حجم فایل: {(mbtilesFile.size / (1024 * 1024)).toFixed(1)} مگابایت</Typography>}
              {mbtilesError && <Alert severity="error">{mbtilesError}</Alert>}
              <Button variant="contained" startIcon={<UploadFileIcon />} onClick={handleUploadMbtiles} disabled={mbtilesLoading || !mbtilesFile || !mbtilesName.trim()}>
                {mbtilesLoading ? 'در حال بارگذاری و اعتبارسنجی فایل…' : 'بارگذاری و ذخیره روی سرور'}
              </Button>
            </>}
            <Divider />
            <Typography variant="subtitle2">نقشه‌های MBTiles نصب‌شده</Typography>
            {mbtilesMaps.length ? mbtilesMaps.map((item) => (
              <Box key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700}>{item.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {String(item.format || 'pbf').toUpperCase()} · Zoom {item.minZoom} تا {item.maxZoom} · {(item.tileCount || 0).toLocaleString('fa-IR')} کاشی
                  </Typography>
                </Box>
                {isPrimaryUser && !readonly && <IconButton color="error" size="small" aria-label={`حذف ${item.name}`} onClick={() => handleDeleteMbtiles(item.id)}><DeleteIcon /></IconButton>}
              </Box>
            )) : <Typography variant="body2" color="text.secondary">هنوز فایل MBTiles روی سرور نصب نشده است.</Typography>}
          </SectionCard>
        </Box>
      </Container>
    </PageLayout>
  );
};

export default MapsPage;
