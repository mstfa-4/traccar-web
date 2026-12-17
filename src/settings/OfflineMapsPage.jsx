import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  LinearProgress,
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

/*
 * ارقام فارسی برای نمایش پیشرفت و سرعت بارگذاری (هماهنگ با سایر اجزای برنامه).
 */
const persianDigits = (value) => String(value).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

const formatSizeFa = (bytes) => persianDigits(formatSize(bytes));

const formatSpeedFa = (bytesPerSecond) => {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return '—';
  return `${formatSizeFa(bytesPerSecond)}/ثانیه`;
};

/*
 * «تقریباً مانده» به فارسی: X دقیقه و Y ثانیه / X ثانیه
 */
const formatEtaFa = (seconds) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const totalSeconds = Math.round(seconds);
  if (totalSeconds < 60) {
    return `${persianDigits(totalSeconds)} ثانیه`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const rest = totalSeconds % 60;
  return rest
    ? `${persianDigits(minutes)} دقیقه و ${persianDigits(rest)} ثانیه`
    : `${persianDigits(minutes)} دقیقه`;
};

/*
 * محاسبه‌ی «سرعت لحظه‌ای» با میانگین متحرک نمایی (EMA):
 * هر بار که قطعه‌ی جدیدی بالا رفت، سرعت بر اساس فاصله‌ی زمانی از آخرین
 * نمونه بازمحاسبه می‌شود؛ نوسان‌های ناگهانی نرم می‌شوند تا عدد نمایش‌داده‌شده
 * خوانا و پایدار بماند (requirement #8 — نمایش سرعت بارگذاری).
 */
const createSpeedTracker = () => {
  let lastTime = null;
  let lastBytes = 0;
  let speed = 0;
  return (uploadedBytes) => {
    const now = Date.now();
    if (lastTime === null) {
      lastTime = now;
      lastBytes = uploadedBytes;
      return 0;
    }
    const elapsedSeconds = (now - lastTime) / 1000;
    if (elapsedSeconds >= 0.2 && uploadedBytes > lastBytes) {
      const instant = (uploadedBytes - lastBytes) / elapsedSeconds;
      speed = speed === 0 ? instant : speed * 0.3 + instant * 0.7;
      lastTime = now;
      lastBytes = uploadedBytes;
    }
    return speed;
  };
};

/*
 * بارگذاری قطعه‌ای فایل‌های بزرگ PMTiles:
 *
 * علت خطای 413 (Content Too Large): استقرار پشت پراکسی معکوس (مثل nginx)
 * است که اندازه‌ی بدنه‌ی درخواست‌های POST را محدود می‌کند
 * (client_max_body_size؛ پیش‌فرض nginx فقط ۱ مگابایت است). فایل‌های نقشه
 * آفلاین PMTiles معمولاً صدها مگابایت هستند و یکجارسانی آنها همیشه با
 * 413 رد می‌شود — مستقل از کد برنامه.
 *
 * راه‌حل: فایل به قطعات کوچک شکسته می‌شود و هر قطعه با درخواست جدا ارسال
 * می‌شود (api/offline-maps/{name}/chunk?offset=N) و در پایان با
 * complete نهایی می‌شود؛ در نتیجه هیچ درخواستی از محدودیت پراکسی بزرگ‌تر
 * نیست و بارگذاری مستقل از تنظیمات سرور کار می‌کند.
 *
 * اندازه‌ی قطعات «تطبیقی» است: با قطعه‌ی کوچکی شروع می‌شود که از پیش‌فرض
 * nginx (1MB) هم کوچک‌تر است؛ اگر قطعه‌ها سریع بالا رفتند اندازه‌ی قطعه
 * تا سقف 16MB بزرگ می‌شود و اگر خطای 413 دیده شد نصف می‌شود.
 */
const CHUNK_INITIAL = 768 * 1024; // 768KB — کوچک‌تر از پیش‌فرض nginx
const CHUNK_MAX = 16 * 1024 * 1024;
const CHUNK_MIN = 128 * 1024;

const sliceSize = (chunkSize, offset, total) => Math.min(chunkSize, total - offset);

