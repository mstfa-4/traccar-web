import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ComputerIcon from '@mui/icons-material/Computer';
import MemoryIcon from '@mui/icons-material/Memory';
import SpeedIcon from '@mui/icons-material/Speed';
import StorageIcon from '@mui/icons-material/Storage';
import PageLayout from '../common/components/PageLayout';
import SettingsMenu from './components/SettingsMenu';
import SectionCard from './components/SectionCard';
import { useTranslation } from '../common/components/LocalizationProvider';
import fetchOrThrow from '../common/util/fetchOrThrow';
import { formatTime } from '../common/util/formatter';

const formatBytes = (value) => {
  if (value == null || value < 0) return 'در دسترس نیست';
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let amount = value / 1024;
  let unitIndex = 0;
  while (amount >= 1024 && unitIndex < units.length - 1) {
    amount /= 1024;
    unitIndex += 1;
  }
  return `${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${units[unitIndex]}`;
};

const formatPercent = (value) => (
  value == null || value < 0 ? 'در دسترس نیست' : `${Number(value).toFixed(1)}%`
);

const formatDuration = (milliseconds) => {
  if (milliseconds == null || milliseconds < 0) return '—';
  let seconds = Math.floor(milliseconds / 1000);
  const days = Math.floor(seconds / 86400);
  seconds %= 86400;
  const hours = Math.floor(seconds / 3600);
  seconds %= 3600;
  const minutes = Math.floor(seconds / 60);
  seconds %= 60;
  return [
    days ? `${days} روز` : null,
    hours ? `${hours} ساعت` : null,
    minutes ? `${minutes} دقیقه` : null,
    `${seconds} ثانیه`,
  ].filter(Boolean).join(' و ');
};

