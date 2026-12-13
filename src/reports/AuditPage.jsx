import { useState } from 'react';
import { useTheme } from '@mui/material/styles';
import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { formatTime } from '../common/util/formatter';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ReportFilter from './components/ReportFilter';
import ReportExportButton from './components/ReportExportButton';
import { useAsyncTask, useCatch, useCatchCallback } from '../reactHelper';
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
  ['actionTime', 'positionServerTime'],
  ['address', 'positionAddress'],
  ['userId', 'settingsUser'],
  ['actionType', 'sharedActionType'],
  ['objectType', 'sharedObjectType'],
  ['objectId', 'deviceIdentifier'],
];
const columnsMap = new Map(columnsArray);

const AuditPage = () => {
  const { classes } = useReportStyles();
  const t = useTranslation();
  const theme = useTheme();

  /*
   * ستون‌ها همیشه شامل همه‌ی موارد و گزینه‌های موجود هستند؛ فیلد انتخاب ستون‌ها
   * مخفی می‌ماند و جدول همیشه با تمام ستون‌ها نمایش داده می‌شود.
   */
  const columns = columnsArray.map(([key]) => key);
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState(() => new Map());
  const [loading, setLoading] = useState(false);

  const pagination = useTablePagination(items);

  useAsyncTask(async ({ signal }) => {
    const response = await fetchOrThrow('api/users', { signal });
    setUsers(new Map((await response.json()).map((user) => [user.id, user.name])));
  }, []);

  const onShow = useCatchCallback(async ({ from, to }) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ from, to });
      const response = await fetchOrThrow(`api/audit?${query.toString()}`);
      setItems(await response.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const formatValue = (item, key) => {
    switch (key) {
      case 'actionTime':
        return formatTime(item[key], 'minutes');
      case 'userId':
        return users.get(item.userId) || item.userId;
      default:
        return item[key];
    }
  };

  const onExport = useCatch(async () => {
    const rows = items.map((item, index) => {
      const row = { [t('sharedRowNumber')]: index + 1 };
      columns.forEach((key) => {
        row[t(columnsMap.get(key))] = formatValue(item, key);
      });
      return row;
    });
    if (!rows.length) return;
    const title = t('reportAudit');
    await exportExcel(title, 'audit.xlsx', new Map([[title, rows]]), theme);
  });

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportAudit']}>
      <div className={classes.header}>
        <ReportFilter
          onShow={onShow}
          deviceType="none"
          loading={loading}
          trailingAction={
            <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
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
                <TableRow key={item.id}>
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

export default AuditPage;
