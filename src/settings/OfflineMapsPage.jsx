import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import MapIcon from '@mui/icons-material/Map';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import SectionCard from './components/SectionCard';
import CardsGrid from './components/CardsGrid';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { useAdministrator } from '../common/util/permissions';
import { useUiPermission } from '../common/util/uiPermissions';

const formatSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** exponent).toFixed(exponent > 1 ? 1 : 0)} ${units[exponent]}`;
};

const OfflineMapsPage = () => {
  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [downloadName, setDownloadName] = useState('');
  const isAdministrator = useAdministrator();
  const canManage = useUiPermission('settings.offlineMapsManage', 'actions');
  const managementAllowed = isAdministrator && canManage;

  const loadMaps = useCallback(async (signal) => {
    const response = await fetchOrThrow('api/offline-maps', { signal });
    const list = await response.json();
    setMaps(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadMaps(controller.signal)
      .catch((loadError) => {
        if (loadError.name !== 'AbortError') setError('فهرست نقشه‌های آفلاین دریافت نشد.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadMaps]);

  const uploadFile = async (file) => {
    if (!file) return;
    const name = file.name;
    if (!/\.(pmtiles|json)$/i.test(name)) {
      setError('فقط فایل نقشه با پسوند .pmtiles و فایل سبک نقشه با پسوند .json پذیرفته می‌شود.');
      return;
    }
    if (/\.json$/i.test(name) && !maps.some((map) => `${map.id}.json` === name)) {
      const sidecarBase = name.slice(0, -5);
      if (!maps.some((map) => map.id === sidecarBase)) {
        setError(
          'نام فایل سبک باید دقیقاً با نام فایل PMTiles یکسان باشد؛ برای نمونه city.pmtiles و city.json.',
        );
        return;
      }
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await fetchOrThrow(`api/offline-maps/${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      });
      await loadMaps();
      setSuccess(`فایل «${name}» روی سرور ذخیره شد.`);
    } catch (uploadError) {
      setError(uploadError.message || 'بارگذاری فایل ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const downloadMap = async (event) => {
    event.preventDefault();
    if (!downloadUrl.trim() || !downloadName.trim()) {
      setError('نشانی دانلود و نام فایل را وارد کنید.');
      return;
    }
    const filename = downloadName.trim().toLowerCase().endsWith('.pmtiles')
      ? downloadName.trim()
      : `${downloadName.trim()}.pmtiles`;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await fetchOrThrow('api/offline-maps/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: downloadUrl.trim(), name: filename }),
      });
      await loadMaps();
      setSuccess(`نقشه «${filename}» مستقیماً توسط سرور دریافت و ذخیره شد.`);
      setDownloadUrl('');
      setDownloadName('');
    } catch (downloadError) {
      setError(downloadError.message || 'دریافت نقشه ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const removeMap = async (filename) => {
    if (!window.confirm(`نقشه «${filename}» و فایل سبک همراه آن حذف شود؟`)) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await fetchOrThrow(`api/offline-maps/${encodeURIComponent(filename)}`, { method: 'DELETE' });
      await loadMaps();
      setSuccess(`نقشه «${filename}» حذف شد.`);
    } catch (removeError) {
      setError(removeError.message || 'حذف نقشه ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'نقشه‌های آفلاین']}>
      <Box sx={{ width: '100%', maxWidth: 1120, mx: 'auto', p: { xs: 1.25, md: 2.5 }, pb: 11 }}>
        <Stack spacing={2}>
          {!managementAllowed && (
            <Alert severity="warning">دسترسی مدیریت نقشه‌های آفلاین برای این حساب فعال نیست.</Alert>
          )}
          {error && (
            <Alert severity="error" onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          {success && (
            <Alert severity="success" onClose={() => setSuccess('')}>
              {success}
            </Alert>
          )}
          <SectionCard
            title={
              <Stack direction="row" alignItems="center" spacing={1}>
                <MapIcon color="primary" />
                <Typography fontWeight={800}>نقشه‌های ذخیره‌شده روی سرور</Typography>
              </Stack>
            }
          >
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
              فایل‌های PMTiles روی دیسک سرور و در مسیری مستقل از پوشهٔ وب نگهداری می‌شوند و با
              درخواست‌های محدوده‌ای (HTTP Range) به نقشه ارائه می‌شوند؛ بنابراین با ساخت نسخهٔ جدید و
              جایگزینی فایل‌های وب، نقشه‌های آفلاین حذف نمی‌شوند. برای بسته‌های Protomaps V4 نیازی
              به فایل سبک جداگانه نیست؛ سبک پیش‌فرض داخلی خودکار اعمال می‌شود و شامل برچسب‌های فارسی
              (نام شهرها، معابر و دریاچه‌ها)، آیکن‌های POI و جزئیات کامل است. برای سایر قالب‌ها
              می‌توانید فایل سبک JSON هم‌نام بارگذاری کنید و نشانی منبع برداری آن را برابر{' '}
              <b>$PMTILES_URL</b> قرار دهید؛ فونت سبک‌های جانبی هم به‌صورت خودکار به فونت‌های لوکال
              برنامه نگاشت می‌شود تا نوشته‌های فارسی به‌درستی و با حروف متصل نمایش داده شوند.
            </Typography>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={26} />
              </Box>
            ) : maps.length ? (
              <List disablePadding>
                {maps.map((map) => (
                  <ListItem
                    key={map.name}
                    divider
                    secondaryAction={
                      managementAllowed ? (
                        <IconButton
                          aria-label="حذف نقشه"
                          color="error"
                          onClick={() => removeMap(map.name)}
                          disabled={busy}
                        >
                          <DeleteIcon />
                        </IconButton>
                      ) : null
                    }
                  >
                    <ListItemText
                      primary={map.name}
                      secondary={`${formatSize(map.size)} · ${map.styleAvailable ? 'فایل سبک اختصاصی متصل است و در انتخاب‌گر نقشه نمایش داده می‌شود' : 'با سبک پیش‌فرض Protomaps در انتخاب‌گر نقشه نمایش داده می‌شود'}`}
                      primaryTypographyProps={{ fontWeight: 800, sx: { overflowWrap: 'anywhere' } }}
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Alert severity="info">هنوز نقشه آفلاینی روی سرور ذخیره نشده است.</Alert>
            )}
          </SectionCard>

          {managementAllowed && (
            <CardsGrid>
              <SectionCard
                title={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <UploadFileIcon color="primary" />
                    <Typography fontWeight={800}>بارگذاری فایل از رایانه</Typography>
                  </Stack>
                }
              >
                <Typography variant="body2" color="text.secondary">
                  فایل PMTiles را بارگذاری کنید؛ برای بسته‌های Protomaps V4 سبک پیش‌فرض داخلی (با
                  برچسب‌های فارسی و آیکن‌ها) به‌صورت خودکار اعمال می‌شود. برای قالب‌های دیگر، فایل
                  سبک JSON هم‌نام را نیز انتخاب کنید؛ نمونه: <b>tehran.pmtiles</b> و{' '}
                  <b>tehran.json</b>.
                </Typography>
                <Button
                  component="label"
                  variant="contained"
                  startIcon={<UploadFileIcon />}
                  disabled={busy}
                >
                  انتخاب فایل PMTiles
                  <input
                    hidden
                    type="file"
                    accept=".pmtiles,application/octet-stream"
                    onChange={(event) => {
                      uploadFile(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                </Button>
                <Button component="label" variant="outlined" disabled={busy}>
                  انتخاب فایل سبک JSON
                  <input
                    hidden
                    type="file"
                    accept=".json,application/json"
                    onChange={(event) => {
                      uploadFile(event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                </Button>
              </SectionCard>

              <SectionCard
                title={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <DownloadIcon color="primary" />
                    <Typography fontWeight={800}>دریافت مستقیم توسط سرور</Typography>
                  </Stack>
                }
              >
                <Typography variant="body2" color="text.secondary">
                  نشانی HTTPS فایل PMTiles عمومی را وارد کنید؛ فایل‌های روزانه Protomaps از میزبان
                  build.protomaps.com دریافت می‌شوند. برای محافظت از سرور، دانلود مستقیم فقط از
                  میزبان‌های معتبر Protomaps و Source Cooperative پذیرفته می‌شود؛ سایر بسته‌ها را از
                  رایانه بارگذاری کنید.
                </Typography>
                <Box component="form" onSubmit={downloadMap} sx={{ display: 'grid', gap: 1.5 }}>
                  <TextField
                    label="نام فایل (بدون پسوند)"
                    value={downloadName}
                    onChange={(event) => setDownloadName(event.target.value)}
                    placeholder="مثلاً iran"
                    size="small"
                    fullWidth
                  />
                  <TextField
                    label="نشانی HTTPS فایل PMTiles"
                    value={downloadUrl}
                    onChange={(event) => setDownloadUrl(event.target.value)}
                    placeholder="https://build.protomaps.com/YYYYMMDD.pmtiles"
                    size="small"
                    fullWidth
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<DownloadIcon />}
                    disabled={busy}
                  >
                    دریافت و ذخیره در سرور
                  </Button>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  فهرست بسته‌های روزانه Protomaps:{' '}
                  <a href="https://maps.protomaps.com/builds/" target="_blank" rel="noreferrer">
                    maps.protomaps.com/builds
                  </a>
                </Typography>
              </SectionCard>
            </CardsGrid>
          )}

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
            <Typography fontWeight={800} sx={{ mb: 0.75 }}>
              نکات استفاده آفلاین و مجوز داده
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
              پس از نصب، سبک با شناسه «آفلاین» در انتخاب‌گر سبک نقشه قابل انتخاب است. برای استفاده
              کاملاً بدون اینترنت، فایل PMTiles، فونت‌ها و هر منبع تصویری/سبک باید روی همان سرور یا
              در بسته برنامه در دسترس باشند. فایل‌های نقشه آفلاین در مسیر مستقلی خارج از پوشهٔ وب
              (قابل تنظیم با کلید offlineMaps.path در تنظیمات سرور) ذخیره می‌شوند و به‌روزرسانی نسخهٔ
              جدید اثری روی آن‌ها ندارد. در صورت استفاده از داده OpenStreetMap، شرایط ODbL و انتساب
              «© OpenStreetMap contributors» را در نقشه حفظ کنید. اندازه برخی بسته‌های منطقه‌ای و
              جهانی می‌تواند بسیار زیاد باشد.
            </Typography>
          </Paper>
          {busy && <Alert severity="info">عملیات فایل در حال انجام است؛ صفحه را نبندید.</Alert>}
        </Stack>
      </Box>
    </PageLayout>
  );
};

export default OfflineMapsPage;
