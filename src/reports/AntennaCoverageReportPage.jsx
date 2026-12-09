import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import TableShimmer from '../common/components/TableShimmer';
import useReportStyles from './common/useReportStyles';
import { useTranslation } from '../common/components/LocalizationProvider';
import { useCatch, useCatchCallback } from '../reactHelper';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import { formatTime } from '../common/util/formatter';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const AntennaCoverageReportPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const items = result?.items || [];
  const pagination = useTablePagination(items);

  const onShow = useCatchCallback(async ({ deviceIds, groupIds, from, to }) => {
    const query = new URLSearchParams({ from, to });
    deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
    groupIds.forEach((groupId) => query.append('groupId', groupId));
    setLoading(true);
    try {
      const response = await fetchOrThrow(`api/reports/antenna-coverage?${query.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      setResult(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const onExport = useCatch(async () => {
    if (!result) return;
    const summaryTitle = t('antennaCoverageSummary');
    const summaryRows = [
      {
        [t('reportRow')]: t('antennaCoverageMaximum'),
        [t('antennaCoverageRecordCount')]: result.maximumRecordCount,
        [t('antennaCoverageDevice')]: result.maximumDeviceName || t('antennaCoverageRestrictedDevice'),
      },
      {
        [t('reportRow')]: t('antennaCoverageMinimum'),
        [t('antennaCoverageRecordCount')]: result.minimumRecordCount,
        [t('antennaCoverageDevice')]: result.minimumDeviceName || t('antennaCoverageRestrictedDevice'),
      },
    ];
    const detailRows = items.map((item, index) => ({
      [t('reportRow')]: index + 1,
      [t('antennaCoverageDevice')]: item.deviceName,
      [t('settingsGroups')]: item.groupName || '-',
      [t('reportFrom')]: formatTime(item.from, 'date'),
      [t('reportTo')]: formatTime(item.to, 'date'),
      [t('antennaCoverageRecordCount')]: item.recordCount,
      [t('antennaCoveragePercent')]: `${Number(item.coveragePercent || 0).toFixed(2)}%`,
    }));
    const sheets = new Map([[summaryTitle, summaryRows]]);
    if (detailRows.length) {
      sheets.set(t('antennaCoverageReport'), detailRows);
    }
    await exportExcel(t('reportAntennaCoverage'), 'antenna-coverage.xlsx', sheets, theme);
  });

  const summaryCards = result ? [
    {
      title: t('antennaCoverageMaximum'),
      count: result.maximumRecordCount,
      device: result.maximumDeviceName || t('antennaCoverageRestrictedDevice'),
    },
    {
      title: t('antennaCoverageMinimum'),
      count: result.minimumRecordCount,
      device: result.minimumDeviceName || t('antennaCoverageRestrictedDevice'),
    },
  ] : [];

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportAntennaCoverage']}>
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          deviceType="multiple"
          allowEmptySelection
          loading={loading}
          trailingAction={(
            <ReportExportButton
              onClick={onExport}
              disabled={!result || loading}
            />
          )}
        />
      </div>
      {result && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5, mb: 2 }}>
          {summaryCards.map((card) => (
            <Paper key={card.title} variant="outlined" sx={{ p: 2, minWidth: 0 }}>
              <Typography variant="subtitle2" color="text.secondary">{card.title}</Typography>
              <Typography variant="h5" fontWeight={800} sx={{ my: 0.5 }}>
                {card.count == null ? '—' : Number(card.count).toLocaleString()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('antennaCoverageDevice')}: {card.device}
              </Typography>
            </Paper>
          ))}
        </Box>
      )}
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('antennaCoverageDevice')}</TableCell>
              <TableCell>{t('settingsGroups')}</TableCell>
              <TableCell>{t('reportFrom')}</TableCell>
              <TableCell>{t('reportTo')}</TableCell>
              <TableCell>{t('antennaCoverageRecordCount')}</TableCell>
              <TableCell>{t('antennaCoveragePercent')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableShimmer columns={7} />
            ) : pagination.pageItems.length ? (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.deviceId}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>{item.deviceName}</TableCell>
                  <TableCell>{item.groupName || '-'}</TableCell>
                  <TableCell>{formatTime(item.from, 'date')}</TableCell>
                  <TableCell>{formatTime(item.to, 'date')}</TableCell>
                  <TableCell>{Number(item.recordCount || 0).toLocaleString()}</TableCell>
                  <TableCell>{`${Number(item.coveragePercent || 0).toFixed(2)}%`}</TableCell>
                </TableRow>
              ))
            ) : result ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography color="text.secondary" sx={{ py: 2 }}>
                    {t('antennaCoverageNoRows')}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={7}
            disabled={loading}
          />
        </Table>
      </TableContainer>
    </PageLayout>
  );
};

export default AntennaCoverageReportPage;
