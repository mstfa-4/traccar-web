import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import BackupIcon from '@mui/icons-material/Backup';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { useAsyncTask } from '../reactHelper';
import { formatTime } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import { messagesActions } from '../store';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import TableShimmer from '../common/components/TableShimmer';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';
import useSettingsStyles from './common/useSettingsStyles';
import fetchOrThrow from '../common/util/fetchOrThrow';

const formatSize = (bytes) => {
  if (bytes >= 1073741824) {
    return `${(bytes / 1073741824).toFixed(2)} GB`;
  }
  if (bytes >= 1048576) {
    return `${(bytes / 1048576).toFixed(2)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }
  return `${bytes} B`;
};

const BackupsPage = () => {
  const { classes } = useSettingsStyles();
  const t = useTranslation();
  const dispatch = useDispatch();

  const [items, setItems] = useState(null);
  const [backupProgress, setBackupProgress] = useState(null);
  const [startingBackup, setStartingBackup] = useState(false);
  const [backupError, setBackupError] = useState('');

  /* پیشرفت دانلود زنده (requirement #3): null یعنی دانلود فعالی وجود ندارد */
  const [downloadState, setDownloadState] = useState(null);
  const [downloadError, setDownloadError] = useState('');

  // مودال تأیید حذف: deleteTarget آیتم جدول است یا null (بسته بودن مودال)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // سوییچ «ذخیره‌سازی نقشه‌های آفلاین در بکاپ»: null یعنی هنوز از سرور دریافت نشده
  const [includeOfflineMaps, setIncludeOfflineMaps] = useState(null);
  const [offlineMapsSize, setOfflineMapsSize] = useState(null);
  const [savingOptions, setSavingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState('');

  const loadBackups = async (signal) => {
    const response = await fetchOrThrow('api/backups', { signal });
    setItems(await response.json());
  };

  useAsyncTask(async ({ signal }) => {
    await loadBackups(signal);
    const response = await fetchOrThrow('api/backups/progress', { signal });
    setBackupProgress(await response.json());
    const optionsResponse = await fetchOrThrow('api/backups/options', { signal });
    const options = await optionsResponse.json();
    setIncludeOfflineMaps(Boolean(options.includeOfflineMaps));
    setOfflineMapsSize(Number.isFinite(options.offlineMapsSize) ? options.offlineMapsSize : null);
  }, []);

  useEffect(() => {
    if (!['starting', 'running'].includes(backupProgress?.status)) return undefined;

    let active = true;
    let polling = false;
    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const response = await fetchOrThrow('api/backups/progress');
        const progress = await response.json();
        if (!active) return;
        if (progress.status === 'completed') {
          const backupsResponse = await fetchOrThrow('api/backups');
          if (active) setItems(await backupsResponse.json());
        }
        if (active) setBackupProgress(progress);
      } catch (error) {
        if (active) setBackupError(error.message || 'خطا در دریافت وضعیت پشتیبان‌گیری');
      } finally {
        polling = false;
      }
    };

    const timer = window.setInterval(poll, 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [backupProgress?.status]);

  const handleManualBackup = async () => {
    setStartingBackup(true);
    setBackupError('');
    try {
      const response = await fetchOrThrow('api/backups/run', { method: 'POST' });
      setBackupProgress(await response.json());
    } catch (error) {
      setBackupError(error.message || 'شروع پشتیبان‌گیری ناموفق بود');
    } finally {
      setStartingBackup(false);
    }
  };

  /*
   * تغییر سوییچ: ابتدا به‌صورت بهینه (optimistic) مقدار جدید را نمایش می‌دهیم؛
   * اگر ذخیره‌سازی روی سرور شکست بخورد، به مقدار قبلی برمی‌گردیم و خطا نشان می‌دهیم.
   * این تنظیم روی بکاپ دستی «و» بکاپ خودکار شبانه هر دو اعمال می‌شود، چون اسکریپت
   * بکاپ در هر دو مسیر فایل تنظیمات را می‌خواند.
   */
  const handleToggleOfflineMaps = async (checked) => {
    const previous = includeOfflineMaps === true;
    setIncludeOfflineMaps(checked);
    setSavingOptions(true);
    setOptionsError('');
    try {
      const response = await fetchOrThrow('api/backups/options', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeOfflineMaps: checked }),
      });
      const options = await response.json();
      setIncludeOfflineMaps(Boolean(options.includeOfflineMaps));
      setOfflineMapsSize(Number.isFinite(options.offlineMapsSize) ? options.offlineMapsSize : null);
    } catch (error) {
      setIncludeOfflineMaps(previous);
      setOptionsError(error.message || 'ذخیره تنظیم نقشه‌های آفلاین ناموفق بود');
    } finally {
      setSavingOptions(false);
    }
  };

  const backupActive = startingBackup || ['starting', 'running'].includes(backupProgress?.status);
  const optionsDisabled = includeOfflineMaps === null || savingOptions || backupActive;
  const downloading = Boolean(downloadState);

  const downloadPercent =
    downloadState && downloadState.total > 0
      ? Math.min(100, Math.round((downloadState.received / downloadState.total) * 100))
      : null;

  const offlineMapsHint = [
    offlineMapsSize != null && offlineMapsSize > 0
      ? `حجم نقشه‌های آفلاین: ${formatSize(offlineMapsSize)}`
      : null,
    'روشن: ذخیره در بکاپ دستی و خودکار؛ خاموش: ذخیره نمی‌شود',
  ]
    .filter(Boolean)
    .join(' — ');

  const pagination = useTablePagination(items ?? []);

  /*
   * دانلود فایل بکاپ (requirement #3):
   *
   * قبلاً دانلود با «window.location.assign» انجام می‌شد؛ یعنی یک درخواست
   * ناوبری خام از مرورگر که مسیر آن با بقیه فراخوانی‌های API فرق داشت و پشت
   * CDN/پراکسی برای فایل‌های بزرگ (بافر شدن لبه، قطع اتصال، تخصیص کش اشتباه)
   * با خطا شکست می‌خورد، در حالی که لیست/حذف/بکاپ دستی که با fetch انجام
   * می‌شدند سالم کار می‌کردند.
   *
   * اکنون دانلود هم دقیقاً از همان مسیر سالم fetch انجام می‌شود:
   *   - در مرورگرهای کرومیوم با File System Access API بدنه پاسخ به‌صورت
   *     استریم مستقیماً روی دیسک نوشته می‌شود (حتی برای بکاپ چند گیابی بدون
   *     مصرف حافظه)؛
   *   - در بقیه مرورگرها به‌صورت Blob ذخیره و با لینک موقت دانلود می‌شود؛
   *   - پیشرفت دانلود (درصد و حجم دریافت‌شده) زنده نمایش داده می‌شود و هر
   *     خطا با پیام واقعی سرور به کاربر نشان داده می‌شود.
   */
  const handleDownload = async (name) => {
    if (downloadState) return;
    setDownloadError('');
    setDownloadState({ name, received: 0, total: 0 });

    let writable = null;
    try {
      /* انتخاب محل ذخیره قبل از fetch تا مجوز gesture مرورگر باطل نشود. */
      if (typeof window.showSaveFilePicker === 'function') {
        try {
          const handle = await window.showSaveFilePicker({ suggestedName: name });
          writable = await handle.createWritable();
        } catch (pickerError) {
          if (pickerError?.name === 'AbortError') {
            // کاربر پنجره ذخیره را بست؛ دانلود لغو می‌شود.
            setDownloadState(null);
            return;
          }
          writable = null; // ادامه با روش Blob
        }
      }

      const response = await fetchOrThrow(`api/backups/${encodeURIComponent(name)}`);
      const total = Number(response.headers.get('Content-Length')) || 0;
      setDownloadState({ name, received: 0, total });

      const saveChunk = async (chunk) => {
        if (writable) {
          await writable.write(chunk);
        }
      };

      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const chunks = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          await saveChunk(value);
          if (!writable) chunks.push(value);
          received += value.byteLength;
          setDownloadState({ name, received, total });
        }
        if (writable) {
          await writable.close();
        } else {
          const blob = new Blob(chunks, { type: 'application/gzip' });
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = name;
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
      } else {
        const blob = await response.blob();
        setDownloadState({ name, received: blob.size, total: blob.size });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      }

      dispatch(
        messagesActions.push({
          message: `دانلود «${name}» کامل شد`,
          severity: 'success',
        }),
      );
    } catch (error) {
      setDownloadError(error.message || 'دانلود نسخه پشتیبان ناموفق بود');
    } finally {
      if (writable && writable.abort) {
        try {
          await writable.abort();
        } catch {
          // جریان قبلاً بسته شده است
        }
      }
      setDownloadState(null);
    }
  };

  const openDeleteDialog = (item) => {
    setDeleteTarget(item);
    setDeleteConfirmText('');
    setDeleteError('');
  };

  const closeDeleteDialog = () => {
    if (!deleting) {
      setDeleteTarget(null);
      setDeleteConfirmText('');
      setDeleteError('');
    }
  };

  /*
   * حذف از طریق DELETE api/backups/{name} انجام می‌شود؛ سرور همان اسکریپت
   * بکاپ را با مجوز sudoers (بدون رمز) در حالت --delete اجرا می‌کند، پس هیچ
   * رمزی از مرورگر عبور نمی‌کند. تأیید کاربر با تایپ دقیق نام فایل انجام و
   * هر حذف در لاگ سرور ثبت می‌شود.
   */
  const handleDeleteBackup = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await fetchOrThrow(`api/backups/${encodeURIComponent(deleteTarget.name)}`, {
        method: 'DELETE',
      });
      dispatch(
        messagesActions.push({
          message: `نسخه پشتیبان «${deleteTarget.name}» حذف شد`,
          severity: 'success',
        }),
      );
      setDeleteTarget(null);
      setDeleteConfirmText('');
      await loadBackups();
    } catch (error) {
      setDeleteError(error.message || 'حذف نسخه پشتیبان ناموفق بود');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsBackups']}>
      <Box
        sx={{
          mb: 2,
          p: { xs: 1.5, sm: 2 },
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography fontWeight={700}>پشتیبان‌گیری دستی</Typography>
            <Typography variant="body2" color="text.secondary">
              این عملیات با همان اسکریپت و محتوای بکاپ خودکار سرور اجرا می‌شود.
            </Typography>
          </Box>
          <FormControlLabel
            sx={{ m: 0, flex: '0 0 auto' }}
            control={
              <Switch
                checked={includeOfflineMaps === true}
                onChange={(event) => handleToggleOfflineMaps(event.target.checked)}
                disabled={optionsDisabled}
                color="primary"
              />
            }
            label={
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600}>
                  ذخیره‌سازی نقشه‌های آفلاین در بکاپ
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div">
                  {backupActive
                    ? `${offlineMapsHint} (در حین اجرای بکاپ قابل تغییر نیست)`
                    : offlineMapsHint}
                </Typography>
              </Box>
            }
          />
          <Button
            variant="contained"
            startIcon={
              backupActive ? <CircularProgress size={16} color="inherit" /> : <BackupIcon />
            }
            onClick={handleManualBackup}
            disabled={backupActive}
          >
            شروع بکاپ دستی
          </Button>
        </Stack>
        {optionsError && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {optionsError}
          </Alert>
        )}
        {['starting', 'running'].includes(backupProgress?.status) && (
          <Box sx={{ mt: 2 }}>
            <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 0.75 }}>
              <Typography variant="body2">
                {backupProgress.message || 'در حال تهیه نسخه پشتیبان...'}
              </Typography>
              <Typography variant="body2" fontWeight={700}>
                {`${backupProgress.progress || 0}%`}
              </Typography>
            </Stack>
            <LinearProgress variant="determinate" value={backupProgress.progress || 0} />
          </Box>
        )}
        {backupProgress?.status === 'completed' && (
          <Alert severity="success" sx={{ mt: 1.5 }}>
            پشتیبان‌گیری با موفقیت تکمیل شد.
          </Alert>
        )}
        {backupProgress?.status === 'failed' && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {backupProgress.message || 'پشتیبان‌گیری ناموفق بود. گزارش سرور را بررسی کنید.'}
          </Alert>
        )}
        {backupError && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {backupError}
          </Alert>
        )}
        {downloading && downloadState && (
          <Box sx={{ mt: 2 }}>
            <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 0.75 }}>
              <Typography variant="body2">
                {downloadPercent == null
                  ? `در حال دریافت «${downloadState.name}»…`
                  : `در حال دریافت «${downloadState.name}» (${formatSize(downloadState.received)} از ${formatSize(downloadState.total)})`}
              </Typography>
              <Typography variant="body2" fontWeight={700}>
                {downloadPercent == null ? '' : `${downloadPercent.toLocaleString('fa-IR')}٪`}
              </Typography>
            </Stack>
            <LinearProgress
              variant={downloadPercent == null ? 'indeterminate' : 'determinate'}
              value={downloadPercent ?? undefined}
            />
          </Box>
        )}
        {downloadError && (
          <Alert severity="error" sx={{ mt: 1.5 }} onClose={() => setDownloadError('')}>
            {downloadError}
          </Alert>
        )}
      </Box>
      <TableContainer className={classes.table}>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('backupName')}</TableCell>
              <TableCell>{t('backupSize')}</TableCell>
              <TableCell>{t('backupDate')}</TableCell>
              <TableCell className={classes.columnAction} />
            </TableRow>
          </TableHead>
          <TableBody>
            {!items && <TableShimmer columns={5} endAction />}
            {items && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography variant="body2" color="textSecondary">
                    {t('backupEmpty')}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {items &&
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.name}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{formatSize(item.size)}</TableCell>
                  <TableCell>{formatTime(item.date)}</TableCell>
                  <TableCell className={classes.columnAction} padding="none">
                    <Tooltip title={t('backupDownload')}>
                      <span>
                        <IconButton
                          onClick={() => handleDownload(item.name)}
                          disabled={backupActive || downloading}
                          size="small"
                        >
                          <FileDownloadIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="حذف نسخه پشتیبان">
                      <span>
                        <IconButton
                          onClick={() => openDeleteDialog(item)}
                          disabled={backupActive || downloading}
                          size="small"
                        >
                          <DeleteOutlinedIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={5}
            disabled={!items}
          />
        </Table>
      </TableContainer>
      <Dialog open={Boolean(deleteTarget)} onClose={closeDeleteDialog} maxWidth="xs" fullWidth>
        <DialogTitle>حذف نسخه پشتیبان</DialogTitle>
        <DialogContent>
          {deleteTarget && (
            <>
              <DialogContentText component="div" sx={{ mb: 1.5 }}>
                <Typography variant="body2">
                  {'نام فایل: '}
                  <b>{deleteTarget.name}</b>
                </Typography>
                <Typography variant="body2">{`حجم: ${formatSize(deleteTarget.size)}`}</Typography>
                <Typography variant="body2">{`تاریخ ایجاد: ${formatTime(deleteTarget.date)}`}</Typography>
              </DialogContentText>
              <Alert severity="warning" sx={{ mb: 2 }}>
                این عملیات غیرقابل بازگشت است و فایل برای همیشه از سرور حذف می‌شود.
              </Alert>
              <TextField
                fullWidth
                size="small"
                autoFocus
                label="برای تأیید، نام کامل فایل را وارد کنید"
                placeholder={deleteTarget.name}
                value={deleteConfirmText}
                onChange={(event) => setDeleteConfirmText(event.target.value)}
                disabled={deleting}
              />
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
                دکمهٔ حذف فقط پس از تطابق دقیق نام فعال می‌شود. حذف با دسترسی مدیر از طریق مجوز
                sudoers محدودشدهٔ همان اسکریپت بکاپ انجام می‌شود؛ نیازی به وارد کردن رمز نیست و هر
                حذف در لاگ سرور ثبت می‌گردد.
              </Typography>
              {deleteError && (
                <Alert severity="error" sx={{ mt: 1.5 }}>
                  {deleteError}
                </Alert>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleteDialog} disabled={deleting}>
            انصراف
          </Button>
          <Button
            onClick={handleDeleteBackup}
            color="error"
            variant="contained"
            disabled={deleting || !deleteTarget || deleteConfirmText !== deleteTarget.name}
            startIcon={
              deleting ? <CircularProgress size={16} color="inherit" /> : <DeleteOutlinedIcon />
            }
          >
            حذف
          </Button>
        </DialogActions>
      </Dialog>
    </PageLayout>
  );
};

export default BackupsPage;