const MetricCard = ({ title, value, detail, percent, icon }) => {
  const theme = useTheme();
  const normalizedPercent = percent == null || percent < 0 ? null : Math.max(0, Math.min(100, percent));
  return (
    <Paper
      variant="outlined"
      sx={{
        minWidth: 0,
        height: '100%',
        p: 2,
        borderRadius: 3,
        borderColor: alpha(theme.palette.primary.main, 0.13),
        background: `linear-gradient(145deg, ${alpha(theme.palette.background.paper, 0.94)}, ${alpha(theme.palette.primary.main, 0.035)})`,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.25 }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 2, display: 'grid', placeItems: 'center', color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
          {icon}
        </Box>
        <Typography variant="body2" color="text.secondary" fontWeight={700}>{title}</Typography>
      </Stack>
      <Typography variant="h6" fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>{value}</Typography>
      {detail && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{detail}</Typography>}
      {normalizedPercent != null && (
        <LinearProgress
          variant="determinate"
          value={normalizedPercent}
          sx={{ mt: 1.5, height: 7, borderRadius: 10, bgcolor: alpha(theme.palette.primary.main, 0.1), '& .MuiLinearProgress-bar': { borderRadius: 10 } }}
        />
      )}
    </Paper>
  );
};

const InfoItem = ({ label, value }) => (
  <Box sx={{ minWidth: 0, py: 0.75 }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography variant="body2" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>{value ?? '—'}</Typography>
  </Box>
);

const ServerStatusPage = () => {
  const t = useTranslation();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let requestPending = false;
    const loadStatus = async () => {
      if (requestPending) return;
      requestPending = true;
      try {
        const response = await fetchOrThrow('api/server/status');
        const result = await response.json();
        if (active) {
          setStatus(result);
          setError('');
        }
      } catch (requestError) {
        if (active) setError(requestError?.message || 'دریافت وضعیت سرور با خطا مواجه شد.');
      } finally {
        requestPending = false;
        if (active) setLoading(false);
      }
    };
    loadStatus();
    const interval = window.setInterval(loadStatus, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const systemMemoryUsed = status?.systemMemoryUsed;
  const systemMemoryTotal = status?.systemMemoryTotal;
  const diskUsed = status?.diskUsed;
  const diskTotal = status?.diskTotal;

  return (
    <PageLayout menu={<SettingsMenu />} breadcrumbs={['settingsTitle', 'settingsServerStatus']}>
      <Stack spacing={2} sx={{ p: { xs: 1, sm: 2 }, pb: 4 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={0.75}>
          <Typography variant="body2" color="text.secondary">
            {t('serverStatusDescription')}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {status?.timestamp ? `${t('serverStatusLastUpdate')}: ${formatTime(status.timestamp, 'seconds')}` : (loading ? t('sharedLoading') : '—')}
          </Typography>
        </Stack>
        {error && <Alert severity="error">{error}</Alert>}
        {status && (
          <>
            <SectionCard title={t('serverStatusResources')}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' }, gap: 1.5 }}>
                <MetricCard
                  title={t('serverStatusSystemCpu')}
                  value={formatPercent(status.systemCpuPercent)}
                  detail={`${status.availableProcessors} ${t('serverStatusCores')}`}
                  percent={status.systemCpuPercent}
                  icon={<SpeedIcon fontSize="small" />}
                />
                <MetricCard
                  title={t('serverStatusProcessCpu')}
                  value={formatPercent(status.processCpuPercent)}
                  detail={`${t('serverStatusLoadAverage')}: ${status.systemLoadAverage >= 0 ? Number(status.systemLoadAverage).toFixed(2) : '—'}`}
                  percent={status.processCpuPercent}
                  icon={<SpeedIcon fontSize="small" />}
                />
                <MetricCard
                  title={t('serverStatusRam')}
                  value={formatBytes(systemMemoryUsed)}
                  detail={`${t('serverStatusOf')} ${formatBytes(systemMemoryTotal)} · ${formatBytes(status.systemMemoryFree)} ${t('serverStatusFree')}`}
                  percent={status.systemMemoryPercent}
                  icon={<MemoryIcon fontSize="small" />}
                />
                <MetricCard
                  title={t('serverStatusSwap')}
                  value={formatBytes(status.systemSwapUsed)}
                  detail={`${t('serverStatusOf')} ${formatBytes(status.systemSwapTotal)} · ${formatBytes(status.systemSwapFree)} ${t('serverStatusFree')}`}
                  percent={status.systemSwapPercent}
                  icon={<MemoryIcon fontSize="small" />}
                />
                <MetricCard
                  title={t('serverStatusDisk')}
                  value={formatBytes(diskUsed)}
                  detail={`${t('serverStatusOf')} ${formatBytes(diskTotal)} · ${formatBytes(status.diskFree)} ${t('serverStatusFree')}`}
                  percent={status.diskPercent}
                  icon={<StorageIcon fontSize="small" />}
                />
              </Box>
            </SectionCard>

            <SectionCard title={t('serverStatusJvmMemory')}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
                <MetricCard title={t('serverStatusHeapUsed')} value={formatBytes(status.heapUsed)} detail={`${t('serverStatusMax')}: ${formatBytes(status.heapMax)}`} percent={status.heapPercent} icon={<MemoryIcon fontSize="small" />} />
                <MetricCard title={t('serverStatusHeapCommitted')} value={formatBytes(status.heapCommitted)} detail={t('serverStatusJvmCommitted')} icon={<MemoryIcon fontSize="small" />} />
                <MetricCard title={t('serverStatusNonHeap')} value={formatBytes(status.nonHeapUsed)} detail={`${t('serverStatusCommitted')}: ${formatBytes(status.nonHeapCommitted)}`} icon={<MemoryIcon fontSize="small" />} />
              </Box>
            </SectionCard>

            <SectionCard title={t('serverStatusSpecifications')}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' }, columnGap: 2, rowGap: 1 }}>
                <InfoItem label={t('serverStatusOperatingSystem')} value={`${status.osName} ${status.osVersion}`} />
                <InfoItem label={t('serverStatusArchitecture')} value={status.osArchitecture} />
                <InfoItem label={t('serverStatusJavaVersion')} value={status.javaVersion} />
                <InfoItem label={t('serverStatusVirtualMachine')} value={status.javaVm} />
                <InfoItem label={t('serverStatusJavaVendor')} value={status.javaVendor} />
                <InfoItem label={t('serverStatusJavaHome')} value={status.javaHome} />
                <InfoItem label={t('serverStatusThreads')} value={`${status.threadCount} (${t('serverStatusPeak')}: ${status.peakThreadCount})`} />
                <InfoItem label={t('serverStatusUptime')} value={formatDuration(status.uptime)} />
                <InfoItem label={t('serverStatusDiskPath')} value={status.diskPath} />
                <InfoItem label={t('serverStatusDiskUsable')} value={formatBytes(status.diskUsable)} />
                <InfoItem label={t('serverStatusTimezone')} value={status.timezone} />
              </Box>
            </SectionCard>
          </>
        )}
        {!status && loading && <Alert severity="info">{t('sharedLoading')}</Alert>}
        <Stack direction="row" alignItems="center" spacing={1} sx={{ color: 'text.secondary' }}>
          <ComputerIcon fontSize="small" />
          <Typography variant="caption">{t('serverStatusAutoRefresh')}</Typography>
        </Stack>
      </Stack>
    </PageLayout>
  );
};

export default ServerStatusPage;
