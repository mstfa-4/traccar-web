import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import {
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import { formatTime } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { useCatch, useCatchCallback } from '../reactHelper';
import useReportStyles from './common/useReportStyles';
import TableShimmer from '../common/components/TableShimmer';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const columnsArray = [
  ['captureTime', 'statisticsCaptureTime'],
  ['activeUsers', 'statisticsActiveUsers'],
  ['activeDevices', 'statisticsActiveDevices'],
  ['requests', 'statisticsRequests'],
  ['messagesReceived', 'statisticsMessagesReceived'],
  ['messagesStored', 'statisticsMessagesStored'],
  ['mailSent', 'notificatorMail'],
  ['smsSent', 'notificatorSms'],
  ['geocoderRequests', 'statisticsGeocoder'],
  ['geolocationRequests', 'statisticsGeolocation'],
];
const columnsMap = new Map(columnsArray);

export const StatisticsTypeSelect = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className={classes.filterItem}>
      <TextField
        select
        fullWidth
        label={t('sharedType')}
        value={location.pathname}
        onChange={(event) => navigate({ pathname: event.target.value, search: location.search })}
      >
        <MenuItem value="/reports/statistics">{t('settingsServer')}</MenuItem>
        <MenuItem value="/reports/device-statistics">{t('deviceTitle')}</MenuItem>
      </TextField>
    </div>
  );
};

const StatisticsPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول همیشه با تمام ستون‌ها نمایش داده می‌شود.
   */
  const columns = columnsArray.map(([key]) => key);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const pagination = useTablePagination(items);

  const onShow = useCatchCallback(async ({ from, to }) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ from, to });
      const response = await fetchOrThrow(`api/statistics?${query.toString()}`);
      setItems(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const onExport = useCatch(async () => {
    const rows = items.map((item, index) => {
      const row = { [t('sharedRowNumber')]: index + 1 };
      columns.forEach((key) => {
        row[t(columnsMap.get(key))] =
          key === 'captureTime' ? formatTime(item[key], 'date') : item[key];
      });
      return row;
    });
    if (!rows.length) return;
    const title = t('statisticsTitle');
    await exportExcel(title, 'statistics.xlsx', new Map([[title, rows]]), theme);
  });

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'statisticsTitle']}>
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          deviceType="none"
          loading={loading}
          trailingAction={
            <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
          }
        >
          <StatisticsTypeSelect />
        </ReportFilter>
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
                <TableRow key={item.id ?? item.captureTime ?? index}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  {columns.map((key) => (
                    <TableCell key={key}>
                      {key === 'captureTime' ? formatTime(item[key], 'date') : item[key]}
                    </TableCell>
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

export default StatisticsPage;
