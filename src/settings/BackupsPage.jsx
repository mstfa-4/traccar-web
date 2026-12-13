import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import BackupIcon from '@mui/icons-material/Backup';
import { useAsyncTask } from '../reactHelper';
import { formatTime } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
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

  const [items, setItems] = useState(null);
  const [backupProgress, setBackupProgress] = useState(null);
  const [startingBackup, setStartingBackup] = useState(false);
  const [backupError, setBackupError] = useState('');

  const loadBackups = async (signal) => {
    const response = await fetchOrThrow('api/backups', { signal });
    setItems(await response.json());
  };

  useAsyncTask(async ({ signal }) => {
    await loadBackups(signal);
    const response = await fetchOrThrow('api/backups/progress', { signal });
    setBackupProgress(await response.json());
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

  const pagination = useTablePagination(items ?? []);

  const handleDownload = (name) => {
    window.location.assign(`api/backups/${encodeURIComponent(name)}`);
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
          <Button
            variant="contained"
            startIcon={
              startingBackup || ['starting', 'running'].includes(backupProgress?.status) ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <BackupIcon />
              )
            }
            onClick={handleManualBackup}
            disabled={startingBackup || ['starting', 'running'].includes(backupProgress?.status)}
          >
            شروع بکاپ دستی
          </Button>
        </Stack>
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
                      <IconButton onClick={() => handleDownload(item.name)} size="small">
                        <FileDownloadIcon fontSize="small" />
                      </IconButton>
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
    </PageLayout>
  );
};

export default BackupsPage;
