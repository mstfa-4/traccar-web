import { useReducer, useState } from 'react';
import { useSelector } from 'react-redux';
import { useTheme } from '@mui/material/styles';
import {
  Button,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { makeStyles } from 'tss-react/mui';
import DeleteIcon from '@mui/icons-material/Delete';
import { useAsyncTask, useCatch } from '../reactHelper';
import { useTranslation } from '../common/components/LocalizationProvider';
import PageLayout from '../common/components/PageLayout';
import ReportsMenu from './components/ReportsMenu';
import ReportExportButton from './components/ReportExportButton';
import TableShimmer from '../common/components/TableShimmer';
import RemoveDialog from '../common/components/RemoveDialog';
import fetchOrThrow from '../common/util/fetchOrThrow';
import exportExcel from '../common/util/exportExcel';
import {
  useTablePagination,
  RowNumberHeaderCell,
  RowNumberCell,
  TablePaginationBar,
} from '../common/components/TablePagination';

const useStyles = makeStyles()((theme) => ({
  columnAction: {
    width: '1%',
    paddingRight: theme.spacing(1),
  },
}));

const ScheduledPage = () => {
  const { classes } = useStyles();
  const t = useTranslation();
  const theme = useTheme();

  const calendars = useSelector((state) => state.calendars.items);

  const [reloadKey, reload] = useReducer((k) => k + 1, 0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [removingId, setRemovingId] = useState();

  const pagination = useTablePagination(items);

  useAsyncTask(
    async ({ signal }) => {
      void reloadKey;
      setLoading(true);
      try {
        const response = await fetchOrThrow('api/reports', { signal });
        setItems(await response.json());
      } finally {
        setLoading(false);
      }
    },
    [reloadKey],
  );

  const onExport = useCatch(async () => {
    const rows = items.map((item, index) => ({
      [t('sharedRowNumber')]: index + 1,
      [t('reportScheduledId')]: item.id,
      [t('sharedType')]: formatType(item.type),
      [t('sharedDescription')]: item.description || '',
      [t('sharedCalendar')]: calendars[item.calendarId]?.name || item.calendarId,
    }));
    if (!rows.length) return;
    const title = t('reportScheduled');
    await exportExcel(title, 'scheduled-reports.xlsx', new Map([[title, rows]]), theme);
  });

  const formatType = (type) => {
    switch (type) {
      case 'events':
        return t('reportEvents');
      case 'route':
        return t('reportPositions');
      case 'summary':
        return t('reportSummary');
      case 'trips':
        return t('reportTrips');
      case 'stops':
        return t('reportStops');
      default:
        return type;
    }
  };

  return (
    <PageLayout menu={<ReportsMenu />} breadcrumbs={['reportTitle', 'reportScheduled']}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 8,
          padding: 8,
        }}
      >
        <Button
          variant="outlined"
          color="secondary"
          size="small"
          onClick={reload}
          disabled={loading}
          sx={{ minHeight: 40, whiteSpace: 'nowrap' }}
        >
          {t('reportShow')}
        </Button>
        <ReportExportButton onClick={onExport} disabled={!items.length || loading} />
      </div>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <RowNumberHeaderCell />
              <TableCell>{t('reportScheduledId')}</TableCell>
              <TableCell>{t('sharedType')}</TableCell>
              <TableCell>{t('sharedDescription')}</TableCell>
              <TableCell>{t('sharedCalendar')}</TableCell>
              <TableCell className={classes.columnAction} />
            </TableRow>
          </TableHead>
          <TableBody>
            {!loading ? (
              pagination.pageItems.map((item, index) => (
                <TableRow key={item.id}>
                  <RowNumberCell value={pagination.rowNumber(index)} />
                  <TableCell>{item.id}</TableCell>
                  <TableCell>{formatType(item.type)}</TableCell>
                  <TableCell>{item.description}</TableCell>
                  <TableCell>{calendars[item.calendarId]?.name || item.calendarId}</TableCell>
                  <TableCell className={classes.columnAction} padding="none">
                    <IconButton size="small" onClick={() => setRemovingId(item.id)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableShimmer columns={6} endAction />
            )}
          </TableBody>
          <TablePaginationBar
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            colSpan={6}
            disabled={loading}
          />
        </Table>
      </TableContainer>
      <RemoveDialog
        style={{ transform: 'none' }}
        open={!!removingId}
        endpoint="reports"
        itemId={removingId}
        onResult={(removed) => {
          setRemovingId(null);
          if (removed) {
            reload();
          }
        }}
      />
    </PageLayout>
  );
};

export default ScheduledPage;
