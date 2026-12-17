import { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  AlertTitle,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Table,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
  TableContainer,
  Tooltip,
  Typography,
  Button,
} from '@mui/material';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { alpha, useTheme } from '@mui/material/styles';
import {
  formatDistance,
  formatSpeed,
  formatDeviceTime,
  formatNumericHours,
} from '../common/util/formatter';
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { useAttributePreference } from '../common/util/preferences';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import { useCatch, useCatchCallback } from '../reactHelper';
import useReportStyles from './common/useReportStyles';
import TableShimmer from '../common/components/TableShimmer';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import { deviceEquality } from '../common/util/deviceEquality';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const columnsArray = [
  ['startTime', 'performanceFromDate'],
  ['endTime', 'performanceToDate'],
  ['deviceName', 'performanceDeviceName'],
  ['groupName', 'performanceGroup'],
  ['imei', 'deviceImei'],
  ['movingDuration', 'performanceMovingDuration'],
  ['idleDuration', 'performanceIdleDuration'],
  ['powerOnDuration', 'performancePowerOnDuration'],
  ['stopDuration', 'performanceStopDuration'],
  ['noDataDuration', 'performanceNoDataDuration'],
  ['distance', 'performanceDistance'],
  ['averageSpeed', 'performanceAverageSpeed'],
  ['maxSpeed', 'reportMaximumSpeed'],
];
const columnsMap = new Map(columnsArray);

const PerformanceReportPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  const devices = useSelector(
    (state) => state.devices.items,
    deviceEquality(['id', 'name', 'uniqueId']),
  );

  const distanceUnit = useAttributePreference('distanceUnit');
  const speedUnit = useAttributePreference('speedUnit');

  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول و خروجی اکسل همیشه با تمام ستون‌ها ساخته می‌شوند.
   */
  const columns = columnsArray.map(([key]) => key);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calculationGuideOpen, setCalculationGuideOpen] = useState(false);

  const pagination = useTablePagination(items);

  const onShow = useCatchCallback(async ({ deviceIds, groupIds, from, to }) => {
    const query = new URLSearchParams({ from, to });
    deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
    groupIds.forEach((groupId) => query.append('groupId', groupId));
    setLoading(true);
    try {
      const response = await fetchOrThrow(`api/reports/performance?${query.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      setItems(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const onExport = useCatch(async () => {
    const rows = [];
    items.forEach((item) => {
      const row = {};
      columns.forEach((key) => {
        const header = t(columnsMap.get(key));
        row[header] = formatValue(item, key);
      });
      rows.push(row);
    });
    if (rows.length === 0) {
      return;
    }
    const title = t('reportPerformance');
    const sheets = new Map([[title, rows]]);
    await exportExcel(title, 'performance.xlsx', sheets, theme);
  });

  const formatValue = (item, key) => {
    switch (key) {
      case 'deviceName':
        return devices[item.deviceId]?.name ?? item.deviceId;
      case 'startTime':
      case 'endTime':
        /*
         * مبدأ زمانی گزارش عملکرد، ساعت موقعیت‌ها (ساعت دیواری تهران
         * ذخیره‌شده) است و بدون آفست اضافی نمایش داده می‌شود.
         */
        return formatDeviceTime(item[key], 'date');
      case 'movingDuration':
      case 'idleDuration':
      case 'powerOnDuration':
      case 'stopDuration':
      case 'noDataDuration':
        return item[key] > 0 ? formatNumericHours(item[key], t) : null;
      case 'distance':
        return item[key] > 0 ? formatDistance(item[key], distanceUnit, t) : null;
      case 'averageSpeed':
      case 'maxSpeed':
        return item[key] > 0 ? formatSpeed(item[key], speedUnit, t) : null;
      default:
        return item[key];
    }
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportPerformance']}>
      <Dialog
        open={calculationGuideOpen}
        onClose={() => setCalculationGuideOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="performance-calculation-guide-title"
      >
        <DialogTitle
          id="performance-calculation-guide-title"
          sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1.5 }}
        >
          <HelpOutlineRoundedIcon color="primary" />
          <Typography component="span" variant="h6" sx={{ flex: 1 }}>
            {t('performanceCalculationTitle')}
          </Typography>
          <IconButton
            aria-label={t('sharedClose')}
            onClick={() => setCalculationGuideOpen(false)}
            size="small"
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Alert severity="info" variant="outlined" sx={{ mb: 1.5 }}>
            <AlertTitle>{t('performanceCalculationIntroTitle')}</AlertTitle>
            {t('performanceCalculationIntro')}
          </Alert>
          <List dense disablePadding>
            {[
              ['performanceMovingDuration', 'performanceMovingCalculation'],
              ['performanceIdleDuration', 'performanceIdleCalculation'],
              ['performancePowerOnDuration', 'performancePowerOnCalculation'],
              ['performanceStopDuration', 'performanceStopCalculation'],
              ['performanceNoDataDuration', 'performanceNoDataCalculation'],
            ].map(([labelKey, descriptionKey]) => (
              <ListItem key={labelKey} disableGutters alignItems="flex-start" sx={{ py: 0.9 }}>
                <ListItemText
                  primary={
                    <Typography variant="body2" fontWeight={800}>
                      {t(labelKey)}
                    </Typography>
                  }
                  secondary={
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ lineHeight: 1.9, mt: 0.35 }}
                    >
                      {t(descriptionKey)}
                    </Typography>
                  }
                />
              </ListItem>
            ))}
          </List>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            {t('performanceNoDataThresholdHint')}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button variant="contained" onClick={() => setCalculationGuideOpen(false)}>
            {t('sharedClose')}
          </Button>
        </DialogActions>
      </Dialog>
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          deviceType="multiple"
          loading={loading}
          trailingAction={
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
              <Tooltip title={t('performanceCalculationTitle')}>
                <IconButton
                  aria-label={t('performanceCalculationTitle')}
                  color="primary"
                  onClick={() => setCalculationGuideOpen(true)}
                  sx={{
                    width: 42,
                    height: 42,
                    flex: '0 0 42px',
                    border: `1px solid ${theme.palette.glass.hairline}`,
                    backgroundColor: alpha(theme.palette.primary.main, 0.08),
                    '&:hover': {
                      backgroundColor: alpha(theme.palette.primary.main, 0.14),
                      boxShadow: `0 6px 18px ${alpha(theme.palette.primary.main, 0.16)}`,
                      transform: 'translateY(-2px)',
                    },
                  }}
                >
                  <HelpOutlineRoundedIcon />
                </IconButton>
              </Tooltip>
            </div>
          }
        />
      </div>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              {columns.map((key) => (
                <TableCell key={key}>{t(columnsMap.get(key))}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading ? (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.deviceId}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  {columns.map((key) => (
                    <TableCell key={key}>{formatValue(item, key)}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableShimmer columns={columns.length + 1} />
            )}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={columns.length + 1}
            disabled={loading}
          />
        </Table>
      </TableContainer>
    </PageLayout>
  );
};

export default PerformanceReportPage;
