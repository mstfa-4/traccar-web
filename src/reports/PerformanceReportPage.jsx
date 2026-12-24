import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Alert,
  AlertTitle,
  Box,
  Chip,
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
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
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

/*
 * ستون‌های اضافه‌ی حالت تحلیلی: پس از ستون «بدون داده»، میزان پوشش
 * تخمین و ضریب اطمینان نمایش داده می‌شود تا مشخص باشد کدام بخش از
 * گزارش تخمینی است.
 */
const analyticalExtraColumns = [
  ['estimatedNoDataDuration', 'performanceEstimatedDuration'],
  ['estimateConfidence', 'performanceEstimateConfidence'],
];

const columnsMap = new Map([...columnsArray, ...analyticalExtraColumns]);

const PerformanceReportPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  const devices = useSelector(
    (state) => state.devices.items,
    deviceEquality(['id', 'name', 'uniqueId']),
  );

  /*
   * فعال بودن گزارش تحلیلی از ویژگی‌های سرور خوانده می‌شود؛ مدیر از
   * تنظیمات سرور این کلید را روشن/خاموش می‌کند.
   */
  const aiEnabled = useSelector(
    (state) =>
      state.session.server?.attributes?.['report.performance.ai.enable'] === true ||
      state.session.server?.attributes?.['report.performance.ai.enable'] === 'true',
  );

  const distanceUnit = useAttributePreference('distanceUnit');
  const speedUnit = useAttributePreference('speedUnit');

  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول و خروجی اکسل همیشه با تمام ستون‌ها ساخته می‌شوند.
   */
  const [mode, setMode] = useState('real');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calculationGuideOpen, setCalculationGuideOpen] = useState(false);

  // آخرین فیلترهای گزارش برای دریافت مجدد هنگام تغییر حالت واقعی/تحلیلی
  const lastFilterRef = useRef(null);

  const columns = [
    ...columnsArray.map(([key]) => key),
    ...(mode === 'analytical' ? analyticalExtraColumns.map(([key]) => key) : []),
  ];

  const pagination = useTablePagination(items);

  const fetchReport = useCatchCallback(async (filter, reportMode) => {
    const query = new URLSearchParams({ from: filter.from, to: filter.to });
    filter.deviceIds.forEach((deviceId) => query.append('deviceId', deviceId));
    filter.groupIds.forEach((groupId) => query.append('groupId', groupId));
    if (reportMode === 'analytical') {
      query.set('mode', 'analytical');
    }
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

  const onShow = useCatchCallback(
    async (filter) => {
      lastFilterRef.current = filter;
      await fetchReport(filter, mode);
    },
    [mode, fetchReport],
  );

  const onModeChange = useCatchCallback(
    async (_, nextMode) => {
      if (!nextMode || nextMode === mode) {
        return;
      }
      setMode(nextMode);
      setItems([]);
      if (lastFilterRef.current) {
        await fetchReport(lastFilterRef.current, nextMode);
      }
    },
    [mode, fetchReport],
  );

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
    // عنوان خروجی اکسل نیز از حالت انتخابی تبعیت می‌کند
    const title =
      mode === 'analytical'
        ? `${t('reportPerformance')} - ${t('performanceModeAnalytical')}`
        : t('reportPerformance');
    const sheets = new Map([[title, rows]]);
    await exportExcel(title, 'performance.xlsx', sheets, theme);
  }, [items, mode]);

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
      case 'estimatedNoDataDuration':
        return item[key] > 0 ? formatNumericHours(item[key], t) : null;
      case 'estimateConfidence':
        return item.estimated && item[key] > 0 ? `${Math.round(item[key] * 100)}%` : null;
      case 'distance':
        return item[key] > 0 ? formatDistance(item[key], distanceUnit, t) : null;
      case 'averageSpeed':
      case 'maxSpeed':
        return item[key] > 0 ? formatSpeed(item[key], speedUnit, t) : null;
      default:
        return item[key];
    }
  };

  const estimatedRows = mode === 'analytical' && items.some((item) => item.estimated);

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
        {aiEnabled && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              flexWrap: 'wrap',
              px: 2.5,
              py: 1.25,
              '@media print': { display: 'none' },
            }}
          >
            <ToggleButtonGroup
              exclusive
              size="small"
              value={mode}
              onChange={onModeChange}
              aria-label={t('performanceModeLabel')}
            >
              <ToggleButton value="real" disabled={loading}>
                <FactCheckRoundedIcon sx={{ fontSize: 18, mr: 0.75 }} />
                {t('performanceModeReal')}
              </ToggleButton>
              <ToggleButton value="analytical" disabled={loading}>
                <AutoAwesomeRoundedIcon sx={{ fontSize: 18, mr: 0.75 }} />
                {t('performanceModeAnalytical')}
              </ToggleButton>
            </ToggleButtonGroup>
            {mode === 'analytical' && estimatedRows && (
              <Chip
                size="small"
                color="secondary"
                label={t('performanceAiCoveredChip')}
                variant="outlined"
              />
            )}
          </Box>
        )}
        {aiEnabled && mode === 'analytical' && (
          <Alert severity="info" variant="outlined" sx={{ mx: 2.5, mb: 1.5 }}>
            {t('performanceAiBanner')}
          </Alert>
        )}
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
                <TableRow
                  key={item.deviceId}
                  sx={
                    mode === 'analytical' && item.estimated
                      ? {
                          backgroundColor: (rowTheme) =>
                            alpha(rowTheme.palette.secondary.main, 0.07),
                        }
                      : undefined
                  }
                >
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