const uploadPmtilesChunked = async (name, file, onProgress) => {
  const encoded = encodeURIComponent(name);
  const base = `api/offline-maps/${encoded}`;
  let chunkSize = CHUNK_INITIAL;
  let offset = 0;

  const sendChunk = async () => {
    const slice = file.slice(offset, offset + chunkSize);
    const response = await fetch(`${base}/chunk?offset=${offset}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: slice,
    });
    return response;
  };

  /*
   * اولین قطعه: اگر سرور قدیمی باشد و نقطه‌ی پایانی chunk را نداشته باشد
   * (404/405)، به بارگذاری یکجای قبلی برگرد؛ سرور و کلاینت با هم سازگار
   * می‌مانند.
   */
  let response = await sendChunk();
  if (response.status === 404 || response.status === 405) {
    const legacy = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    });
    if (!legacy.ok) {
      const detail = (await legacy.text()).trim();
      throw new Error(detail || `HTTP ${legacy.status}`);
    }
    onProgress(file.size);
    return;
  }

  while (offset < file.size) {
    if (response.status === 413) {
      // محدودیت پراکسی کوچک‌تر از قطعه‌ی فعلی است؛ نصف می‌کنیم.
      if (chunkSize <= CHUNK_MIN) {
        throw new Error(
          'حجم قطعه‌ی بارگذاری دیگر قابل کوچک‌تر شدن نیست؛ محدودیت حجم درخواست سرور را بررسی کنید.',
        );
      }
      chunkSize = Math.max(CHUNK_MIN, Math.floor(chunkSize / 2));
      response = await sendChunk();
      continue;
    }
    if (!response.ok) {
      const detail = (await response.text()).trim();
      throw new Error(detail || `HTTP ${response.status}`);
    }
    offset += sliceSize(chunkSize, offset, file.size);
    onProgress(offset);
    if (offset >= file.size) {
      break;
    }
    // پس از چند موفقیت پیاپی، قطعه‌ی بزرگ‌تری امتحان می‌شود تا سرعت بالا برود.
    if (response.ok && chunkSize < CHUNK_MAX && offset > chunkSize * 4) {
      chunkSize = Math.min(CHUNK_MAX, chunkSize * 2);
    }
    response = await sendChunk();
  }

  const complete = await fetch(`${base}/complete?size=${file.size}`, { method: 'POST' });
  if (!complete.ok) {
    const detail = (await complete.text()).trim();
    throw new Error(detail || `HTTP ${complete.status}`);
  }
};

const OfflineMapsPage = () => {
  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [downloadName, setDownloadName] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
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
    setUploadProgress(null);
    try {
      if (/\.pmtiles$/i.test(name)) {
        /*
         * سرعت و زمان باقیمانده در حین بارگذاری محاسبه و نمایش داده
         * می‌شود (requirement #8 — نمایش سرعت بارگذاری).
         */
        const trackSpeed = createSpeedTracker();
        await uploadPmtilesChunked(name, file, (uploaded) => {
          const speed = trackSpeed(uploaded);
          const remaining = speed > 0 ? (file.size - uploaded) / speed : null;
          setUploadProgress({
            uploaded,
            total: file.size,
            percent: Math.min(100, Math.round((uploaded / file.size) * 100)),
            speed,
            eta: remaining,
          });
        });
      } else {
        await fetchOrThrow(`api/offline-maps/${encodeURIComponent(name)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: file,
        });
      }
      await loadMaps();
      setSuccess(`فایل «${name}» روی سرور ذخیره شد.`);
    } catch (uploadError) {
      setError(uploadError.message || 'بارگذاری فایل ناموفق بود.');
    } finally {
      setBusy(false);
      setUploadProgress(null);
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
              فایل‌های PMTiles روی دیسک سرور نگهداری و با درخواست‌های محدوده‌ای (HTTP Range) به نقشه
              ارائه می‌شوند. برای بسته‌های Protomaps V4 (مانند بسته‌های روزانه‌ی
              build.protomaps.com)، در نبود فایل سبک اختصاصی، سبک پیش‌فرض داخلی اعمال می‌شود که شامل
              نوشته‌ها و برچسب‌های روی نقشه (نام شهرها و روستاها، نام جاده‌ها، نام رودها و دریاچه‌ها
              و مکان‌های مهم) نیز هست. برای سایر قالب‌ها می‌توانید فایل سبک JSON هم‌نام بارگذاری
              کنید و نشانی منبع برداری آن را برابر <b>$PMTILES_URL</b> قرار دهید.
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
                      secondary={`${formatSize(map.size)} · ${map.styleAvailable ? 'فایل سبک اختصاصی متصل است و در انتخاب‌گر نقشه نمایش داده می‌شود' : 'با سبک پیش‌فرض Protomaps (شامل برچسب‌ها و نوشته‌های نقشه) در انتخاب‌گر نقشه نمایش داده می‌شود'}`}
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
                  فایل PMTiles را بارگذاری کنید؛ برای بسته‌های Protomaps V4 سبک پیش‌فرض داخلی شامل
                  برچسب‌ها و نوشته‌های روی نقشه به‌صورت خودکار اعمال می‌شود. برای قالب‌های دیگر،
                  فایل سبک JSON هم‌نام را نیز انتخاب کنید؛ نمونه: <b>tehran.pmtiles</b> و{' '}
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
                {uploadProgress && (
                  <Stack spacing={0.5} sx={{ width: '100%' }}>
                    <LinearProgress variant="determinate" value={uploadProgress.percent} />
                    <Typography variant="caption" color="text.secondary">
                      {`در حال بارگذاری… ${formatSizeFa(uploadProgress.uploaded)} از ${formatSizeFa(
                        uploadProgress.total,
                      )} (${persianDigits(uploadProgress.percent)}٪)`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {`سرعت: ${formatSpeedFa(uploadProgress.speed)} — زمان باقیمانده تقریبی: ${formatEtaFa(
                        uploadProgress.eta,
                      )}`}
                    </Typography>
                  </Stack>
                )}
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
              پس از نصب هر دو فایل، سبک با شناسه «آفلاین» در انتخاب‌گر سبک نقشه قابل انتخاب است.
              برای استفاده کاملاً بدون اینترنت، فایل PMTiles، فونت‌ها و هر منبع تصویری/سبک باید روی
              همان سرور یا در بسته برنامه در دسترس باشند. در صورت استفاده از داده OpenStreetMap،
              شرایط ODbL و انتساب «© OpenStreetMap contributors» را در نقشه حفظ کنید. اندازه برخی
              بسته‌های منطقه‌ای و جهانی می‌تواند بسیار زیاد باشد.
            </Typography>
          </Paper>
          {busy && <Alert severity="info">عملیات فایل در حال انجام است؛ صفحه را نبندید.</Alert>}
        </Stack>
      </Box>
    </PageLayout>
  );
};

export default OfflineMapsPage;
