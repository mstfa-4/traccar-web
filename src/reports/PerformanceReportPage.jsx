import { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  AlertTitle,
  List,
  ListItem,
  ListItemText,
  Table,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useTheme } from '@mui/material/styles';
import {
  formatDistance,
  formatSpeed,
  formatTime,
  formatNumericHours,
} from '../common/util/formatter';
import ReportFilter from './components/ReportFilter';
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
        return formatTime(item[key], 'date');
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
      <Accordion
        disableGutters
        elevation={0}
        sx={{
          mb: 1.5,
          borderRadius: 2,
          overflow: 'hidden',
          border: `1px solid ${theme.palette.glass.hairline}`,
          backgroundColor: theme.palette.glass.base,
          backdropFilter: 'blur(14px) saturate(160%)',
          '&::before': { display: 'none' },
        }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <InfoOutlinedIcon color="info" sx={{ mr: 1, alignSelf: 'center' }} />
          <Typography variant="subtitle2" fontWeight={700}>
            {t('performanceCalculationTitle')}
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          <Alert severity="info" variant="outlined" sx={{ mb: 1.5 }}>
            <AlertTitle>{t('performanceCalculationIntroTitle')}</AlertTitle>
            {t('performanceCalculationIntro')}
          </Alert>
          <List dense disablePadding>
            {[
              ['performanceMovingDuration', 'performanceMovingCalculation'],
              ['performanceIdleDuration', 'performanceIdleCalculation'],
              ['performanceStopDuration', 'performanceStopCalculation'],
              ['performanceNoDataDuration', 'performanceNoDataCalculation'],
            ].map(([labelKey, descriptionKey]) => (
              <ListItem key={labelKey} disableGutters alignItems="flex-start">
                <ListItemText
                  primary={<Typography variant="body2" fontWeight={700}>{t(labelKey)}</Typography>}
                  secondary={<Typography variant="body2" color="text.secondary">{t(descriptionKey)}</Typography>}
                />
              </ListItem>
            ))}
          </List>
          <Typography variant="caption" color="text.secondary">
            {t('performanceNoDataThresholdHint')}
          </Typography>
        </AccordionDetails>
      </Accordion>
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          onExport={onExport}
          deviceType="multiple"
          loading={loading}
          formats={['xlsx']}
        />
      </div>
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
    </PageLayout>
  );
};

export default PerformanceReportPage;
